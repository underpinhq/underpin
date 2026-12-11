import { readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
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

const PACKAGE_DIR = dirname(dirname(fileURLToPath(import.meta.url)))

/** A value import or re-export of a bare specifier. `import type` is erased and loads nothing. */
const IMPORT_PATTERN = /^(?:import|export)(?!\s+type\b)[^;]*?\bfrom\s+"([^".][^"]*)"/gm

/** The package a specifier belongs to: `@base-ui/react/switch` belongs to `@base-ui/react`. */
function getPackageName(specifier: string) {
  return specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/")
}

/**
 * Every runtime dependency the components import, read from their source, for Vite to
 * pre-bundle before the first story runs. Without it Vite finds a dependency only when a story
 * first imports it, re-optimises mid-run and reloads the page, which fails the story tests on a
 * cold cache. Reading the imports keeps the list in step with the components.
 */
function getRuntimeImports() {
  const { dependencies = {}, peerDependencies = {} } = JSON.parse(
    readFileSync(join(PACKAGE_DIR, "package.json"), "utf8"),
  ) as Record<"dependencies" | "peerDependencies", Record<string, string> | undefined>
  const packages = new Set([...Object.keys(dependencies), ...Object.keys(peerDependencies)])
  const specifiers = new Set<string>()

  for (const file of readdirSync(join(PACKAGE_DIR, "src"), { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(file) || /\.(test|stories)\.tsx?$/.test(file)) continue
    const source = readFileSync(join(PACKAGE_DIR, "src", file), "utf8")
    for (const [, specifier = ""] of source.matchAll(IMPORT_PATTERN)) {
      if (packages.has(getPackageName(specifier))) specifiers.add(specifier)
    }
  }

  return [...specifiers].sort()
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
    optimizeDeps: {
      ...config.optimizeDeps,
      include: [...(config.optimizeDeps?.include ?? []), ...getRuntimeImports()],
    },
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
