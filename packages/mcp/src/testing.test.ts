import { describe, expect, it } from "bun:test"
import type { OpenAPI } from "@orpc/openapi"
import {
  expectAnnotationsStated,
  expectDescriptionsWithin,
  expectExposureComplete,
  expectToolNames,
} from "~/testing"

const document = {
  openapi: "3.1.0",
  info: { title: "Test", version: "1" },
  paths: {
    "/a": { get: { operationId: "getA", responses: {} } },
    "/b": { get: { operationId: "getB", responses: {} } },
  },
} as unknown as OpenAPI.Document

const hints = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

describe("expectExposureComplete", () => {
  it("passes a table that names every operation, a hidden one with its reason", () => {
    expect(() =>
      expectExposureComplete(document, { getA: "tool", getB: { hidden: "Why." } }),
    ).not.toThrow()
  })

  it("fails on an operation left out, an entry the document lacks, or a hidden one without a reason", () => {
    expect(() => expectExposureComplete(document, { getA: "tool" })).toThrow(
      /Add these operations to the exposure table/,
    )
    expect(() =>
      expectExposureComplete(document, { getA: "tool", getB: "tool", getC: "tool" }),
    ).toThrow(/name no operation/)
    expect(() => expectExposureComplete(document, { getA: "tool", getB: { hidden: "" } })).toThrow(
      /give no reason/,
    )
  })
})

describe("expectDescriptionsWithin", () => {
  it("fails on a description at the limit", () => {
    expect(() =>
      expectDescriptionsWithin([{ name: "a", description: "x".repeat(4095) }]),
    ).not.toThrow()
    expect(() => expectDescriptionsWithin([{ name: "a", description: "x".repeat(4096) }])).toThrow(
      "a's description is 4096 long",
    )
  })
})

describe("expectAnnotationsStated", () => {
  it("fails on a tool that leaves a hint out", () => {
    expect(() => expectAnnotationsStated([{ name: "a", annotations: hints }])).not.toThrow()
    const { openWorldHint: _, ...partial } = hints
    expect(() => expectAnnotationsStated([{ name: "a", annotations: partial }])).toThrow(
      "a states no openWorldHint",
    )
  })
})

describe("expectToolNames", () => {
  it("fails on a name the pattern does not match", () => {
    expect(() => expectToolNames([{ name: "getA" }], /^(get|list)/)).not.toThrow()
    expect(() => expectToolNames([{ name: "fetchA" }], /^(get|list)/)).toThrow()
  })
})
