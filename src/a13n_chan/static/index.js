import {
  createElement,
  defineApp,
  useEffect,
  useHostActivity,
  useHostContext,
  useLayoutEffect,
  useMediaQuery,
  useRef,
  useState,
} from "@a13n/harness-ui";
import { activityPose } from "./activity.js";
import { useStrawberryEffects } from "./strawberry-effects.js";

const PATROL_MS = 7_000;
const SLEEP_MS = 90_000;
const DRAG_THRESHOLD = 5;
const REACTION_MS = { wave: 1_450, stomp: 1_100, bite: 950 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const transform = ({ x, lift }) => `translate3d(${x}px, ${-lift}px, 0)`;

function chooseReaction(pointer, previous) {
  const choices = pointer ? ["wave", "stomp", "bite"] : ["wave", "stomp"];
  const available = choices.filter((name) => name !== previous);
  return available[Math.floor(Math.random() * available.length)];
}

function useQuietPose(active) {
  const [pose, setPose] = useState("walk");

  useEffect(() => {
    if (active) return;

    let standby;
    let sleep;
    function wake() {
      clearTimeout(standby);
      clearTimeout(sleep);
      setPose("walk");
      standby = setTimeout(() => setPose("idle"), PATROL_MS);
      sleep = setTimeout(() => setPose("sleep"), SLEEP_MS);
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
  }, [active]);

  return pose;
}

function Companion() {
  const activity = activityPose(useHostActivity());
  const { language, skin } = useHostContext();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const forcedColors = useMediaQuery("(forced-colors: active)");
  useStrawberryEffects(
    skin?.appId === "a13n-chan" &&
    skin.themeId === "strawberry-letter" &&
    !reducedMotion &&
    !forcedColors
  );
  const quiet = useQuietPose(Boolean(activity));
  const [interaction, setInteraction] = useState(null);
  const [reaction, setReaction] = useState(null);
  const stage = useRef(null);
  const pet = useRef(null);
  const position = useRef({ x: 0, lift: 0 });
  const direction = useRef(-1);
  const pointer = useRef(null);
  const lastReaction = useRef();
  const landing = useRef(null);
  const pose = interaction ?? reaction ?? activity ?? (reducedMotion && quiet === "walk" ? "idle" : quiet);

  function bounds() {
    return {
      x: Math.max(0, stage.current.clientWidth - pet.current.offsetWidth),
      lift: Math.max(0, stage.current.clientHeight - pet.current.offsetHeight),
    };
  }

  function place(x, lift) {
    const limit = bounds();
    const next = { x: clamp(x, 0, limit.x), lift: clamp(lift, 0, limit.lift) };
    position.current = next;
    pet.current.style.transform = transform(next);
    pet.current.dataset.airborne = String(next.lift > 1);
  }

  function face(next) {
    direction.current = next;
    pet.current.dataset.facing = next < 0 ? "left" : "right";
  }

  function releaseToGround() {
    const { x, lift } = position.current;
    place(x, 0);
    if (lift <= 1 || reducedMotion) {
      setInteraction(null);
      return;
    }

    pet.current.dataset.airborne = "true";
    setInteraction("falling");
    const duration = clamp(430 + lift * 1.15, 430, 1_100);
    const animation = pet.current.animate(
      [0, 0.42, 0.78, 1].map((offset, index) => ({
        offset,
        transform: transform({
          x: clamp(x + [0, 7, -3, 0][index] * direction.current, 0, bounds().x),
          lift: lift * (1 - offset),
        }),
      })),
      { duration, easing: "cubic-bezier(.28,.18,.48,1)" },
    );
    landing.current = animation;
    animation.onfinish = () => {
      if (landing.current !== animation) return;
      landing.current = null;
      pet.current.dataset.airborne = "false";
      setInteraction(null);
    };
  }

  useLayoutEffect(() => {
    place(bounds().x - 18, 0);
    face(-1);
    const element = stage.current;
    const resize = new ResizeObserver(() => place(position.current.x, position.current.lift));
    resize.observe(element);
    return () => {
      resize.disconnect();
      landing.current?.cancel();
    };
  }, []);

  useEffect(() => {
    if (pose !== "walk" || reducedMotion) return;
    let frame;
    let last;
    function patrol(now) {
      const elapsed = last === undefined ? 0 : Math.min(now - last, 45);
      last = now;
      const max = bounds().x;
      let x = position.current.x + direction.current * elapsed * 0.036;
      if (x <= 0 || x >= max) {
        face(x <= 0 ? 1 : -1);
        x = clamp(x, 0, max);
      }
      place(x, 0);
      frame = requestAnimationFrame(patrol);
    }
    frame = requestAnimationFrame(patrol);
    return () => cancelAnimationFrame(frame);
  }, [pose, reducedMotion]);

  function aimBite(point) {
    const box = pet.current.getBoundingClientRect();
    const dx = point.clientX - (box.left + box.width / 2);
    const dy = point.clientY - (box.top + box.height / 2);
    if (Math.hypot(dx, dy) > 100) return false;
    const side = dx < 0 ? -1 : 1;
    face(side);
    pet.current.style.setProperty("--chan-bite-x", `${dx - side * 19}px`);
    pet.current.style.setProperty("--chan-bite-y", `${dy + 11}px`);
    return true;
  }

  useEffect(() => {
    if (!reaction) return;
    const timeout = setTimeout(() => setReaction(null), REACTION_MS[reaction]);
    if (reaction !== "bite") return () => clearTimeout(timeout);

    const element = pet.current;
    function follow(event) {
      if (!aimBite(event)) setReaction(null);
    }
    window.addEventListener("pointermove", follow);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("pointermove", follow);
      element.style.removeProperty("--chan-bite-x");
      element.style.removeProperty("--chan-bite-y");
    };
  }, [reaction]);

  function react(point) {
    const hasLivePointer = point?.pointerType === "mouse" && !reducedMotion;
    const next = chooseReaction(hasLivePointer, lastReaction.current);
    if (next === "bite") aimBite(point);
    lastReaction.current = next;
    setReaction(next);
  }

  function handleDown(event) {
    if (event.button !== 0 || pointer.current) return;

    if (landing.current) {
      const ground = stage.current.getBoundingClientRect();
      const visible = pet.current.getBoundingClientRect();
      landing.current.cancel();
      landing.current = null;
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

  const label = language.startsWith("zh")
    ? "a13n 娘，点击互动或拖动"
    : "a13n-chan. Click to react or drag to move.";
  return createElement(
    "div", { className: "a13n-chan-stage", ref: stage },
    createElement(
      "button",
      {
        className: "a13n-chan-pet",
        type: "button",
        ref: pet,
        "data-pose": pose,
        "aria-label": label,
        onPointerDown: handleDown,
        onPointerMove: handleMove,
        onPointerUp: finishPointer,
        onPointerCancel: (event) => finishPointer(event, true),
        onLostPointerCapture: (event) => finishPointer(event, true),
        onClick: (event) => { if (event.detail === 0) react(); },
      },
      createElement("span", { className: "a13n-chan-art", "aria-hidden": true }),
    ),
  );
}

export default defineApp({
  overlays: [{ id: "companion", component: Companion }],
});
