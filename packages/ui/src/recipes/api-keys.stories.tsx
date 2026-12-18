import Book02Icon from "@hugeicons/core-free-icons/Book02Icon"
import { useId, useRef, useState } from "react"
import { expect, screen, waitFor } from "storybook/test"
import { API_KEYS, type ApiKey, FIXED_DATE } from "../../.storybook/fixtures"
import { enterText, expectOpen } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { ConfirmDialog } from "../components/composites/confirm-dialog"
import { DataTable } from "../components/composites/data-table"
import { RelativeTime } from "../components/composites/relative-time"
import { TableCell, TableIdentityCell, TableMessage } from "../components/composites/table"
import { CopySecret } from "../components/patterns/copy-secret"
import { Button } from "../components/primitives/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTrigger,
  FormDialogBody,
  useDialogValue,
} from "../components/primitives/dialog"
import { Input } from "../components/primitives/input"
import { Label } from "../components/primitives/label"
import { SectionHeader } from "../components/primitives/section-header"
import { iconTileClasses } from "../lib/classes"
import { createDataTableColumnHelper } from "../lib/data-table-state"
import { icon } from "../lib/icon"
import { KeyIcon, PlusIcon } from "../lib/icons"
import { useBelowSm, useMediaQuery } from "../lib/media"
import { cn } from "../lib/variants"

const BookIcon = icon(Book02Icon, "BookIcon")
const helper = createDataTableColumnHelper<ApiKey>()
const phoneGlobals = { viewport: { value: "mobile1", isRotated: false } }

