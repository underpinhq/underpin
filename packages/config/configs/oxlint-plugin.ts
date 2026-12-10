/**
 * The `underpin` oxlint plugin: rules for conventions oxlint has no native rule for. The base
 * config loads it through `jsPlugins`. oxlint publishes no types for a JS plugin, so the few
 * shapes a rule reads are declared here.
 */

interface ModuleNode {
  type: string
  source?: { value: unknown } | null
}

interface RuleContext {
  report(descriptor: { node: ModuleNode; message: string }): void
}

const HUGEICONS_GLYPHS = "@hugeicons/core-free-icons"

/**
 * No import or re-export from the root of the Hugeicons glyph package. The root re-exports about
 * 12,000 glyph modules. A dev server cannot tree-shake it, so one root import makes every page
 * load download and parse all of them.
 */
const noHugeiconsRoot = {
  create(context: RuleContext) {
    function check(node: ModuleNode) {
      if (node.source?.value !== HUGEICONS_GLYPHS) return
      context.report({
        node,
        message: `Import each glyph from its own module, as \`${HUGEICONS_GLYPHS}/Add01Icon\`.`,
      })
    }

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    }
  },
}

export default {
  meta: { name: "underpin" },
  rules: {
    "no-hugeicons-root": noHugeiconsRoot,
  },
}
