import { defineKnipConfig } from "./packages/config/configs/knip.ts"

export default defineKnipConfig({
  // A stylesheet's `@import` and `@plugin` count as a use of the package they name.
  compilers: {
    css: (text: string) =>
      [...text.matchAll(/@(?:import|plugin)\s+([^;]+)/g)]
        .map(([, source]) => `import ${source}`)
        .join("\n"),
  },
  workspaces: {
    "packages/ui": {
      // `figma-sync.js` is read as text by `scripts/figma-sync.ts` and run inside Figma, so
      // nothing imports it. The fixture is a standalone Next.js app that installs the packed
      // package, outside the workspaces.
      ignore: ["scripts/figma-sync.js", "fixtures/**"],
    },
  },
})
