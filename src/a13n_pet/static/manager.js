import {
  Badge,
  Button,
  createElement,
  HostIcon,
  Input,
  PageHeader,
  SettingsRow,
  SettingsSection,
  Switch,
  useApp,
  useHostActions,
  useHostContext,
} from "@a13n/harness-ui";
import {
  DEFAULT_SPECIES_ID,
  getSpecies,
  listSpecies,
  speciesName,
  speciesTagline,
} from "./catalog.js";
import {
  sendPetCommand,
  usePetRuntimePoses,
  usePetStore,
} from "./store.js";

const SLEEP_PRESETS = [
  { value: 0, en: "Off", zh: "关闭" },
  { value: 60_000, en: "1 min", zh: "1 分钟" },
  { value: 90_000, en: "90 sec", zh: "90 秒" },
  { value: 180_000, en: "3 min", zh: "3 分钟" },
  { value: 300_000, en: "5 min", zh: "5 分钟" },
];

const ANCHOR_OPTIONS = [
  { value: "left", en: "Left", zh: "左下" },
  { value: "center", en: "Center", zh: "居中" },
  { value: "right", en: "Right", zh: "右下" },
];

const POSE_LABELS = {
  walk: { en: "Patrolling", zh: "巡逻中" },
  idle: { en: "Standing", zh: "待机中" },
  sleep: { en: "Sleeping", zh: "睡觉中" },
  reading: { en: "Thinking", zh: "思考中" },
  writing: { en: "Streaming", zh: "输出中" },
  searching: { en: "Running tool", zh: "调用工具" },
  waiting: { en: "Waiting input", zh: "等待输入" },
  error: { en: "Error alert", zh: "异常提示" },
  held: { en: "Picked up", zh: "被拎起" },
  dragging: { en: "Dragging", zh: "拖拽中" },
  falling: { en: "Landing", zh: "落地中" },
  wave: { en: "Waving", zh: "招手中" },
  stomp: { en: "Stomping", zh: "跺脚中" },
  bite: { en: "Playful bite", zh: "追指针" },
};

const CAPABILITY_LABELS = {
  patrol: { en: "Patrol", zh: "巡逻" },
  activity: { en: "Activity sync", zh: "工作联动" },
  drag: { en: "Drag & drop", zh: "拖拽互动" },
  sleep: { en: "Sleep", zh: "睡眠" },
  reactions: { en: "Click reactions", zh: "点击反应" },
};

function isZh(language) {
  return typeof language === "string" && language.toLowerCase().startsWith("zh");
}

function t(language, en, zh) {
  return isZh(language) ? zh : en;
}

function poseLabel(pose, visible, stageVisible, language) {
  if (!stageVisible) return t(language, "Overlay hidden", "浮层已隐藏");
  if (!visible) return t(language, "Hidden", "已隐藏");
  const entry = POSE_LABELS[pose];
  if (!entry) return t(language, "Active", "活跃中");
  return isZh(language) ? entry.zh : entry.en;
}

