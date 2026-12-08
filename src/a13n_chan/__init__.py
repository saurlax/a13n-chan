"""Metadata for the a13n-chan Harness UI App."""

from importlib.metadata import version

from a13n_harness_ui.app_plugin_types import AppPluginDefinition, FrontendAssets

definition = AppPluginDefinition(
    app_id="a13n-chan",
    name="a13n-chan",
    version=version("a13n-chan"),
    frontend=FrontendAssets(
        package="a13n_chan",
        directory="static",
        styles=("overlay.css",),
    ),
)
