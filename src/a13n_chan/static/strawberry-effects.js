import { useEffect } from "@a13n/harness-ui";

const PARTICLES = [
  ["petal", "#e9579a"],
  ["star", "#c07ae4"],
  ["petal", "#ff9dbf"],
  ["sprinkle", "#a480e9"],
  ["petal", "#ed76ae"],
  ["star", "#e8ab48"],
  ["petal", "#c98ee8"],
  ["sprinkle", "#ee659e"],
  ["petal", "#f38eac"],
];
const MAX_BURSTS = 5;
const BURST_LIFETIME_MS = 620;
const CONTROL =
  'button, [role="button"], [role="menuitem"], [role="option"], [data-a13n-button]';
const DISABLED = ':disabled, [aria-disabled="true"], [data-disabled]';

function makeBurst(x, y) {
  const burst = document.createElement("div");
  burst.className = "a13n-chan-flower-burst";
  burst.style.left = `${x}px`;
  burst.style.top = `${y}px`;
  const direction = Math.random() * Math.PI * 2;

  for (const [index, [shape, color]] of PARTICLES.entries()) {
    const angle = direction + (index * (Math.PI * 2)) / PARTICLES.length;
    const distance = 34 + Math.random() * 27;
    const particle = document.createElement("span");
    particle.dataset.shape = shape;
    particle.style.backgroundColor = color;
    particle.style.setProperty(
      "--chan-drift-x",
      `${Math.cos(angle) * distance}px`,
    );
    particle.style.setProperty(
      "--chan-drift-y",
      `${Math.sin(angle) * distance}px`,
    );
    particle.style.setProperty("--chan-angle", `${angle}rad`);
    burst.append(particle);
  }
  return burst;
}

export function useStrawberryEffects(enabled) {
  useEffect(() => {
    if (!enabled) return;

    const layer = document.createElement("div");
    layer.className = "a13n-chan-flower-layer";
    layer.setAttribute("aria-hidden", "true");
    const bursts = new Map();
    let pressed;
    document.body.append(layer);

    function release(event) {
      if (!pressed || (event && event.pointerId !== pressed.pointerId)) return;
      delete pressed.control.dataset.chanPressing;
      pressed = undefined;
    }

    function press(event) {
      if (!event.isPrimary || event.button !== 0) return;
      release();
      const control =
        event.target instanceof Element && event.target.closest(CONTROL);
      if (
        !control ||
        control.closest(DISABLED) ||
        control.matches(".a13n-chan-pet")
      )
        return;

      control.dataset.chanPressing = "";
      pressed = { control, pointerId: event.pointerId };
    }

    function releaseOnBlur(event) {
      if (event.target === window) release();
    }

    function remove(burst) {
      clearTimeout(bursts.get(burst));
      bursts.delete(burst);
      burst.remove();
    }

    function scatter(event) {
      if (
        !event.isTrusted ||
        event.button !== 0 ||
        event.detail === 0 ||
        (event.pointerType && event.pointerType !== "mouse") ||
        event.sourceCapabilities?.firesTouchEvents
      )
        return;

      if (bursts.size >= MAX_BURSTS) remove(bursts.keys().next().value);
      const burst = makeBurst(event.clientX, event.clientY);
      bursts.set(
        burst,
        setTimeout(() => remove(burst), BURST_LIFETIME_MS),
      );
      layer.append(burst);
    }

    const listeners = [
      ["pointerdown", press],
      ["pointerup", release],
      ["pointercancel", release],
      ["blur", releaseOnBlur],
      ["click", scatter],
    ];
    for (const [event, listener] of listeners) {
      window.addEventListener(event, listener, {
        capture: true,
        passive: true,
      });
    }
    return () => {
      for (const [event, listener] of listeners) {
        window.removeEventListener(event, listener, true);
      }
      release();
      for (const timeout of bursts.values()) clearTimeout(timeout);
      layer.remove();
    };
  }, [enabled]);
}
