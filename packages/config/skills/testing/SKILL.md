---
name: testing
description: Decide which tests to write, then write them well. Use when creating test files, adding tests to existing files, reviewing tests, or when asked to write, fix, or expand tests. Covers which tests are worth their maintenance, test organization (flat vs nested), .todo patterns for planned tests, and formatting conventions.
---

# Test Writing Guide

Detect the test library from project (bun:test, vitest, jest, etc.) and use its idioms. Never assume a specific framework.

## File Conventions

- Test files use `*.test.ts` naming
- Co-locate tests next to their source file (not in `__tests__/` directories)
- Example: `src/lib/utils/validators.ts` → `src/lib/utils/validators.test.ts`

## Structure: Flat vs Nested

**Flat:** for pure/simple functions (parsers, validators, formatters):

```typescript
import { describe, it, expect } from "bun:test"

describe("functionName", () => {
  it("should return X with valid input", () => {
    // ...
  })

  it("should return undefined for empty string", () => {
    // ...
  })
})
```

**Nested by outcome:** for functions with side effects (DB operations, API handlers). Add a group only when a test belongs in it:

```typescript
import { describe, it, expect } from "bun:test"

describe("functionName", () => {
  describe("success", () => {
    it("should create record with all fields", async () => {
      // ...
    })
  })

  describe("failure", () => {
    it("should throw NotFoundError when record missing", async () => {
      // ...
    })
  })
})
```

**When to use which:**
- Side effects, external deps, DB, API calls → nested
- Pure transformation, parser, validator → flat
- Flat file growing beyond ~15 tests → consider switching to nested

## Which tests to write

Every test is code someone maintains, and agents copy the tests they find nearby. Write these tests, and more only when the repo's agent docs or the task ask for more:

- **Bug fix:** one regression test that fails before the fix and passes after it.
- **New behaviour:** test what a caller sees: inputs, outputs, errors and side effects. Write one test for each input the code handles differently. Inputs that take the same path share one table-driven test (`it.each`).
- **Always tested:** auth and permission checks, money, storage formats the app keeps reading, and public package APIs.
- **Migrations:** no permanent test, because a migration runs once and its file never changes. Check one that rewrites or deletes rows against seeded data before merge, and show the result in the PR. A schema-only migration needs nothing beyond CI applying it.

Do not write:

- tests of private helpers that the public behaviour already covers
- tests that assert calls between internal parts
- tests for inputs no current caller can produce
- tests whose expected value comes from the code under test
- a second test of a contract another layer already tests

Before adding a test, read the module's existing tests. Extend one that covers the same path instead of adding a near copy. A change that only removes or moves code adds no tests: update or delete the tests of the code it removed.

## Principles

- **Test behavior, not implementation:** test through public API. If behavior doesn't change, tests shouldn't break. If private logic is complex, extract it into its own module and test that.
- **Mock at boundaries only:** mock external services (HTTP, email, payment), never your own DB or internal modules. Prefer stubs/spies over mocks (verify state, not calls).
- **Each test is self-contained:** never rely on test execution order. No shared mutable state. Reset mocks in `beforeEach`.
- **Hard-code expected values:** never compute them with string concat, loops, or conditionals in test code.
- **Use realistic data:** not "foo"/"bar". Include only data relevant to the specific test.
- **One behavior per test:** no piggyback assertions testing unrelated things.
- **Convert production bugs to regression tests:** every bug gets a test before fixing.

For detailed guidance on mocking, isolation, data patterns, and common anti-patterns, see [references/best-practices.md](references/best-practices.md).

## The .todo Pattern

Use `it.todo` for planned but unimplemented tests. Every `.todo` MUST include a comment inside the callback body explaining the scenario:

```typescript
import { it } from "bun:test"

it.todo("should preserve existing title when feed title is null", () => {
  // The feed has a null title, so the channel keeps its existing title.
})

it.todo("should timeout when headers delayed beyond maxTimeout", () => {
  // Server delays sending headers for 16+ seconds (> maxTimeout: 15s).
  // Expected: ETIMEDOUT error after ~15 seconds, retry triggered,
  // after 3 retries throw UnreachableUrlError.
})
```

Use `describe.todo` for entire groups of planned tests:

```typescript
import { describe, it } from "bun:test"

describe.todo("error handling", () => {
  it.todo("should throw on invalid URL", () => {
    // Pass malformed URL like "not-a-url" or "ht!tp://bad".
    // Expected: URL parse error before safety check runs.
  })
})
```

**Guidelines:**
- Never leave a `.todo` without a comment
- Comments go inside the callback, not above `it.todo`
- Use `.todo` only for a test the rules above call for that you are not writing now, never to list every case you can imagine

## Formatting Reference

Code examples should follow these conventions:
- Use double quotes for strings
- No semicolons
- Arrow functions for test callbacks
- `bun:test` as primary reference for `describe`, `it`, `expect`
