import { createElement, defineApp, useHostActivity } from "@a13n/harness-ui";

function Companion() {
  const { state, activePhase } = useHostActivity();
  const waiting = state === "waiting" || activePhase === "waiting_input";
  const busy = state === "busy";
  const mood = waiting ? "waiting" : busy ? "busy" : "idle";

  return createElement(
    "div",
    { className: "a13n-chan-track", "data-mood": mood, "aria-hidden": true },
    createElement(
      "div",
      { className: "a13n-chan-pet" },
      createElement("div", { className: "a13n-chan-art" }),
    ),
  );
}

export default defineApp({
  overlays: [{ id: "companion", component: Companion }],
});
