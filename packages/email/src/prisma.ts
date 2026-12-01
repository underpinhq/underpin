import type {
  EmailDeliveryCreate,
  EmailDeliveryFeedbackStore,
  EmailDeliveryRecord,
  EmailDeliveryStatus,
  EmailDeliveryUpdate,
} from "./delivery.js"

// A row as Prisma returns it. The `status` column may be an enum or a `String`.
export interface PrismaEmailDeliveryRow extends Omit<EmailDeliveryRecord, "status"> {
  status: string
}

// The methods the store calls on the model, such as `db.emailDelivery`. A generated Prisma
// delegate fits as is, so the package never imports `@prisma/client`.
export interface PrismaEmailDeliveryDelegate {
  create(args: { data: EmailDeliveryCreate }): PromiseLike<PrismaEmailDeliveryRow>
  findUnique(args: { where: { dedupeKey: string } }): PromiseLike<PrismaEmailDeliveryRow | null>
  findFirst(args: {
    where: { providerMessageId: string }
  }): PromiseLike<PrismaEmailDeliveryRow | null>
  count(args: {
    where: { recipient: string; bounceType: string; bouncedAt: { gte: Date } }
  }): PromiseLike<number>
  updateMany(args: {
    where: { id: string; status: EmailDeliveryStatus; attempts: number }
    data: EmailDeliveryUpdate
  }): PromiseLike<{ count: number }>
  deleteMany(args: {
    where: { createdAt: { lt: Date }; status: { in: EmailDeliveryStatus[] } }
  }): PromiseLike<{ count: number }>
}

const STATUSES = new Set<string>(["pending", "sending", "sent", "failed", "skipped"])

// Prisma's error code for a unique constraint violation. Checked by shape, because each app has
// its own generated client class.
const UNIQUE_VIOLATION = "P2002"

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === UNIQUE_VIOLATION
}

function toRecord(row: PrismaEmailDeliveryRow): EmailDeliveryRecord {
  if (!STATUSES.has(row.status)) {
    throw new TypeError(`The email delivery row has an unknown status "${row.status}".`)
  }

  return { ...row, status: row.status as EmailDeliveryStatus }
}

// The delivery table over a Prisma model. Every write is a compare-and-set: `create` relies on
// the unique `dedupeKey`, and `update` matches the expected `status` and `attempts`, so of two
// workers racing for one row only one wins.
export function createPrismaEmailDeliveryStore(
  delegate: PrismaEmailDeliveryDelegate,
): EmailDeliveryFeedbackStore {
  return {
    async create(data) {
      try {
        return toRecord(await delegate.create({ data }))
      } catch (error) {
        // Another call created the row for this key first.
        if (isUniqueViolation(error)) {
          return
        }

        throw error
      }
    },

    async find(dedupeKey) {
      const row = await delegate.findUnique({ where: { dedupeKey } })

      return row ? toRecord(row) : undefined
    },

    async update(id, expected, data) {
      const { count } = await delegate.updateMany({ where: { id, ...expected }, data })

      return count === 1
    },

    async findByProviderMessageId(providerMessageId) {
      const row = await delegate.findFirst({ where: { providerMessageId } })

      return row ? toRecord(row) : undefined
    },

    async countBounces({ recipient, bounceType, since }) {
      return await delegate.count({ where: { recipient, bounceType, bouncedAt: { gte: since } } })
    },

    async prune({ createdBefore, statuses }) {
      const { count } = await delegate.deleteMany({
        where: { createdAt: { lt: createdBefore }, status: { in: [...statuses] } },
      })

      return count
    },
  }
}
