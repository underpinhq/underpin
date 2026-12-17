import { describe, expect, it, mock, spyOn } from "bun:test"
import { exportJWK, generateKeyPair, SignJWT } from "jose"
import { createTokenVerifier, mcpOAuthProvider } from "~/better-auth"

const issuer = "https://app.example.test/api/auth"
const resources = ["https://api.example.test/v1", "https://mcp.example.test/mcp"]
const claims = { grant_id: "grant", azp: "client", sub: "member", scope: "read offline_access" }

async function fixture() {
  const { privateKey, publicKey } = await generateKeyPair("EdDSA")
  const row = { publicKey: JSON.stringify(await exportJWK(publicKey)), alg: null }
  const findKey = mock(async (id: string) => (id === "current" ? row : null))
  const verify = createTokenVerifier({ issuer, resources, findKey })

  function sign(overrides: Record<string, unknown> = {}, kid = "current") {
    return new SignJWT({
      ...claims,
      iss: issuer,
      aud: resources[1],
      exp: Math.floor(Date.now() / 1000) + 3600,
      ...overrides,
    })
      .setProtectedHeader({ alg: "EdDSA", kid })
      .sign(privateKey)
  }

  return { verify, sign, findKey, row }
}

describe("mcpOAuthProvider", () => {
  it("limits registration to approved resources and rotates refresh tokens with a retry window", () => {
    const { options } = mcpOAuthProvider({
      resources,
      loginPage: "/login",
      postLogin: {
        page: "/connect",
        shouldRedirect: () => true,
        consentReferenceId: () => "grant",
      },
    })
    expect(options).toMatchObject({
      loginPage: "/login",
      consentPage: "/connect",
      grantTypes: ["authorization_code", "refresh_token"],
      clientRegistrationDefaultResources: resources,
      clientRegistrationAllowedScopes: ["read", "offline_access"],
      clientRegistrationDefaultApplicationType: "infer",
      rateLimit: { register: { window: 3600, max: 20 } },
      refreshTokenExpiresIn: 7776000,
      refreshTokenReuseInterval: 30,
    })
  })
})

describe("createTokenVerifier", () => {
  it("checks each signature and returns only the grant identity for either audience", async () => {
    const { sign, verify, findKey } = await fixture()
    const first = await sign()
    const second = await sign({ aud: resources[0], sub: undefined, grant_id: "legacy" })
    expect(await Promise.all([verify(first), verify(second)])).toEqual([
      { grantId: "grant", clientId: "client", subject: "member" },
      { grantId: "legacy", clientId: "client", subject: undefined },
    ])
    const other = await fixture()
    expect(await verify(await other.sign())).toBeNull()
    expect(findKey).toHaveBeenCalledTimes(1)
    expect(await other.verify(first)).toBeNull()
  })

  it("refuses malformed, expired, sender-bound and out-of-scope tokens", async () => {
    const { sign, verify } = await fixture()
    expect(await verify("invalid")).toBeNull()
    for (const invalid of [
      { exp: 1 },
      { exp: undefined },
      { iss: "https://other.example.test" },
      { aud: "https://other.example.test/mcp" },
      { cnf: { jkt: "proof" } },
      { scope: "read_all" },
      { scope: ["read"] },
      { sub: 1 },
      { azp: "" },
      { grant_id: null },
      { grant_id: undefined },
    ]) {
      expect(await verify(await sign(invalid))).toBeNull()
    }
  })

  it("rejects unknown keys and unsupported key algorithms", async () => {
    const { sign, row } = await fixture()
    const findKey = mock(async (id: string) => (id === "old" ? { ...row, alg: "RS256" } : null))
    const verify = createTokenVerifier({ issuer, resources, findKey })
    for (const id of ["", "old", "missing", "missing"]) {
      expect(await verify(await sign({}, id))).toBeNull()
    }
    expect(findKey).toHaveBeenCalledTimes(2)
  })

  it("expires key lookups and misses after one minute", async () => {
    const { sign, row } = await fixture()
    let current = "current"
    const verify = createTokenVerifier({
      issuer,
      resources,
      findKey: async id => (id === current ? row : null),
    })
    const before = await sign()
    const after = await sign({}, "next")
    expect(await verify(before)).toBeTruthy()
    expect(await verify(after)).toBeNull()
    current = "next"
    const now = Date.now()
    using _clock = spyOn(Date, "now").mockReturnValue(now + 60001)
    expect(await verify(before)).toBeNull()
    expect(await verify(after)).toBeTruthy()
  })

  it("propagates a storage failure and retries the lookup on the next call", async () => {
    const { sign, findKey, verify } = await fixture()
    findKey.mockRejectedValueOnce(new Error("storage unavailable"))
    const token = await sign()
    await expect(verify(token)).rejects.toThrow("storage unavailable")
    expect(await verify(token)).toBeTruthy()
  })
})
