# a13n-chan

a13n-chan (a13n 娘) is a chibi companion and a runnable example of a frontend-only App Plugin for [a13n Harness UI](https://github.com/converge-ai-labs/agent-foundation). She patrols the bottom-right of the owner WebUI, walks faster while a Run is active, and stops when the host or focused Thread is waiting for input.

<img src="src/a13n_chan/static/a13n-idle.png" alt="a13n-chan with her indigo a13n hair clip and checkpoint pouch" width="220">

## Try it

Requires Python 3.13 or newer and Harness UI 0.54.x. From the checkout:

```sh
uv tool run --python 3.13 --from 'a13n-harness-ui==0.54.0' --with . a13n-harness-ui webui
```

Open the local URL printed by Harness UI and sign in as the owner. The companion appears on the main WebUI. An idle host is enough to see her walk. An Agent and model account are only needed to try the Run-driven changes.

For an existing installation, install this package into the same Python environment as Harness UI and restart the WebUI:

```sh
uv pip install 'a13n-chan @ git+https://github.com/saurlax/a13n-chan.git'
```

To disable the App, add this to your Harness UI configuration and restart:

```yaml
app_plugins:
  apps:
    a13n-chan:
      enabled: false
```

The overlay lets clicks pass through and shows the standing sprite when the browser requests reduced motion.

## Read the example

- [App manifest](src/a13n_chan/__init__.py) declares the packaged frontend via the `a13n_harness_ui.app_plugins` entry point.
- [Overlay module](src/a13n_chan/static/index.js) registers a single component and reads host activity through `@a13n/harness-ui`.
- [Sprite stylesheet](src/a13n_chan/static/overlay.css) plays the 2×2 transparent PNG and mirrors it on the return trip.

The host supplies React, activity data, owner-only asset serving, and overlay placement. The wheel includes the ready-to-serve ESM, CSS, and PNGs. Build the wheel and source distribution with `uv build`. Use the same quickstart with a built wheel in place of `--with .` to try the installed artifact.

See the [Harness UI App Plugin contract](https://github.com/converge-ai-labs/agent-foundation/blob/release/a13n-harness-ui-v0.54.0/spec/a13n-harness-ui/15-app-plugins.md). The companion's hair clip is based on the [a13n brand mark](https://github.com/converge-ai-labs/agent-foundation/blob/main/frontend/packages/a13n-ui/src/brand/a13n-logo.svg).
