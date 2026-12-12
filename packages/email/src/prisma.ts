import type {
  EmailDeliveryCreate,
  EmailDeliveryRecord,
  EmailDeliveryStatus,
  EmailDeliveryStore,
  EmailDeliveryUpdate,
} from "./delivery.js"

// Prisma accepts an enum or a `String` for `status`.
export interface PrismaEmailDeliveryRow extends Omit<EmailDeliveryRecord, "status"> {
  status: string
}

// Pass a generated model delegate such as `db.emailDelivery`.
export interface PrismaEmailDeliveryDelegate {
  create(args: { data: EmailDeliveryCreate }): PromiseLike<PrismaEmailDeliveryRow>
  findUnique(args: { where: { dedupeKey: string } }): PromiseLike<PrismaEmailDeliveryRow | null>
  updateMany(args: {
    where: { id: string; status: EmailDeliveryStatus; attempts: number }
    data: EmailDeliveryUpdate
  }): PromiseLike<{ count: number }>
  deleteMany(args: {
    where: { createdAt: { lt: Date }; status: { in: EmailDeliveryStatus[] } }
  }): PromiseLike<{ count: number }>
}

const STATUSES = new Set<string>(["pending", "sending", "sent", "failed", "skipped"])

// Match by code because each app generates its own Prisma error class.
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

// Requires a unique `dedupeKey`. Updates check both `status` and `attempts` to prevent races.
export function createPrismaEmailDeliveryStore(
  delegate: PrismaEmailDeliveryDelegate,
): EmailDeliveryStore {
  return {
    async create(data) {
      try {
        return toRecord(await delegate.create({ data }))
      } catch (error) {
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

    async prune({ createdBefore, statuses }) {
      const { count } = await delegate.deleteMany({
        where: { createdAt: { lt: createdBefore }, status: { in: [...statuses] } },
      })

      return count
    },
  }
}
