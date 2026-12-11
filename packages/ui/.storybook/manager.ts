import { addons } from "storybook/manager-api"
import { registerThemePanel } from "./theme-panel/manager"

/** `data-table` to `DataTable`: the sidebar names each component as code imports it. */
function toPascalCase(name: string) {
  return name.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase())
}

addons.setConfig({
  sidebar: {
    renderLabel: item =>
      item.type === "story" || item.type === "docs" ? item.name : toPascalCase(item.name),
  },
})

registerThemePanel()
