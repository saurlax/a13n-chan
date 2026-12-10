import {
  Button,
  createElement,
  Input,
  SettingsRow,
  SettingsSection,
  Switch,
  useApp,
  useHostActions,
  useHostContext,
  useState,
} from "@a13n/harness-ui";
import {
  DEFAULT_SPECIES_ID,
  getSpecies,
  listSpecies,
  speciesName,
} from "./catalog.js";
import {
  sendPetCommand,
  usePetRuntimePoses,
  usePetStore,
} from "./store.js";

const SLEEP_PRESETS = [
  { value: 0, en: "Off", zh: "关闭" },
  { value: 60_000, en: "1m", zh: "1分" },
  { value: 90_000, en: "90s", zh: "90秒" },
  { value: 180_000, en: "3m", zh: "3分" },
  { value: 300_000, en: "5m", zh: "5分" },
];

const ANCHOR_OPTIONS = [
  { value: "left", en: "Left", zh: "左下" },
  { value: "center", en: "Center", zh: "居中" },
  { value: "right", en: "Right", zh: "右下" },
];

const POSE_LABELS = {
  walk: { en: "Walking", zh: "巡逻" },
  idle: { en: "Idle", zh: "待机" },
  sleep: { en: "Sleeping", zh: "睡觉" },
  reading: { en: "Thinking", zh: "思考" },
  writing: { en: "Streaming", zh: "输出" },
  searching: { en: "Tool", zh: "工具" },
  waiting: { en: "Waiting", zh: "等待" },
  error: { en: "Error", zh: "异常" },
  held: { en: "Held", zh: "拎起" },
  dragging: { en: "Dragging", zh: "拖拽" },
  falling: { en: "Landing", zh: "落地" },
  wave: { en: "Waving", zh: "招手" },
  stomp: { en: "Stomping", zh: "跺脚" },
  bite: { en: "Chasing", zh: "互动" },
};

function isZh(language) {
  return typeof language === "string" && language.toLowerCase().startsWith("zh");
}

function t(language, en, zh) {
  return isZh(language) ? zh : en;
}

function poseLabel(pose, visible, stageVisible, language) {
  if (!stageVisible || !visible) return t(language, "Hidden", "隐藏");
  const entry = POSE_LABELS[pose];
  if (!entry) return t(language, "Idle", "待机");
  return isZh(language) ? entry.zh : entry.en;
}

function poseTone(pose, visible, stageVisible) {
  if (!stageVisible || !visible) return "muted";
  if (pose === "error") return "error";
  if (pose === "waiting") return "warn";
  if (pose === "reading" || pose === "writing" || pose === "searching") return "busy";
  if (pose === "sleep") return "muted";
  return "active";
}

export function SidebarPetBadge() {
  const { language } = useHostContext();
  const { state } = usePetStore(language);
  const activeCount = state.stageVisible
    ? state.pets.filter((pet) => pet.visible).length
    : 0;
  if (activeCount <= 0) return null;
  return String(activeCount);
}

