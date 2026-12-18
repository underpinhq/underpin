import { type ChuteClient, createChuteClient } from "./chute-client.js"
import { type ChuteTransportOptions, createChuteTransport } from "./chute-transport.js"
import type { EmailTransport } from "./index.js"

export {
  ChuteAddressRejectedError,
  ChuteError,
  ChuteResubscribeError,
  createChuteClient,
} from "./chute-client.js"
export type {
  ChuteClient,
  ChuteContact,
  ChutePreferences,
  ChuteSubscribeInput,
  ChuteSubscribeResult,
  ChuteUpsertContactInput,
  ChuteUpsertContactResult,
} from "./chute-client.js"
export { createChuteTransport } from "./chute-transport.js"
export type { ChuteOptions, ChuteTransportOptions } from "./chute-transport.js"

export interface Chute extends ChuteClient {
  transport: EmailTransport
}

// Use one workspace key with both `send` and `contacts` scopes.
export function createChute(options: ChuteTransportOptions): Chute {
  return { ...createChuteClient(options), transport: createChuteTransport(options) }
}
