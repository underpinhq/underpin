import { dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { defineMain } from "@storybook/react-vite/node"
import tailwindcss from "@tailwindcss/vite"

/**
 * Storybook loads a framework and its addons by path. In a Bun workspace a package can sit in
 * this package's `node_modules` or the root's, so each one resolves from here.
 */
function getAbsolutePath(value: string) {
  return dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)))
}

export default defineMain({
  stories: ["../src/**/*.stories.tsx"],
  addons: [
    getAbsolutePath("@storybook/addon-docs"),
    getAbsolutePath("@storybook/addon-themes"),
    getAbsolutePath("@storybook/addon-vitest"),
  ],
  framework: getAbsolutePath("@storybook/react-vite"),
  core: { disableTelemetry: true },
  viteFinal: config => ({
    ...config,
    // Tailwind runs as a product's Vite build runs it, so `preview.css` compiles the package's
    // stylesheet the same way a product's entry does.
    plugins: [...(config.plugins ?? []), tailwindcss()],
    build: {
      ...config.build,
      rolldownOptions: {
        ...config.build?.rolldownOptions,
        onwarn(warning, warn) {
          // Base UI and the components open with "use client", which a bundle of the preview
          // drops, as it should: the preview renders on the client only. The package's own
          // build keeps the directive, and `check-exports` guards it.
          if (warning.code === "MODULE_LEVEL_DIRECTIVE" && warning.message.includes("use client")) {
            return
          }
          const onwarn = config.build?.rolldownOptions?.onwarn
          if (onwarn) onwarn(warning, warn)
          else warn(warning)
        },
      },
    },
  }),
})