function PetRow({
  pet,
  stageVisible,
  livePose,
  expanded,
  language,
  onToggleExpand,
  onUpdate,
  onRemove,
}) {
  const app = useApp();
  const species = getSpecies(pet.speciesId);
  const zh = isZh(language);
  const avatarUrl = app.assetUrl(species.sprites.idle);
  const activeOnStage = stageVisible && pet.visible;

  return createElement(
    "div",
    {
      className: "a13n-pet-row",
      "data-hidden": String(!activeOnStage),
    },
    createElement(
      "div",
      { className: "a13n-pet-row-main" },
      createElement(
        "div",
        { className: "a13n-pet-avatar" },
        createElement("img", {
          src: avatarUrl,
          alt: speciesName(species, language),
        }),
      ),
      createElement(
        "div",
        { className: "a13n-pet-identity" },
        createElement(Input, {
          className: "a13n-pet-name-input",
          value: pet.name,
          placeholder: speciesName(species, language),
          maxLength: 32,
          "aria-label": t(language, "Pet name", "宠物名称"),
          onChange: (event) => onUpdate(pet.id, { name: event.target.value }),
          onBlur: (event) => {
            const trimmed = event.target.value.trim();
            onUpdate(pet.id, {
              name: trimmed || speciesName(species, language),
            });
          },
        }),
        createElement(
          "span",
          { className: "a13n-pet-status" },
          createElement("span", {
            className: "a13n-pet-dot",
            "data-tone": poseTone(livePose, pet.visible, stageVisible),
            "aria-hidden": true,
          }),
          poseLabel(livePose, pet.visible, stageVisible, language),
        ),
      ),
      createElement(
        "div",
        { className: "a13n-pet-actions" },
        createElement(
          Button,
          {
            size: "xs",
            variant: "ghost",
            disabled: !activeOnStage,
            onClick: () => sendPetCommand(pet.id, "react"),
          },
          t(language, "React", "互动"),
        ),
        createElement(
          Button,
          {
            size: "xs",
            variant: "ghost",
            disabled: !activeOnStage,
            onClick: () => onUpdate(pet.id, { sleeping: !pet.sleeping }),
          },
          pet.sleeping
            ? t(language, "Wake", "叫醒")
            : t(language, "Sleep", "哄睡"),
        ),
        createElement(
          Button,
          {
            size: "xs",
            variant: expanded ? "secondary" : "ghost",
            "aria-expanded": expanded,
            onClick: onToggleExpand,
          },
          expanded
            ? t(language, "Done", "收起")
            : t(language, "Tune", "调整"),
        ),
        createElement(Switch, {
          checked: pet.visible,
          "aria-label": zh ? `显示 ${pet.name}` : `Show ${pet.name}`,
          onCheckedChange: (visible) => onUpdate(pet.id, { visible }),
        }),
      ),
    ),

    expanded &&
      createElement(
        "div",
        { className: "a13n-pet-drawer" },
        createElement(
          "div",
          { className: "a13n-pet-drawer-grid" },
          createElement(
            "div",
            { className: "a13n-pet-field" },
            createElement(
              "div",
              { className: "a13n-pet-field-inline" },
              createElement(
                "span",
                { className: "a13n-pet-label" },
                t(language, "Size", "尺寸"),
              ),
              createElement(
                "span",
                { className: "a13n-pet-value" },
                `${pet.size}px`,
              ),
            ),
            createElement("input", {
              className: "a13n-pet-range",
              type: "range",
              min: species.minSize,
              max: species.maxSize,
              step: 4,
              value: pet.size,
              "aria-label": t(language, "Size", "尺寸"),
              onChange: (event) =>
                onUpdate(pet.id, { size: Number(event.target.value) }),
            }),
          ),
          createElement(
            "div",
            { className: "a13n-pet-field" },
            createElement(
              "span",
              { className: "a13n-pet-label" },
              t(language, "Anchor", "位置"),
            ),
            createElement(
              "div",
              { className: "a13n-pet-pills" },
              ANCHOR_OPTIONS.map((option) =>
                createElement(
                  Button,
                  {
                    key: option.value,
                    size: "xs",
                    variant: pet.anchor === option.value ? "default" : "outline",
                    onClick: () => onUpdate(pet.id, { anchor: option.value }),
                  },
                  zh ? option.zh : option.en,
                ),
              ),
            ),
          ),
          createElement(
            "div",
            { className: "a13n-pet-field" },
            createElement(
              "div",
              { className: "a13n-pet-field-inline" },
              createElement(
                "span",
                { className: "a13n-pet-label" },
                t(language, "Patrol", "自由巡逻"),
              ),
              createElement(Switch, {
                checked: pet.patrol,
                "aria-label": t(language, "Patrol", "自由巡逻"),
                onCheckedChange: (patrol) => onUpdate(pet.id, { patrol }),
              }),
            ),
            createElement(
              "div",
              { className: "a13n-pet-field-inline" },
              createElement(
                "span",
                { className: "a13n-pet-label" },
                t(language, "Activity sync", "状态联动"),
              ),
              createElement(Switch, {
                checked: pet.followActivity,
                "aria-label": t(language, "Activity sync", "状态联动"),
                onCheckedChange: (followActivity) =>
                  onUpdate(pet.id, { followActivity }),
              }),
            ),
          ),
        ),
        createElement(
          "div",
          { className: "a13n-pet-drawer-foot" },
          createElement(
            Button,
            {
              size: "xs",
              variant: "outline",
              disabled: !activeOnStage,
              onClick: () => sendPetCommand(pet.id, "reset-position"),
            },
            t(language, "Reset position", "归位"),
          ),
          createElement(
            Button,
            {
              size: "xs",
              variant: "destructive-outline",
              onClick: () => onRemove(pet.id),
            },
            t(language, "Remove", "移除"),
          ),
        ),
      ),
  );
}

function GlobalSettingsRows({
  state,
  language,
  showStageToggle,
  onSetStageVisible,
  onSetSleepAfterMs,
  onResetDefaults,
}) {
  const zh = isZh(language);
  return createElement(
    SettingsSection,
    { title: t(language, "Preferences", "设置") },
    showStageToggle &&
      createElement(
        SettingsRow,
        { label: t(language, "Show overlay", "显示桌宠") },
        createElement(Switch, {
          checked: state.stageVisible,
          "aria-label": t(language, "Show overlay", "显示桌宠"),
          onCheckedChange: onSetStageVisible,
        }),
      ),
    createElement(
      SettingsRow,
      { label: t(language, "Auto-sleep", "自动休眠") },
      createElement(
        "div",
        { className: "a13n-pet-pills" },
        SLEEP_PRESETS.map((preset) =>
          createElement(
            Button,
            {
              key: preset.value,
              size: "xs",
              variant: state.sleepAfterMs === preset.value ? "default" : "outline",
              onClick: () => onSetSleepAfterMs(preset.value),
            },
            zh ? preset.zh : preset.en,
          ),
        ),
      ),
    ),
    createElement(
      SettingsRow,
      { label: t(language, "Reset", "恢复默认") },
      createElement(
        Button,
        {
          size: "xs",
          variant: "outline",
          onClick: () => onResetDefaults(language),
        },
        t(language, "Reset", "重置"),
      ),
    ),
  );
}

