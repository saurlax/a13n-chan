import {
  useApp,
  useEffect,
  useSyncExternalStore,
} from "@a13n/harness-ui";
import {
  DEFAULT_SPECIES_ID,
  getSpecies,
  speciesName,
} from "./catalog.js";

const STORAGE_KEY = "state.v1";
const ANCHORS = new Set(["left", "center", "right"]);

let cachedState = null;
let cachedRaw = undefined;
const listeners = new Set();
const commandListeners = new Set();
const runtimePoses = new Map();
const runtimeListeners = new Set();

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function makeDefaultPet(speciesId = DEFAULT_SPECIES_ID, language = "en", index = 0) {
  const species = getSpecies(speciesId);
  const baseName = speciesName(species, language);
  const suffix = index > 0 ? ` #${index + 1}` : "";
  return {
    id: index === 0 ? "pet-default" : `pet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    speciesId: species.id,
    name: `${baseName}${suffix}`,
    visible: true,
    size: species.defaultSize,
    anchor: index === 0 ? "right" : index % 2 === 1 ? "left" : "center",
    patrol: true,
    followActivity: true,
    sleeping: false,
  };
}

export function createDefaultState(language = "en") {
  return {
    version: 1,
    stageVisible: true,
    sleepAfterMs: 90_000,
    pets: [makeDefaultPet(DEFAULT_SPECIES_ID, language, 0)],
  };
}

function sanitizePet(raw, fallbackIndex) {
  if (!raw || typeof raw !== "object") return null;
  const species = getSpecies(typeof raw.speciesId === "string" ? raw.speciesId : DEFAULT_SPECIES_ID);
  const id = typeof raw.id === "string" && raw.id.trim()
    ? raw.id.trim()
    : `pet-${fallbackIndex + 1}`;
  const name = typeof raw.name === "string"
    ? raw.name.slice(0, 32)
    : speciesName(species, "en");
  const size = typeof raw.size === "number" && Number.isFinite(raw.size)
    ? Math.round(clamp(raw.size, species.minSize, species.maxSize))
    : species.defaultSize;
  const anchor = ANCHORS.has(raw.anchor) ? raw.anchor : "right";
  return {
    id,
    speciesId: species.id,
    name,
    visible: raw.visible !== false,
    size,
    anchor,
    patrol: raw.patrol !== false,
    followActivity: raw.followActivity !== false,
    sleeping: raw.sleeping === true,
  };
}

function sanitizeState(raw, language = "en") {
  if (!raw || typeof raw !== "object") return createDefaultState(language);
  const seen = new Set();
  const pets = Array.isArray(raw.pets)
    ? raw.pets
        .map((item, idx) => sanitizePet(item, idx))
        .filter((item) => {
          if (!item || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        })
    : createDefaultState(language).pets;

  const sleepAfterMs =
    typeof raw.sleepAfterMs === "number" && Number.isFinite(raw.sleepAfterMs) && raw.sleepAfterMs >= 0
      ? Math.round(raw.sleepAfterMs)
      : 90_000;

  return {
    version: 1,
    stageVisible: raw.stageVisible !== false,
    sleepAfterMs,
    pets,
  };
}

function readFromStorage(storage, language = "en") {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState(language);
    return sanitizeState(JSON.parse(raw), language);
  } catch {
    return createDefaultState(language);
  }
}

function writeToStorage(storage, nextState) {
  try {
    const serialized = JSON.stringify(nextState);
    cachedRaw = serialized;
    storage?.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota / private-mode errors and keep in-memory state.
  }
}

function ensureLoaded(storage, language = "en") {
  if (!cachedState) {
    try {
      cachedRaw = storage?.getItem(STORAGE_KEY) ?? null;
    } catch {
      cachedRaw = null;
    }
    cachedState = readFromStorage(storage, language);
  }
  return cachedState;
}

function emit() {
  for (const listener of listeners) listener();
}

function commit(storage, updater, language = "en") {
  const prev = ensureLoaded(storage, language);
  const next = sanitizeState(updater(prev), language);
  cachedState = next;
  writeToStorage(storage, next);
  emit();
  return next;
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePetStore(language = "en") {
  const app = useApp();
  const storage = app.storage;

  const state = useSyncExternalStore(
    subscribe,
    () => ensureLoaded(storage, language),
    () => ensureLoaded(storage, language),
  );

  useEffect(() => {
    function handleStorage() {
      let raw = null;
      try {
        raw = storage?.getItem(STORAGE_KEY) ?? null;
      } catch {
        return;
      }
      if (raw === cachedRaw) return;
      cachedRaw = raw;
      cachedState = readFromStorage(storage, language);
      emit();
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [storage, language]);

  return {
    state,
    setStageVisible(stageVisible) {
      commit(storage, (prev) => ({ ...prev, stageVisible: Boolean(stageVisible) }), language);
    },
    setSleepAfterMs(sleepAfterMs) {
      commit(storage, (prev) => ({ ...prev, sleepAfterMs }), language);
    },
    addPet(speciesId = DEFAULT_SPECIES_ID, options = {}) {
      let created;
      commit(
        storage,
        (prev) => {
          const sameSpeciesCount = prev.pets.filter((pet) => pet.speciesId === speciesId).length;
          const base = makeDefaultPet(speciesId, options.language ?? language, prev.pets.length);
          const species = getSpecies(speciesId);
          const defaultLabel = speciesName(species, options.language ?? language);
          created = {
            ...base,
            id: `pet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            name: options.name?.trim() || (sameSpeciesCount === 0 ? defaultLabel : `${defaultLabel} #${sameSpeciesCount + 1}`),
            anchor: options.anchor ?? (["right", "left", "center"][prev.pets.length % 3]),
          };
          return {
            ...prev,
            stageVisible: true,
            pets: [...prev.pets, created],
          };
        },
        language,
      );
      return created;
    },
    updatePet(petId, patch) {
      commit(
        storage,
        (prev) => ({
          ...prev,
          pets: prev.pets.map((pet) => (pet.id === petId ? { ...pet, ...patch } : pet)),
        }),
        language,
      );
    },
    removePet(petId) {
      runtimePoses.delete(petId);
      emitRuntime();
      commit(
        storage,
        (prev) => ({
          ...prev,
          pets: prev.pets.filter((pet) => pet.id !== petId),
        }),
        language,
      );
    },
    resetDefaults(lang = language) {
      commit(storage, () => createDefaultState(lang), lang);
    },
  };
}

export function sendPetCommand(petId, command) {
  for (const listener of commandListeners) {
    listener({ petId, command });
  }
}

export function subscribePetCommands(listener) {
  commandListeners.add(listener);
  return () => commandListeners.delete(listener);
}

let runtimeSnapshot = new Map();

function emitRuntime() {
  runtimeSnapshot = new Map(runtimePoses);
  for (const listener of runtimeListeners) listener();
}

export function setRuntimePose(petId, pose) {
  if (pose == null) {
    if (!runtimePoses.has(petId)) return;
    runtimePoses.delete(petId);
  } else {
    if (runtimePoses.get(petId) === pose) return;
    runtimePoses.set(petId, pose);
  }
  emitRuntime();
}

function subscribeRuntime(listener) {
  runtimeListeners.add(listener);
  return () => runtimeListeners.delete(listener);
}

export function usePetRuntimePoses() {
  return useSyncExternalStore(
    subscribeRuntime,
    () => runtimeSnapshot,
    () => runtimeSnapshot,
  );
}