function poseVariant(pose, visible, stageVisible) {
  if (!stageVisible || !visible) return "outline";
  if (pose === "error") return "error";
  if (pose === "waiting") return "warning";
  if (pose === "reading" || pose === "writing" || pose === "searching") return "info";
  if (pose === "sleep") return "secondary";
  return "success";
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

function PetInstanceCard({
  pet,
  stageVisible,
  livePose,
  language,
  onUpdate,
  onRemove,
}) {
  const app = useApp();
  const species = getSpecies(pet.speciesId);
  const zh = isZh(language);
  const avatarUrl = app.assetUrl(species.sprites.idle);
  const activeOnStage = stageVisible && pet.visible;

  return createElement(
    "article",
    {
      className: "a13n-pet-card",
      "data-hidden": String(!activeOnStage),
    },
    createElement(
      "div",
      { className: "a13n-pet-card-top" },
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
        createElement(
          "div",
          { className: "a13n-pet-name-row" },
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
            Badge,
            { variant: poseVariant(livePose, pet.visible, stageVisible) },
            poseLabel(livePose, pet.visible, stageVisible, language),
          ),
        ),
        createElement(
          "div",
          { className: "a13n-pet-meta" },
          createElement(
            "span",
            null,
            `${t(language, "Species", "种类")}: ${speciesName(species, language)}`,
          ),
          species.isDefault &&
            createElement(
              Badge,
              { variant: "secondary", size: "sm" },
              t(language, "Default", "默认"),
            ),
        ),
      ),
      createElement(
        "div",
        { className: "a13n-pet-actions" },
        createElement(
          Button,
          {
            size: "sm",
            variant: "outline",
            disabled: !activeOnStage,
            onClick: () => sendPetCommand(pet.id, "react"),
          },
          t(language, "React", "互动"),
        ),
        createElement(
          Button,
          {
            size: "sm",
            variant: "outline",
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
            size: "sm",
            variant: "outline",
            disabled: !activeOnStage,
            onClick: () => sendPetCommand(pet.id, "reset-position"),
          },
          t(language, "Reset pos", "归位"),
        ),
        createElement(Switch, {
          checked: pet.visible,
          "aria-label": zh ? `显示或隐藏 ${pet.name}` : `Show or hide ${pet.name}`,
          onCheckedChange: (visible) => onUpdate(pet.id, { visible }),
        }),
        createElement(
          Button,
          {
            size: "sm",
            variant: "ghost",
            onClick: () => onRemove(pet.id),
          },
          t(language, "Remove", "移除"),
        ),
      ),
    ),
    createElement(
      "div",
      { className: "a13n-pet-controls" },
      createElement(
        "div",
        { className: "a13n-pet-control" },
        createElement(
          "div",
          { className: "a13n-pet-control-row" },
          createElement(
            "span",
            { className: "a13n-pet-control-label" },
            t(language, "Size", "尺寸"),
          ),
          createElement(
            "span",
            { className: "a13n-pet-control-value" },
            `${pet.size} px`,
          ),
        ),
        createElement("input", {
          className: "a13n-pet-range",
          type: "range",
          min: species.minSize,
          max: species.maxSize,
          step: 4,
          value: pet.size,
          "aria-label": t(language, "Pet size", "宠物尺寸"),
          onChange: (event) =>
            onUpdate(pet.id, { size: Number(event.target.value) }),
        }),
      ),
      createElement(
        "div",
        { className: "a13n-pet-control" },
        createElement(
          "span",
          { className: "a13n-pet-control-label" },
          t(language, "Anchor", "停靠位置"),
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
        { className: "a13n-pet-control" },
        createElement(
          "div",
          { className: "a13n-pet-control-row" },
          createElement(
            "span",
            { className: "a13n-pet-control-label" },
            t(language, "Autonomous patrol", "自由巡逻"),
          ),
          createElement(Switch, {
            checked: pet.patrol,
            "aria-label": t(language, "Autonomous patrol", "自由巡逻"),
            onCheckedChange: (patrol) => onUpdate(pet.id, { patrol }),
          }),
        ),
        createElement(
          "div",
          { className: "a13n-pet-control-row" },
          createElement(
            "span",
            { className: "a13n-pet-control-label" },
            t(language, "Sync Agent activity", "联动工作状态"),
          ),
          createElement(Switch, {
            checked: pet.followActivity,
            "aria-label": t(language, "Sync Agent activity", "联动工作状态"),
            onCheckedChange: (followActivity) =>
              onUpdate(pet.id, { followActivity }),
          }),
        ),
      ),
    ),
  );
}

