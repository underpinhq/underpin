import { type OAuthOptions, oauthProvider } from "@better-auth/oauth-provider"
import { errors, importJWK, jwtVerify } from "jose"
import { lru } from "tiny-lru"

interface ProviderOptions {
  resources: string[]
  loginPage: string
  postLogin: NonNullable<OAuthOptions<string[]>["postLogin"]>
}

/** Only pass trusted resource URLs. The picker must bind the consent to the approved grant. */
export function mcpOAuthProvider(options: ProviderOptions): ReturnType<typeof oauthProvider> {
  const { resources, loginPage, postLogin } = options
  const scopes = ["read", "offline_access"]
  return oauthProvider({
    resources,
    clientRegistrationDefaultResources: resources,
    refreshTokenExpiresIn: 90 * 86_400,
    // A client can retry a lost response with the same refresh token and request.
    refreshTokenReuseInterval: 30,
    loginPage,
    consentPage: postLogin.page,
    postLogin,
    scopes,
    grantTypes: ["authorization_code", "refresh_token"],
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    // Some native clients register a loopback redirect without an application type.
    clientRegistrationDefaultApplicationType: "infer",
    clientRegistrationDefaultScopes: scopes,
    clientRegistrationAllowedScopes: scopes,
    rateLimit: { register: { window: 3600, max: 20 } },
    customAccessTokenClaims: ({ referenceId }) => ({ grant_id: referenceId }),
  })
}

interface VerifierOptions {
  issuer: string
  resources: string[]
  findKey: (id: string) => Promise<{ publicKey: string; alg?: string | null } | null>
}

interface Claims {
  grantId: string
  clientId: string
  subject?: string
}

type Key = Awaited<ReturnType<typeof importJWK>>

function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0
}

/**
 * Create once per trusted issuer and key store. Match the claims against a live grant
 * before granting access. Require a subject if the grant belongs to a specific user.
 */
export function createTokenVerifier({
  issuer,
  resources,
  findKey,
}: VerifierOptions): (token: string) => Promise<Claims | null> {
  // Unknown key IDs must never evict a valid key.
  const keys = lru<Key>(100, 60_000)
  const misses = lru<boolean>(1_000, 60_000)
  const pending = new Map<string, Promise<Key | null>>()

  async function load(id: string) {
    const row = await findKey(id)
    if (!row || (row.alg ?? "EdDSA") !== "EdDSA") {
      misses.set(id, true)
      return null
    }
    const key = await importJWK(JSON.parse(row.publicKey), "EdDSA")
    keys.set(id, key)
    return key
  }

  async function signingKey({ kid }: { kid?: string }) {
    if (!isId(kid) || misses.get(kid)) throw new errors.JWKSNoMatchingKey()
    const cached = keys.get(kid)
    if (cached) return cached
    const lookup = pending.get(kid) ?? load(kid).finally(() => pending.delete(kid))
    pending.set(kid, lookup)
    const key = await lookup
    if (!key) throw new errors.JWKSNoMatchingKey()
    return key
  }

  return async token => {
    try {
      const { payload } = await jwtVerify(token, signingKey, {
        issuer,
        audience: resources,
        algorithms: ["EdDSA"],
        requiredClaims: ["exp"],
      })
      const { grant_id: grantId, azp: clientId, sub: subject, scope, cnf } = payload
      if (cnf !== undefined || typeof scope !== "string") return null
      if (!scope.split(" ").includes("read")) return null
      if (!isId(grantId) || !isId(clientId)) return null
      if (subject !== undefined && !isId(subject)) return null
      return { grantId, clientId, subject }
    } catch (error) {
      if (error instanceof errors.JOSEError) return null
      throw error
    }
  }
}
