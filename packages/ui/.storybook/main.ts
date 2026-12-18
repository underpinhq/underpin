import { readdirSync, readFileSync } from "node:fs"
import { basename, dirname, join } from "node:path"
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
 * Files the preview never loads, matched on the base name at any depth: Bun's tests and their
 * DOM, Storybook's Node config, and every manager entry, whose `storybook/manager-api` imports
 * belong to the manager's bundle.
 */
const NOT_IN_PREVIEW = /^(.+\.test\.tsx?|test-dom\.ts|main\.tsx?|manager\.tsx?)$/

/** The source files whose imports a story loads: the components, the stories and the preview. */
function* readSources() {
  for (const folder of ["src", ".storybook"]) {
    for (const file of readdirSync(join(PACKAGE_DIR, folder), {
      recursive: true,
      encoding: "utf8",
    })) {
      if (!/\.tsx?$/.test(file) || NOT_IN_PREVIEW.test(basename(file))) continue
      yield readFileSync(join(PACKAGE_DIR, folder, file), "utf8")
    }
  }
}

/**
 * Every dependency the components, the stories and the preview import, read from their source,
 * for Vite to pre-bundle before the first story runs. Without it Vite finds a dependency only
 * when a story first imports it, re-optimises mid-run and reloads the page, which fails the
 * story tests on a cold cache. Reading the imports keeps the list in step with the source.
 */
function getBrowserImports() {
  const manifest = JSON.parse(readFileSync(join(PACKAGE_DIR, "package.json"), "utf8")) as Record<
    "dependencies" | "peerDependencies" | "devDependencies",
    Record<string, string> | undefined
  >
  const packages = new Set(
    [manifest.dependencies, manifest.peerDependencies, manifest.devDependencies].flatMap(list =>
      Object.keys(list ?? {}),
    ),
  )
  const specifiers = new Set<string>()

  for (const source of readSources()) {
    for (const [, specifier = ""] of source.matchAll(IMPORT_PATTERN)) {
      if (packages.has(getPackageName(specifier))) specifiers.add(specifier)
    }
  }

  return [...specifiers].sort()
}

export default defineMain({
  stories: ["../src/**/*.stories.tsx", "./foundations/*.stories.tsx"],
  // The foundations pages, generated from the tokens, sit above the components, and the tiers
  // follow the order they build on each other. Titles come from the lowercase folder names.
  storySorts: [
    { order: ["Foundations", "components", ["primitives", "composites", "patterns"], "recipes"] },
  ],
  addons: [
    getAbsolutePath("@storybook/addon-a11y"),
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
      include: [...(config.optimizeDeps?.include ?? []), ...getBrowserImports()],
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
