export function activityPose({ state, activePhase, freshness }) {
  if (freshness === "unavailable") return undefined;

  switch (activePhase) {
    case "waiting_input": return "waiting";
    case "preparing":
    case "running_tool": return "searching";
    case "thinking": return "reading";
    case "streaming": return "writing";
  }

  if (state === "busy") return "reading";
  if (state === "waiting") return "waiting";
  if (activePhase === "error" && freshness === "fresh") return "error";
}
