/**
 * The naming rule oxlint has no native rule for, loaded through `jsPlugins` in the root
 * `oxlint.config.ts`. oxlint publishes no types for a JS plugin, so the few shapes the rule
 * reads are declared here.
 */

interface Node {
  type: string
  expression?: boolean
  imported?: { name?: string }
}

interface Identifier extends Node {
  name: string
}

interface Definition {
  type: string
  name: Identifier
  node: Node
}

interface Variable {
  name: string
  defs: Definition[]
}

interface RuleContext {
  sourceCode: { scopeManager: { scopes: { variables: Variable[] }[] } }
  report(descriptor: { node: Node; message: string }): void
}

// A type parameter (`T`), the `_` placeholder for an unused value, and an import that keeps the
// library's own name (`z` from Zod) are not names this package chose.
function isExempt(variable: Variable, definition: Definition) {
  if (variable.name === "_" || definition.type === "Type") return true
  if (definition.type === "ImportBinding") return definition.node.imported?.name === variable.name
  return (
    definition.type === "Parameter" &&
    definition.node.type === "ArrowFunctionExpression" &&
    definition.node.expression === true
  )
}

/** A one-letter name is allowed in one place only: a callback whose body is one expression. */
const oneLetterName = {
  create(context: RuleContext) {
    return {
      "Program:exit"() {
        for (const scope of context.sourceCode.scopeManager.scopes) {
          for (const variable of scope.variables) {
            if (variable.name.length !== 1) continue
            for (const definition of variable.defs) {
              if (isExempt(variable, definition)) continue
              context.report({
                node: definition.name,
                message: `\`${variable.name}\` is a one-letter name outside a single-expression callback; name it in full.`,
              })
            }
          }
        }
      },
    }
  },
}

export default {
  meta: { name: "underpin-ui" },
  rules: { "one-letter-name": oneLetterName },
}
