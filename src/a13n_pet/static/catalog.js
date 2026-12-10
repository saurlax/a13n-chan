import { appText } from "@a13n/harness-ui";

export const DEFAULT_SPECIES_ID = "a13n-chan";

const BUILTIN_SPECIES = [
  {
    id: "a13n-chan",
    isDefault: true,
    name: {
      en: "a13n-chan",
      "zh-CN": "a13n 娘",
      zh: "a13n 娘",
    },
    tagline: {
      en: "Default chibi companion with an indigo asterisk hair clip.",
      "zh-CN": "默认 Q 版桌宠，佩戴靛蓝星号发卡。",
      zh: "默认 Q 版桌宠，佩戴靛蓝星号发卡。",
    },
    defaultSize: 108,
    minSize: 72,
    maxSize: 180,
    hitboxRatio: { width: 74 / 108, height: 99 / 108 },
    patrolSpeed: 0.036,
    sprites: {
      idle: "pets/a13n-chan/idle.png",
      walk: "pets/a13n-chan/walk.png",
      panic: "pets/a13n-chan/panic.png",
      activity: "pets/a13n-chan/activity.png",
      reactions: "pets/a13n-chan/reactions.png",
    },
    reactions: ["wave", "stomp", "bite"],
    capabilities: ["patrol", "activity", "drag", "sleep", "reactions"],
    themeId: "strawberry-letter",
  },
];

const speciesRegistry = new Map(
  BUILTIN_SPECIES.map((pack) => [pack.id, Object.freeze(pack)]),
);

export function listSpecies() {
  return Array.from(speciesRegistry.values());
}

export function getSpecies(id) {
  return speciesRegistry.get(id) ?? speciesRegistry.get(DEFAULT_SPECIES_ID);
}

export function registerSpecies(pack) {
  if (!pack || typeof pack.id !== "string" || !pack.id.trim()) {
    throw new Error("Invalid pet pack: missing id.");
  }
  speciesRegistry.set(pack.id, Object.freeze(pack));
}

export function speciesName(pack, language) {
  return appText(pack.name, language);
}

export function speciesTagline(pack, language) {
  return appText(pack.tagline, language);
}
