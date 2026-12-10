import {
  createElement,
  useApp,
  useEffect,
  useHostActivity,
  useHostContext,
  useLayoutEffect,
  useMediaQuery,
  useMemo,
  useRef,
  useState,
} from "@a13n/harness-ui";
import { activityPose } from "./activity.js";
import { getSpecies, speciesName } from "./catalog.js";
import {
  setRuntimePose,
  subscribePetCommands,
  usePetStore,
} from "./store.js";
import { useStrawberryEffects } from "./strawberry-effects.js";

const PATROL_MS = 7_000;
const DRAG_THRESHOLD = 5;
const REACTION_MS = { wave: 1_450, stomp: 1_100, bite: 950 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const transform = ({ x, lift }) => `translate3d(${x}px, ${-lift}px, 0)`;

function chooseReaction(choices, pointer, previous) {
  const allowed = pointer ? choices : choices.filter((name) => name !== "bite");
  const pool = allowed.length > 0 ? allowed : ["wave"];
  const available = pool.filter((name) => name !== previous);
  const candidates = available.length > 0 ? available : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function useQuietPose(paused, patrolEnabled, sleepAfterMs) {
  const [pose, setPose] = useState(patrolEnabled ? "walk" : "idle");

  useEffect(() => {
    if (paused) return;

    let standby;
    let sleep;
    function wake() {
      clearTimeout(standby);
      clearTimeout(sleep);
      setPose(patrolEnabled ? "walk" : "idle");
      if (patrolEnabled) {
        standby = setTimeout(() => setPose("idle"), PATROL_MS);
      }
      if (sleepAfterMs > 0) {
        sleep = setTimeout(() => setPose("sleep"), sleepAfterMs);
      }
    }

    wake();
    window.addEventListener("pointerdown", wake, true);
    window.addEventListener("keydown", wake, true);
    return () => {
      clearTimeout(standby);
      clearTimeout(sleep);
      window.removeEventListener("pointerdown", wake, true);
      window.removeEventListener("keydown", wake, true);
    };
  }, [paused, patrolEnabled, sleepAfterMs]);

  return pose;
}

function anchorX(anchor, maxX, bucketIndex) {
  const stagger = bucketIndex * 78;
  if (anchor === "left") return clamp(18 + stagger, 0, maxX);
  if (anchor === "center") {
    const offset =
      bucketIndex === 0
        ? 0
        : (bucketIndex % 2 === 1 ? -1 : 1) * Math.ceil(bucketIndex / 2) * 78;
    return clamp(maxX / 2 + offset, 0, maxX);
  }
  return clamp(maxX - 18 - stagger, 0, maxX);
}

function PetActor({
  pet,
  bucketIndex,
  hostActivity,
  sleepAfterMs,
  reducedMotion,
  language,
  onWake,
}) {
  const app = useApp();
  const species = getSpecies(pet.speciesId);
  const activity = pet.followActivity ? hostActivity : undefined;
  const quiet = useQuietPose(
    pet.sleeping || Boolean(activity),
    pet.patrol,
    sleepAfterMs,
  );
  const [interaction, setInteraction] = useState(null);
  const [reaction, setReaction] = useState(null);
  const actorRef = useRef(null);
  const position = useRef({ x: 0, lift: 0 });
  const direction = useRef(pet.anchor === "left" ? 1 : -1);
  const pointer = useRef(null);
  const lastReaction = useRef();
  const landing = useRef(null);
  const bucketIndexRef = useRef(bucketIndex);
  bucketIndexRef.current = bucketIndex;
  const mountedAnchor = useRef(null);

  const pose =
    interaction ??
    reaction ??
    (pet.sleeping
      ? "sleep"
      : activity ?? (reducedMotion && quiet === "walk" ? "idle" : quiet));

  const spriteStyle = useMemo(
    () => ({
      "--pet-size": `${pet.size}px`,
      "--pet-hitbox-w": String(species.hitboxRatio.width),
      "--pet-hitbox-h": String(species.hitboxRatio.height),
      "--pet-sprite-idle": `url("${app.assetUrl(species.sprites.idle)}")`,
      "--pet-sprite-walk": `url("${app.assetUrl(species.sprites.walk)}")`,
      "--pet-sprite-panic": `url("${app.assetUrl(species.sprites.panic)}")`,
      "--pet-sprite-activity": `url("${app.assetUrl(species.sprites.activity)}")`,
      "--pet-sprite-reactions": `url("${app.assetUrl(species.sprites.reactions)}")`,
    }),
    [app, pet.size, species],
  );

  useEffect(() => {
    setRuntimePose(pet.id, pose);
  }, [pet.id, pose]);

  useEffect(() => () => setRuntimePose(pet.id, null), [pet.id]);

  function stageElement() {
    return actorRef.current?.parentElement ?? null;
  }

  function bounds() {
    const stageEl = stageElement();
    if (!stageEl || !actorRef.current) return { x: 0, lift: 0 };
    return {
      x: Math.max(0, stageEl.clientWidth - actorRef.current.offsetWidth),
      lift: Math.max(0, stageEl.clientHeight - actorRef.current.offsetHeight),
    };
  }

  function place(x, lift) {
    if (!actorRef.current) return;
    const limit = bounds();
    const next = { x: clamp(x, 0, limit.x), lift: clamp(lift, 0, limit.lift) };
    position.current = next;
    actorRef.current.style.transform = transform(next);
    actorRef.current.dataset.airborne = String(next.lift > 1);
  }

  function face(next) {
    direction.current = next;
    if (actorRef.current) {
      actorRef.current.dataset.facing = next < 0 ? "left" : "right";
    }
  }

  function cancelLanding() {
    if (!landing.current) return;
    const active = landing.current;
    landing.current = null;
    active.cancel();
    if (actorRef.current) actorRef.current.dataset.airborne = "false";
    setInteraction((current) => (current === "falling" ? null : current));
  }

  function moveToAnchor(anchor = pet.anchor) {
    cancelLanding();
    const limit = bounds();
    place(anchorX(anchor, limit.x, bucketIndexRef.current), 0);
    face(anchor === "left" ? 1 : -1);
  }

  function releaseToGround() {
    if (!actorRef.current) return;
    const { x, lift } = position.current;
    place(x, 0);
    if (lift <= 1 || reducedMotion) {
      setInteraction(null);
      return;
    }

    actorRef.current.dataset.airborne = "true";
    setInteraction("falling");
    const duration = clamp(430 + lift * 1.15, 430, 1_100);
    const animation = actorRef.current.animate(
      [0, 0.42, 0.78, 1].map((offset, step) => ({
        offset,
        transform: transform({
          x: clamp(x + [0, 7, -3, 0][step] * direction.current, 0, bounds().x),
          lift: lift * (1 - offset),
        }),
      })),
      { duration, easing: "cubic-bezier(.28,.18,.48,1)" },
    );
    landing.current = animation;
    const settle = () => {
      if (landing.current !== animation) return;
      landing.current = null;
      if (actorRef.current) actorRef.current.dataset.airborne = "false";
      setInteraction((current) => (current === "falling" ? null : current));
    };
    animation.onfinish = settle;
    animation.oncancel = settle;
  }

  useLayoutEffect(() => {
    mountedAnchor.current = pet.anchor;
    moveToAnchor(pet.anchor);
    const element = stageElement();
    if (!element) return () => cancelLanding();
    const resize = new ResizeObserver(() =>
      place(position.current.x, position.current.lift),
    );
    resize.observe(element);
    return () => {
      resize.disconnect();
      cancelLanding();
    };
  }, []);

  useLayoutEffect(() => {
    if (mountedAnchor.current === pet.anchor) return;
    mountedAnchor.current = pet.anchor;
    moveToAnchor(pet.anchor);
  }, [pet.anchor]);

  useLayoutEffect(() => {
    place(position.current.x, position.current.lift);
  }, [pet.size]);

  useEffect(() => {
    if (pose !== "walk" || reducedMotion) return;
    let frame;
    let last;
    const speed = species.patrolSpeed;
    function patrol(now) {
      const elapsed = last === undefined ? 0 : Math.min(now - last, 45);
      last = now;
      const max = bounds().x;
      let x = position.current.x + direction.current * elapsed * speed;
      if (x <= 0 || x >= max) {
        face(x <= 0 ? 1 : -1);
        x = clamp(x, 0, max);
      }
      place(x, 0);
      frame = requestAnimationFrame(patrol);
    }
    frame = requestAnimationFrame(patrol);
    return () => cancelAnimationFrame(frame);
  }, [pose, reducedMotion, species.patrolSpeed]);

  function aimBite(point) {
    if (!actorRef.current) return false;
    const box = actorRef.current.getBoundingClientRect();
    const dx = point.clientX - (box.left + box.width / 2);
    const dy = point.clientY - (box.top + box.height / 2);
    if (Math.hypot(dx, dy) > 100) return false;
    const side = dx < 0 ? -1 : 1;
    face(side);
    actorRef.current.style.setProperty("--pet-bite-x", `${dx - side * 19}px`);
    actorRef.current.style.setProperty("--pet-bite-y", `${dy + 11}px`);
    return true;
  }

  useEffect(() => {
    if (!reaction) return;
    const timeout = setTimeout(
      () => setReaction(null),
      REACTION_MS[reaction] ?? 1_200,
    );
    if (reaction !== "bite") return () => clearTimeout(timeout);

    const element = actorRef.current;
    function follow(event) {
      if (!aimBite(event)) setReaction(null);
    }
    window.addEventListener("pointermove", follow);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("pointermove", follow);
      element?.style.removeProperty("--pet-bite-x");
      element?.style.removeProperty("--pet-bite-y");
    };
  }, [reaction]);

  function react(point) {
    if (pet.sleeping) onWake(pet.id);
    const hasLivePointer = point?.pointerType === "mouse" && !reducedMotion;
    const next = chooseReaction(
      species.reactions,
      hasLivePointer,
      lastReaction.current,
    );
    if (next === "bite" && point) aimBite(point);
    lastReaction.current = next;
    setReaction(next);
  }

  const commandHandlerRef = useRef(null);
  commandHandlerRef.current = (command) => {
    if (command === "react") {
      react();
    } else if (command === "reset-position") {
      setInteraction(null);
      moveToAnchor(pet.anchor);
    }
  };

  useEffect(
    () =>
      subscribePetCommands(({ petId, command }) => {
        if (petId === pet.id) commandHandlerRef.current?.(command);
      }),
    [pet.id],
  );

  function handleDown(event) {
    if (event.button !== 0 || pointer.current) return;

    const stageEl = stageElement();
    if (landing.current && stageEl && actorRef.current) {
      const ground = stageEl.getBoundingClientRect();
      const visible = actorRef.current.getBoundingClientRect();
      cancelLanding();
      place(visible.left - ground.left, ground.bottom - visible.bottom);
    }

    setReaction(null);
    pointer.current = {
      id: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      origin: position.current,
      dragging: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setInteraction("held");
  }

  function handleMove(event) {
    const drag = pointer.current;
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.clientX;
    const dy = event.clientY - drag.clientY;
    if (!drag.dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;

    if (!drag.dragging) {
      drag.dragging = true;
      setInteraction("dragging");
    }
    if (Math.abs(event.movementX) > 1) face(Math.sign(event.movementX));
    place(drag.origin.x + dx, drag.origin.lift - dy);
  }

  function finishPointer(event, cancelled = false) {
    const drag = pointer.current;
    if (drag?.id !== event.pointerId) return;
    pointer.current = null;
    releaseToGround();
    if (!cancelled && !drag.dragging) react(event);
  }

  const displayName = pet.name.trim() || speciesName(species, language);
  const label = language.startsWith("zh")
    ? `${displayName}，点击互动或拖动`
    : `${displayName}. Click to react or drag to move.`;

  return createElement(
    "button",
    {
      className: "a13n-pet-actor",
      type: "button",
      ref: actorRef,
      style: spriteStyle,
      title: displayName,
      "data-pet-id": pet.id,
      "data-species": pet.speciesId,
      "data-pose": pose,
      "aria-label": label,
      onPointerDown: handleDown,
      onPointerMove: handleMove,
      onPointerUp: finishPointer,
      onPointerCancel: (event) => finishPointer(event, true),
      onLostPointerCapture: (event) => finishPointer(event, true),
      onClick: (event) => {
        if (event.detail === 0) react();
      },
    },
    createElement("span", { className: "a13n-pet-art", "aria-hidden": true }),
  );
}

export function PetStage() {
  const hostActivity = activityPose(useHostActivity());
  const { language, skin } = useHostContext();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const forcedColors = useMediaQuery("(forced-colors: active)");
  useStrawberryEffects(
    skin?.appId === "a13n-pet" &&
      skin.themeId === "strawberry-letter" &&
      !reducedMotion &&
      !forcedColors,
  );

  const { state, updatePet } = usePetStore(language);
  const visiblePets = state.pets.filter((pet) => pet.visible);

  if (!state.stageVisible || visiblePets.length === 0) {
    return null;
  }

  const bucketCounts = { left: 0, center: 0, right: 0 };

  return createElement(
    "div",
    { className: "a13n-pet-stage" },
    visiblePets.map((pet) => {
      const bucketIndex = bucketCounts[pet.anchor] ?? 0;
      bucketCounts[pet.anchor] = bucketIndex + 1;
      return createElement(PetActor, {
        key: pet.id,
        pet,
        bucketIndex,
        hostActivity,
        sleepAfterMs: state.sleepAfterMs,
        reducedMotion,
        language,
        onWake: (petId) => updatePet(petId, { sleeping: false }),
      });
    }),
  );
}