function createColumns(compact: boolean, onRevoke: (key: ApiKey) => void) {
  return helper.columns([
    helper.accessor("name", {
      header: "Name",
      cell: ({ row }) => (
        <TableIdentityCell
          className="gap-2 @max-2xl:gap-0"
          leading={
            <span
              className={cn(iconTileClasses, "size-7 rounded-md @max-2xl:hidden [&_svg]:size-4")}
            >
              <KeyIcon />
            </span>
          }
          title={row.original.name}
          detail={<code>{row.original.prefix}…</code>}
        />
      ),
    }),
    helper.accessor("created", {
      header: "Created",
      meta: { width: "9rem", priority: "medium" },
      cell: ({ getValue }) => (
        <TableCell className="text-ink-muted tabular-nums">
          <RelativeTime date={getValue()} reading="date" locale="en-US" timeZone="UTC" />
        </TableCell>
      ),
    }),
    helper.accessor("lastUsed", {
      header: "Last used",
      meta: { width: compact ? "5rem" : "clamp(6.5rem, 20cqw, 9rem)" },
      cell: ({ getValue }) => {
        const date = getValue()
        return (
          <TableCell className="text-ink-muted tabular-nums">
            {date ? (
              <RelativeTime
                date={date}
                locale="en-US"
                timeZone="UTC"
                agoStyle={compact ? "narrow" : "long"}
              />
            ) : (
              "Never"
            )}
          </TableCell>
        )
      },
    }),
    helper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      meta: { align: "end", width: "5.75rem", skeleton: false },
      cell: ({ row }) => (
        <TableCell>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Revoke ${row.original.name}`}
            onClick={() => onRevoke(row.original)}
          >
            Revoke
          </Button>
        </TableCell>
      ),
    }),
  ])
}

function focusCopyField(dialog: HTMLElement | null) {
  dialog?.querySelector<HTMLInputElement>("input[readonly]")?.focus()
}

function NewKeyForm({ onCreate }: { onCreate: (name: string) => void }) {
  const nameId = useId()
  const [name, setName] = useState("")

  return (
    <form
      className="contents"
      onSubmit={event => {
        event.preventDefault()
        onCreate(name.trim())
      }}
    >
      <FormDialogBody
        title="New key"
        submit={
          <Button type="submit" disabled={!name.trim()}>
            Create key
          </Button>
        }
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={nameId}>Name</Label>
          <Input
            id={nameId}
            value={name}
            onChange={event => setName(event.target.value)}
            required
          />
        </div>
      </FormDialogBody>
    </form>
  )
}

interface ApiKeysProps {
  initialState: "populated" | "empty" | "loading" | "error"
}

/** Try creating and revoking fictional keys. Changes last until the story reloads. */
function ApiKeys({ initialState }: ApiKeysProps) {
  const phone = useBelowSm()
  const compact = useMediaQuery("(max-width: 22rem)")
  const [keys, setKeys] = useState(initialState === "populated" ? API_KEYS : [])
  const [failed, setFailed] = useState(initialState === "error")
  const [secret, setSecret] = useState("")
  const [selected, setSelected] = useState<ApiKey | null>(null)
  const shown = useDialogValue(selected)
  const nextId = useRef(1)
  const loading = initialState === "loading"

  return (
    <div className="page-container py-5">
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <Dialog
          disablePointerDismissal={!!secret}
          onOpenChange={(_, details) => {
            if (secret && details.reason === "swipe") details.cancel()
          }}
          onOpenChangeComplete={open => {
            if (!open) setSecret("")
          }}
        >
          <SectionHeader
            title="API keys"
            description="Manage API keys for Acme."
            actions={
              <>
                <Dialog>
                  <DialogTrigger
                    aria-label={compact ? "API reference" : undefined}
                    render={<Button variant="secondary" prefix={<BookIcon />} />}
                  >
                    {!compact && (phone ? "Docs" : "API reference")}
                  </DialogTrigger>
                  <DialogContent>
                    <DialogBody>
                      <DialogHeader
                        title="API reference"
                        description="This example uses fictional keys. In your app, link to the documentation for your API here."
                      />
                    </DialogBody>
                  </DialogContent>
                </Dialog>
                <DialogTrigger
                  disabled={loading || failed}
                  render={<Button prefix={<PlusIcon />} />}
                >
                  New key…
                </DialogTrigger>
              </>
            }
          />
          <DataTable
            aria-label="API keys"
            size="identity"
            columns={createColumns(compact, setSelected)}
            data={keys}
            getRowId={key => key.prefix}
            loading={loading}
            message={
              failed ? (
                <TableMessage
                  kind="error"
                  title="Couldn’t load API keys"
                  onRetry={() => {
                    setFailed(false)
                    setKeys(API_KEYS)
                  }}
                />
              ) : (
                <TableMessage
                  kind="empty"
                  icon={<KeyIcon />}
                  title="No API keys yet"
                  description="Use a separate key for each integration."
                />
              )
            }
          />
          <DialogContent
            ref={secret ? focusCopyField : undefined}
            dismissible={!secret}
            hideClose={!!secret}
          >
            {secret ? (
              <CopySecret
                replacing
                title="Copy your API key"
                description="Copy the key now. You won’t see it again."
                label="API key"
                value={secret}
              />
            ) : (
              <NewKeyForm
                onCreate={name => {
                  const prefix = `demo_${String(nextId.current++).padStart(4, "0")}`
                  setKeys(current => [
                    { name, prefix, created: FIXED_DATE.toISOString(), lastUsed: null },
                    ...current,
                  ])
                  setSecret(`${prefix}_fictional_example_only`)
                }}
              />
            )}
          </DialogContent>
        </Dialog>
        <ConfirmDialog
          open={selected !== null}
          onOpenChange={open => !open && setSelected(null)}
          title={<span className="wrap-anywhere">Revoke {shown?.name}?</span>}
          description={
            <>
              Integrations using <code>{shown?.prefix}…</code> will stop working immediately.
            </>
          }
          action="Revoke key"
          onConfirm={() => {
            setKeys(current => current.filter(key => key !== selected))
            setSelected(null)
          }}
        />
      </div>
    </div>
  )
}

const meta = preview.meta({
  component: ApiKeys,
  args: { initialState: "populated" },
  render: args => <ApiKeys key={args.initialState} {...args} />,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, iframeHeight: "480px" } } },
})

export const Default = meta.story({})

export const Phone = Default.extend({ globals: phoneGlobals })

export const Loading = Default.extend({ args: { initialState: "loading" } })
export const ErrorState = Default.extend({ name: "Error", args: { initialState: "error" } })

export const Retry = ErrorState.extend({
  play: async ({ canvas, userEvent }) => {
    const newKey = canvas.getByRole("button", { name: "New key…" })
    await expect(newKey).toBeDisabled()
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
    await expect(newKey).toBeEnabled()
    await expect(canvas.getByRole("button", { name: "Revoke Production server" })).toBeEnabled()
  },
})

export const Empty = Default.extend({ args: { initialState: "empty" } })

// The docs page loads every story in a frame of its own, which runs its `play`, so the flows
// that open dialogs stay off it.
export const EmptyFlow = Empty.extend({
  tags: ["!autodocs"],
  play: async ({ canvas, userEvent }) => {
    const newKey = canvas.getByRole("button", { name: "New key…" })
    const table = canvas.getByRole("table", { name: "API keys" })
    const tableTop = table.getBoundingClientRect().top
    await expect(table).not.toContainElement(newKey)
    await userEvent.click(newKey)
    const dialog = await expectOpen("dialog", "New key")
    const name = "Reporting1".repeat(10)
    await enterText(userEvent, screen.getByRole("textbox", { name: "Name" }), name)
    await userEvent.click(screen.getByRole("button", { name: "Create key" }))
    const result = await expectOpen("dialog", "Copy your API key")
    await expect(result).toBe(dialog)
    const field = screen.getByRole("textbox", { name: "API key" })
    // On the docs page, another story frame can take focus after the field selects the key.
    if (document.hasFocus()) await expect(field).toHaveFocus()
    const exampleKey = "demo_0001_fictional_example_only"
    await expect(field).toHaveValue(exampleKey)
    await expect(field).toHaveSelection(exampleKey)
    await Promise.all(dialog.getAnimations().map(animation => animation.finished))
    const outside = document.elementFromPoint(1, 1)
    if (!outside) throw new Error("Missing dialog backdrop")
    await userEvent.click(outside)
    await expect(dialog).toHaveAttribute("data-open")
    if (dialog.hasAttribute("data-swipe-direction")) {
      // Start on the sheet’s top edge. Its scrolling content ignores pointer drags.
      const { top, bottom, width } = dialog.getBoundingClientRect()
      const clientX = width / 2
      await userEvent.pointer([
        { target: dialog, keys: "[MouseLeft>]", coords: { clientX, clientY: top + 5 } },
        { coords: { clientX, clientY: top + 40 } },
        { coords: { clientX, clientY: bottom } },
        { keys: "[/MouseLeft]" },
      ])
      await expect(dialog).toHaveAttribute("data-open")
    }
    await userEvent.click(screen.getByRole("button", { name: "Done" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await expect(canvas.getByText("Never")).toBeVisible()
    await expect(table.getBoundingClientRect().top).toBe(tableTop)
    await userEvent.click(newKey)
    await expectOpen("dialog", "New key")
    await expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("")
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await userEvent.click(canvas.getByRole("button", { name: `Revoke ${name}` }))
    const confirmation = await expectOpen("alertdialog", `Revoke ${name}?`)
    const heading = screen.getByRole("heading", { name: `Revoke ${name}?` })
    await expect(heading.scrollWidth).toBeLessThanOrEqual(confirmation.clientWidth)
    await expect(confirmation).toHaveTextContent("demo_0001…")
    await userEvent.click(screen.getByRole("button", { name: /Revoke key/ }))
    await waitFor(() => expect(canvas.getByText("No API keys yet")).toBeVisible())
    await expect(canvas.getByText("Use a separate key for each integration.")).toBeVisible()
    await expect(table.getBoundingClientRect().top).toBe(tableTop)
  },
})

export const EmptyFlowPhone = EmptyFlow.extend({ globals: phoneGlobals })
