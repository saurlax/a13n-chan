# a13n-chan

![Strawberry Letter cover with a13n-chan, an arched wordmark with the a13n asterisk, and a themed Harness WebUI chat](art/cover/cover.webp)

a13n-chan (a13n 娘) is a chibi companion and a runnable example of a frontend-only App Plugin for [a13n Harness UI](https://github.com/converge-ai-labs/agent-foundation). She walks along the bottom edge of the owner WebUI, settles to read or search while an Agent works, and falls asleep when the WebUI is quiet.

## Try it

Requires Python 3.13 or newer. The companion runs on Harness UI 0.54.x, and the Strawberry Letter theme requires a build with App Plugin theme support. From the checkout, try the companion on the published host:

```sh
uv tool run --python 3.13 --from 'a13n-harness-ui==0.54.0' --with . a13n-harness-ui webui
```

Open the local URL printed by Harness UI and sign in as the owner. The companion appears on the main WebUI. An idle host is enough to see her walk. An Agent and model account are only needed to try the Run-driven changes.

For a uv tool installation built from the Agent Foundation checkout, install the plugin into the tool's existing environment and restart the WebUI:

```sh
uv pip install --python "$(uv tool dir)/a13n-harness-ui/bin/python" --no-deps .
```

The source build reports version `0.0.0`. Installing with `--no-deps` keeps the Harness UI build already in that tool environment.

To disable the App, add this to your Harness UI configuration and restart:

```yaml
app_plugins:
  apps:
    a13n-chan:
      enabled: false
```

Click the companion to see an animated reaction. One mouse reaction playfully follows your live pointer for a moment. Drag her with the mouse or touch. She flails when lifted and settles back into her current activity after landing. After seven seconds without a click or key press she stands still. After 90 seconds she sleeps. A new input or an active Run wakes her. The rest of the overlay lets clicks pass through. Reduced-motion settings disable autonomous movement and replace sprite loops with their first frames.

## Strawberry Letter theme

On Harness WebUI builds with App Plugin theme support ([#2204](https://github.com/converge-ai-labs/agent-foundation/pull/2204)), choose **Strawberry Letter** under **Settings → Preferences → Appearance**. It adds blush paper, dotted margins, lavender curves, and candy-pink primary buttons. The companion is available with any theme. On Harness UI 0.54.x the companion is available on its own.

Buttons and menu items squash on press and spring back on release. Primary mouse clicks scatter petals and little stars across the workbench. Both effects follow the system's reduced-motion and forced-color preferences.

To make it the WebUI default, set the following in the Harness UI configuration:

```yaml
app_plugins:
  surfaces:
    theme: a13n-chan:strawberry-letter
```

## Activity mapping

The [Harness UI activity bridge](https://github.com/converge-ai-labs/agent-foundation/blob/d5a28b98b114d6548f12aa5b76e97b65201a09b3/frontend/apps/a13n-harness-ui/src/app-plugins/host-activity.ts) exposes the overall state (`idle`, `busy`, `waiting`), counts and IDs of running and waiting root Threads, and the focused Thread's phase. It can also return the current tool name, unread Inbox count, data freshness, and loading or error information.

| Signal | Companion |
| --- | --- |
| Focused Thread is `preparing` or `running_tool` | Searches in place with a magnifier |
| Focused Thread is `thinking` or host is `busy` with no more specific focused phase | Sits and turns pages |
| Focused Thread is `streaming` | Turns pages faster |
| Focused Thread is `waiting_input` or host is `waiting` without a more specific focused phase | Stands and displays an ellipsis |
| Focused Thread is `error` and the host is otherwise idle with fresh status | Stands and displays an alert |
| No activity, or activity data is unavailable | Walks, stands, then sleeps on the local inactivity timer |

Dragging, landing, and click reactions temporarily take priority over the host pose. Magnifier art is used for any tool call. HUI exposes the tool name for narrower mappings, while a tool call alone does not identify a search. A stale session can still have a cached snapshot. Loading without a signal uses the local idle cycle. The activity hook has no dedicated completion phase. For a one-shot celebration, `useHostEvents()` can observe a root operation's `notice.status` and `receipt_id`. The focused Thread in `useHostContext()` also exposes its latest completion and execution status, including cancellation. These signals can support separate completion, suspension, or cancellation reactions. Sleep is local to the companion.

## Read the example

- [App manifest](src/a13n_chan/__init__.py) declares the packaged frontend via the `a13n_harness_ui.app_plugins` entry point.
- [Overlay module](src/a13n_chan/static/index.js) registers a single component and reads host activity through `@a13n/harness-ui`.
- [Activity mapping](src/a13n_chan/static/activity.js) turns the host snapshot and focused phase into a pose.
- [Sprite stylesheet](src/a13n_chan/static/overlay.css) plays the transparent walking, activity, and reaction sheets.
- [Theme stylesheet](src/a13n_chan/static/strawberry-letter.css) applies the palette and decorative details while Strawberry Letter is active.
- [Cover composition](art/cover/composition.html) keeps the lettering, a13n mark, WebUI capture, paper background, and companion in separate layers. Open it locally in a browser to preview the layout.

The host supplies React, activity data, owner-only asset serving, and overlay placement. The wheel includes the ready-to-serve ESM, CSS, and PNGs. Build the wheel and source distribution with `uv build`. Use the same quickstart with a built wheel in place of `--with .` to try the installed artifact.

See the [Harness UI App Plugin contract](https://github.com/converge-ai-labs/agent-foundation/blob/release/a13n-harness-ui-v0.54.0/spec/a13n-harness-ui/15-app-plugins.md). The companion's hair clip is based on the [a13n brand mark](https://github.com/converge-ai-labs/agent-foundation/blob/main/frontend/packages/a13n-ui/src/brand/a13n-logo.svg).