export function PetManagerPage() {
  const app = useApp();
  const { language } = useHostContext();
  const {
    state,
    setStageVisible,
    setSleepAfterMs,
    addPet,
    updatePet,
    removePet,
    resetDefaults,
  } = usePetStore(language);
  const runtimePoses = usePetRuntimePoses();
  const [expandedId, setExpandedId] = useState(null);
  const speciesList = listSpecies();
  const zh = isZh(language);

  return createElement(
    "div",
    { className: "a13n-pet-page" },
    createElement(
      "div",
      { className: "a13n-pet-page-inner" },
      createElement(
        "div",
        { className: "a13n-pet-topbar" },
        createElement(
          "div",
          { className: "a13n-pet-topbar-left" },
          createElement(
            "h2",
            { className: "a13n-pet-section-title" },
            t(language, "Placed", "已放置"),
          ),
          createElement(
            "span",
            { className: "a13n-pet-count" },
            String(state.pets.length),
          ),
        ),
        createElement(
          "div",
          { className: "a13n-pet-actions" },
          createElement(
            "label",
            { className: "a13n-pet-toggle-inline" },
            createElement("span", null, t(language, "Show", "显示")),
            createElement(Switch, {
              checked: state.stageVisible,
              "aria-label": t(language, "Show pets", "显示桌宠"),
              onCheckedChange: setStageVisible,
            }),
          ),
          createElement(
            Button,
            {
              size: "sm",
              onClick: () => addPet(DEFAULT_SPECIES_ID, { language }),
            },
            t(language, "+ Add", "+ 添加"),
          ),
        ),
      ),

      state.pets.length === 0
        ? createElement(
            "div",
            { className: "a13n-pet-empty" },
            createElement(
              "span",
              null,
              t(language, "No pets placed", "暂无宠物"),
            ),
            createElement(
              Button,
              {
                size: "xs",
                onClick: () => addPet(DEFAULT_SPECIES_ID, { language }),
              },
              t(language, "+ Add a13n-chan", "+ 添加 a13n 娘"),
            ),
          )
        : createElement(
            "div",
            { className: "a13n-pet-list" },
            state.pets.map((pet) =>
              createElement(PetRow, {
                key: pet.id,
                pet,
                stageVisible: state.stageVisible,
                livePose: runtimePoses.get(pet.id),
                expanded: expandedId === pet.id,
                language,
                onToggleExpand: () =>
                  setExpandedId((current) => (current === pet.id ? null : pet.id)),
                onUpdate: updatePet,
                onRemove: (id) => {
                  if (expandedId === id) setExpandedId(null);
                  removePet(id);
                },
              }),
            ),
          ),

      createElement(
        "div",
        { className: "a13n-pet-group" },
        createElement(
          "h2",
          { className: "a13n-pet-section-title" },
          t(language, "Species", "种类"),
        ),
        createElement(
          "div",
          { className: "a13n-pet-species-grid" },
          speciesList.map((species) =>
            createElement(
              "div",
              { key: species.id, className: "a13n-pet-species-item" },
              createElement(
                "div",
                { className: "a13n-pet-avatar" },
                createElement("img", {
                  src: app.assetUrl(species.sprites.idle),
                  alt: speciesName(species, language),
                }),
              ),
              createElement(
                "span",
                { className: "a13n-pet-species-name" },
                speciesName(species, language),
              ),
              createElement(
                Button,
                {
                  size: "xs",
                  variant: "outline",
                  onClick: () => addPet(species.id, { language }),
                },
                zh ? "+ 放置" : "+ Place",
              ),
            ),
          ),
        ),
      ),

      createElement(GlobalSettingsRows, {
        state,
        language,
        showStageToggle: false,
        onSetStageVisible: setStageVisible,
        onSetSleepAfterMs: setSleepAfterMs,
        onResetDefaults: resetDefaults,
      }),
    ),
  );
}

export function PetSettingsView() {
  const { language } = useHostContext();
  const actions = useHostActions();
  const { state, setStageVisible, setSleepAfterMs, resetDefaults } =
    usePetStore(language);

  return createElement(
    "div",
    { className: "a13n-pet-settings-inner" },
    createElement(
      "div",
      { className: "a13n-pet-topbar" },
      createElement(
        "h2",
        { className: "a13n-pet-section-title" },
        t(language, "Pets", "宠物"),
      ),
      createElement(
        Button,
        {
          size: "xs",
          variant: "outline",
          onClick: () => actions.navigateToAppPage("a13n-pet", "pets"),
        },
        t(language, "Manage pets", "管理宠物"),
      ),
    ),
    createElement(GlobalSettingsRows, {
      state,
      language,
      showStageToggle: true,
      onSetStageVisible: setStageVisible,
      onSetSleepAfterMs: setSleepAfterMs,
      onResetDefaults: resetDefaults,
    }),
  );
}
