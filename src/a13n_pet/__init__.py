"""Metadata for the a13n-pet Harness UI App."""

from importlib.metadata import version

from a13n_harness_ui.app_plugin_types import AppPluginDefinition, FrontendAssets

theme_options = {}
# Harness UI 0.54 predates theme contributions. Keep the companions usable there.
if "themes" in FrontendAssets.model_fields:
    from a13n_harness_ui.app_plugin_types import AppThemeDefinition

    theme_options["themes"] = (
        AppThemeDefinition(
            id="strawberry-letter",
            label={"en": "Strawberry Letter", "zh-CN": "草莓来信"},
            description={
                "en": "Blush paper, lavender ink, and candy-colored controls.",
                "zh-CN": "浅粉信纸、薰衣草墨色和糖果色按钮。",
            },
            appearance="light",
            stylesheet="strawberry-letter.css",
            preview=("#fff9fc", "#fbedf5", "#e8dafe", "#a6356d"),
        ),
    )

definition = AppPluginDefinition(
    app_id="a13n-pet",
    name="a13n-pet",
    version=version("a13n-pet"),
    frontend=FrontendAssets(
        package="a13n_pet",
        directory="static",
        entry="index.js",
        styles=("overlay.css", "manager.css"),
        **theme_options,
    ),
)