function GlobalPreferencesSection({
  state,
  language,
  onSetStageVisible,
  onSetSleepAfterMs,
  onResetDefaults,
}) {
  const zh = isZh(language);
  return createElement(
    SettingsSection,
    { title: t(language, "Overlay preferences", "全局行为设置") },
    createElement(
      SettingsRow,
      {
        label: t(language, "Show pet overlay", "显示桌宠浮层"),
        description: t(
          language,
          "Temporarily hide all placed pets without disabling the plugin or theme.",
          "临时隐藏全部桌宠，无需禁用插件或退出草莓来信主题。",
        ),
      },
      createElement(Switch, {
        checked: state.stageVisible,
        "aria-label": t(language, "Show pet overlay", "显示桌宠浮层"),
        onCheckedChange: onSetStageVisible,
      }),
    ),
    createElement(
      SettingsRow,
      {
        label: t(language, "Auto-sleep after idle", "空闲自动休眠"),
        description: t(
          language,
          "Time without keyboard or pointer input before active pets fall asleep.",
          "无鼠标/键盘操作后自动进入睡眠状态的等待时间。",
        ),
      },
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
      {
        label: t(language, "Reset layout", "恢复默认配置"),
        description: t(
          language,
          "Restore the single default a13n-chan companion and default behavior.",
          "重置为默认的单只 a13n 娘与初始行为参数。",
        ),
      },
      createElement(
        Button,
        {
          size: "sm",
          variant: "outline",
          onClick: () => onResetDefaults(language),
        },
        t(language, "Restore defaults", "恢复默认"),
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
  const speciesList = listSpecies();
  const zh = isZh(language);
  const visibleCount = state.stageVisible
    ? state.pets.filter((pet) => pet.visible).length
    : 0;

  return createElement(
    "div",
    { className: "a13n-pet-page" },
    createElement(
      "div",
      { className: "a13n-pet-page-inner" },
      createElement(PageHeader, {
        title: t(language, "Pets", "宠物"),
        description: t(
          language,
          "Place one or more companions on the Harness workbench, tune their size and behavior, or switch species.",
          "在 Harness 工作台放置一只或多只桌宠，随时调整尺寸、位置、巡逻与状态联动。",
        ),
        actions: createElement(
          "div",
          { className: "a13n-pet-actions" },
          createElement(
            Button,
            {
              variant: "outline",
              size: "sm",
              onClick: () => setStageVisible(!state.stageVisible),
            },
            state.stageVisible
              ? t(language, "Hide overlay", "隐藏浮层")
              : t(language, "Show overlay", "显示浮层"),
          ),
          createElement(
            Button,
            {
              size: "sm",
              onClick: () => addPet(DEFAULT_SPECIES_ID, { language }),
            },
            t(language, "+ Add Pet", "+ 添加宠物"),
          ),
        ),
      }),

      !state.stageVisible &&
        createElement(
          "div",
          { className: "a13n-pet-banner", role: "status" },
          createElement(
            "span",
            null,
            t(
              language,
              "The pet overlay is currently hidden. Turn it back on to see your companions.",
              "桌宠浮层当前已隐藏，开启后即可在页面底部看到已放置的宠物。",
            ),
          ),
          createElement(
            Button,
            { size: "xs", variant: "outline", onClick: () => setStageVisible(true) },
            t(language, "Show now", "立即显示"),
          ),
        ),

      createElement(
        "section",
        null,
        createElement(
          "div",
          { className: "a13n-pet-section-head" },
          createElement("h2", null, t(language, "Placed pets", "已放置的宠物")),
          createElement(
            "span",
            null,
            zh
              ? `共 ${state.pets.length} 只 · 当前显示 ${visibleCount} 只`
              : `${state.pets.length} total · ${visibleCount} visible`,
          ),
        ),
        state.pets.length === 0
          ? createElement(
              "div",
              { className: "a13n-pet-empty" },
              createElement(HostIcon, { name: "paw", size: 24 }),
              createElement(
                "p",
                null,
                t(
                  language,
                  "No pets placed yet. Add a13n-chan from below to keep you company.",
                  "还没有放置桌宠，点击下方按钮放一只 a13n 娘陪你工作吧。",
                ),
              ),
              createElement(
                Button,
                {
                  size: "sm",
                  onClick: () => addPet(DEFAULT_SPECIES_ID, { language }),
                },
                t(language, "Place a13n-chan", "放置默认宠物 a13n 娘"),
              ),
            )
          : createElement(
              "div",
              { className: "a13n-pet-list" },
              state.pets.map((pet) =>
                createElement(PetInstanceCard, {
                  key: pet.id,
                  pet,
                  stageVisible: state.stageVisible,
                  livePose: runtimePoses.get(pet.id),
                  language,
                  onUpdate: updatePet,
                  onRemove: removePet,
                }),
              ),
            ),
      ),

      createElement(
        "section",
        null,
        createElement(
          "div",
          { className: "a13n-pet-section-head" },
          createElement("h2", null, t(language, "Pet catalog", "宠物图鉴")),
          createElement(
            "span",
            null,
            zh
              ? `${speciesList.length} 个可用宠物包`
              : `${speciesList.length} available pack`,
          ),
        ),
        createElement(
          "div",
          { className: "a13n-pet-catalog" },
          speciesList.map((species) => {
            const count = state.pets.filter((pet) => pet.speciesId === species.id).length;
            return createElement(
              "div",
              { key: species.id, className: "a13n-pet-species-card" },
              createElement(
                "div",
                { className: "a13n-pet-species-head" },
                createElement(
                  "div",
                  { className: "a13n-pet-avatar" },
                  createElement("img", {
                    src: app.assetUrl(species.sprites.idle),
                    alt: speciesName(species, language),
                  }),
                ),
                createElement(
                  "div",
                  null,
                  createElement(
                    "div",
                    { className: "a13n-pet-species-title" },
                    createElement("span", null, speciesName(species, language)),
                    species.isDefault &&
                      createElement(
                        Badge,
                        { variant: "secondary", size: "sm" },
                        t(language, "Default", "默认"),
                      ),
                  ),
                ),
              ),
              createElement(
                "p",
                { className: "a13n-pet-species-desc" },
                speciesTagline(species, language),
              ),
              createElement(
                "div",
                { className: "a13n-pet-tags" },
                species.capabilities.map((cap) => {
                  const entry = CAPABILITY_LABELS[cap];
                  return createElement(
                    Badge,
                    { key: cap, variant: "outline", size: "sm" },
                    entry ? (zh ? entry.zh : entry.en) : cap,
                  );
                }),
              ),
              createElement(
                "div",
                { className: "a13n-pet-species-foot" },
                createElement(
                  "span",
                  { className: "a13n-pet-control-value" },
                  zh ? `已放置 ${count} 只` : `${count} placed`,
                ),
                createElement(
                  Button,
                  {
                    size: "sm",
                    variant: "outline",
                    onClick: () => addPet(species.id, { language }),
                  },
                  t(language, "+ Place", "+ 放置一只"),
                ),
              ),
            );
          }),
          createElement(
            "div",
            {
              className: "a13n-pet-species-card",
              "data-placeholder": "true",
            },
            createElement(
              "div",
              { className: "a13n-pet-species-title" },
              createElement(HostIcon, { name: "sparkles", size: 16 }),
              createElement(
                "span",
                null,
                t(language, "More pet packs", "更多宠物包"),
              ),
            ),
            createElement(
              "p",
              { className: "a13n-pet-species-desc" },
              t(
                language,
                "a13n-pet uses a pluggable species registry. Additional built-in and custom pet packs will appear here automatically.",
                "a13n-pet 已抽象为可扩展的宠物包注册表，后续新增的内置角色或自定义宠物包会自动出现在这里供一键放置。",
              ),
            ),
          ),
        ),
      ),

      createElement(GlobalPreferencesSection, {
        state,
        language,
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
    createElement(PageHeader, {
      title: t(language, "a13n-pet", "a13n-pet 宠物"),
      description: t(
        language,
        "Configure the desktop pet overlay or jump to the sidebar Pet manager.",
        "配置桌宠浮层全局行为，或打开侧边栏宠物管理页管理多只宠物。",
      ),
      actions: createElement(
        Button,
        {
          size: "sm",
          variant: "outline",
          onClick: () => actions.navigateToAppPage("a13n-pet", "pets"),
        },
        t(language, "Open Pet Manager", "打开宠物管理页"),
      ),
    }),
    createElement(GlobalPreferencesSection, {
      state,
      language,
      onSetStageVisible: setStageVisible,
      onSetSleepAfterMs: setSleepAfterMs,
      onResetDefaults: resetDefaults,
    }),
  );
}
