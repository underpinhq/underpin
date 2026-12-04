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
} from "./chute-client.js"
export { createChuteTransport } from "./chute-transport.js"
export type { ChuteOptions, ChuteTransportOptions } from "./chute-transport.js"

// The client's calls plus the transport, both for one workspace.
export interface Chute extends ChuteClient {
  transport: EmailTransport
}

// One Chute workspace for the mailer and the settings page. The key needs the `send` scope for
// the transport and the `contacts` scope for the client.
export function createChute(options: ChuteTransportOptions): Chute {
  return { ...createChuteClient(options), transport: createChuteTransport(options) }
}
