import { type ComponentProps, useState } from "react"
import { action } from "storybook/actions"
import { expect, fn, screen, waitFor } from "storybook/test"
import { drawSiteIcon, SITES, type Site } from "../../.storybook/fixtures"
import { enterText } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import {
  type ComboboxCreateOption,
  findComboboxCreateOption,
  isComboboxCreateOption,
  splitComboboxCreateValue,
  withComboboxCreateLabel,
} from "../lib/combobox-create"
import { PlusIcon } from "../lib/icons"
import { Button } from "./button"
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxCreateItem,
  ComboboxEmpty,
  ComboboxFooter,
  ComboboxInput,
  ComboboxItem,
  ComboboxKeyHint,
  ComboboxList,
  ComboboxSearch,
  ComboboxTrigger,
  ComboboxValue,
} from "./combobox"
import { Favicon } from "./favicon"

interface Tag {
  id: string
  name: string
}

const TAGS: Tag[] = [
  { id: "marketing", name: "Marketing" },
  { id: "docs", name: "Docs" },
  { id: "shop", name: "Shop" },
  { id: "internal", name: "Internal" },
  { id: "staging", name: "Staging" },
]

function getSiteName(site: Site) {
  return site.name
}

function isSameSite(item: Site, value: Site) {
  return item.id === value.id
}

/** The site field: the input, then the list in a popup. `input` goes to the input. */
function renderField(
  args: ComponentProps<typeof Combobox<Site>>,
  input?: ComponentProps<typeof ComboboxInput>,
) {
  return (
    <Combobox {...args}>
      <ComboboxInput placeholder="Find a site" aria-label="Site" {...input} />
      <ComboboxContent>
        <ComboboxEmpty>No sites match.</ComboboxEmpty>
        <ComboboxList>{renderSite}</ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

function renderSite(site: Site) {
  return (
    <ComboboxItem
      key={site.id}
      value={site}
      prefix={<Favicon src={drawSiteIcon(site)} name={site.domain} />}
    >
      {site.name}
    </ComboboxItem>
  )
}

/**
 * The committed value is one of the items, and typing only narrows them. The list renders in a
 * portal: query it through `screen`.
 */
const meta = preview.meta({
  component: Combobox<Site>,
  subcomponents: {
    ComboboxInput,
    ComboboxTrigger,
    ComboboxSearch,
    ComboboxContent,
    ComboboxList,
    ComboboxItem,
    ComboboxEmpty,
    ComboboxChips,
    ComboboxChip,
    ComboboxChipsInput,
    ComboboxCreateItem,
    ComboboxFooter,
    ComboboxKeyHint,
  },
  args: {
    items: SITES,
    itemToStringLabel: getSiteName,
    isItemEqualToValue: isSameSite,
    onValueChange: fn(),
  },
  // A field fills its container, so each story gives it the width of a form column.
  decorators: [
    Story => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
  render: args => renderField(args),
})

/** An open list covers the docs page, so a story that opens one renders in its own frame. */
const OPEN_LIST_PARAMETERS = { docs: { story: { inline: false, iframeHeight: "320px" } } }

/** Waits for the list to finish its entry animation, which starts transparent. */
async function expectList() {
  const list = await screen.findByRole("listbox")
  await waitFor(() => expect(list).toBeVisible())
}

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Site" })
    await userEvent.type(input, "glo")
    await expectList()
    await userEvent.click(screen.getByRole("option", { name: "Globex" }))
    await expect(input).toHaveValue("Globex")
    await expect(args.onValueChange).toHaveBeenLastCalledWith(SITES[2], expect.anything())
  },
})

export const NoMatches = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Site" }), "zzz")
    await expect(await screen.findByText("No sites match.")).toBeInTheDocument()
  },
})

export const Disabled = meta.story({
  args: { disabled: true, defaultValue: SITES[1] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("combobox", { name: "Site" })).toBeDisabled()
  },
})

export const Invalid = meta.story({
  args: { defaultValue: SITES[7] },
  render: args => renderField(args, { "aria-invalid": true }),
})

/** Read-only and disabled fields keep the selected sites without a remove button. */
export const LockedChips = meta.story({
  render: args => (
    <div className="flex flex-col gap-2">
      {(["readOnly", "disabled"] as const).map(state => (
        <Combobox
          key={state}
          multiple
          items={args.items}
          defaultValue={SITES.slice(0, 4)}
          itemToStringLabel={getSiteName}
          isItemEqualToValue={isSameSite}
          disabled={state === "disabled"}
          readOnly={state === "readOnly"}
        >
          <ComboboxChips>
            <ComboboxValue>
              {(sites: Site[]) =>
                sites.map(site => <ComboboxChip key={site.id}>{site.name}</ComboboxChip>)
              }
            </ComboboxValue>
            <ComboboxChipsInput
              aria-label={state === "disabled" ? "Disabled sites" : "Read-only sites"}
            />
          </ComboboxChips>
        </Combobox>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("combobox", { name: "Disabled sites" })).toBeDisabled()
    await expect(canvas.getByRole("combobox", { name: "Read-only sites" })).toHaveAttribute(
      "readonly",
    )
    await expect(canvas.queryByRole("button", { name: /^Remove / })).toBeNull()
  },
})

/** The field at each size, alone and holding chips. */
export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-2">
      {(["sm", "md", "lg"] as const).map(size => (
        <div key={size}>{renderField(args, { size, "aria-label": `Site, ${size}` })}</div>
      ))}
      {(["sm", "md", "lg"] as const).map(size => (
        <Combobox
          key={size}
          multiple
          items={args.items}
          defaultValue={SITES.slice(0, 2)}
          itemToStringLabel={getSiteName}
          isItemEqualToValue={isSameSite}
        >
          <ComboboxChips size={size}>
            <ComboboxValue>
              {(sites: Site[]) =>
                sites.map(site => <ComboboxChip key={site.id}>{site.name}</ComboboxChip>)
              }
            </ComboboxValue>
            <ComboboxChipsInput aria-label={`Sites, ${size}`} />
          </ComboboxChips>
          <ComboboxContent>
            <ComboboxList>{renderSite}</ComboboxList>
          </ComboboxContent>
        </Combobox>
      ))}
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Sites, md" })
    await userEvent.click(field)
    await userEvent.keyboard("{Escape}{ArrowLeft}")
    await expect(document.activeElement).toHaveTextContent(/^Northwind$/)
    await userEvent.keyboard("{ArrowLeft}")
    await expect(document.activeElement).toHaveTextContent(/^Acme$/)
    await userEvent.keyboard("{ArrowRight}{ArrowRight}")
    await expect(field).toHaveFocus()
  },
})

/** A searchable select: the trigger shows the value and the search sits in the popup. */
export const WithTrigger = meta.story({
  args: { defaultValue: SITES[1], defaultOpen: true },
  parameters: OPEN_LIST_PARAMETERS,
  render: args => (
    <Combobox {...args}>
      <ComboboxTrigger aria-label="Site">
        <ComboboxValue />
      </ComboboxTrigger>
      <ComboboxContent aria-label="Sites">
        <ComboboxSearch aria-label="Search sites" placeholder="Search sites…" />
        <ComboboxEmpty>No sites match.</ComboboxEmpty>
        <ComboboxList>{renderSite}</ComboboxList>
      </ComboboxContent>
    </Combobox>
  ),
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("combobox", { name: "Site" })
    await expect(trigger).toHaveTextContent("Northwind")
    await expectList()
    const search = screen.getByRole("combobox", { name: "Search sites" })
    await userEvent.clear(search)
    await enterText(userEvent, search, "umb")
    await userEvent.click(screen.getByRole("option", { name: "Umbrella" }))
    await expect(trigger).toHaveTextContent("Umbrella")
    // The pick closes the popup. Its list loses its search field as it fades out, so the story
    // waits for it to leave before the accessibility check reads the page.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  },
})

/** Opened from a command: the list ticks each pick and stays open for the next. */
export const FromButton = meta.story({
  parameters: OPEN_LIST_PARAMETERS,
  render: args => (
    <Combobox
      defaultOpen
      multiple
      items={args.items}
      defaultValue={SITES.slice(0, 1)}
      itemToStringLabel={getSiteName}
      isItemEqualToValue={isSameSite}
      onValueChange={action("onValueChange")}
    >
      <ComboboxTrigger
        variant="button"
        render={<Button size="sm" variant="secondary" prefix={<PlusIcon />} />}
      >
        Add sites
      </ComboboxTrigger>
      <ComboboxContent align="start" aria-label="Sites" className="w-64">
        <ComboboxSearch aria-label="Search sites" placeholder="Search sites…" />
        <ComboboxEmpty>No sites match.</ComboboxEmpty>
        <ComboboxList>{renderSite}</ComboboxList>
      </ComboboxContent>
    </Combobox>
  ),
  play: async ({ userEvent }) => {
    await expectList()
    await userEvent.click(screen.getByRole("option", { name: "Hooli" }))
    await expect(screen.getByRole("option", { name: "Hooli" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
  },
})

function TagPicker({ onChange }: { onChange: (tags: Tag[]) => void }) {
  const [picked, setPicked] = useState<Tag[]>(TAGS.slice(0, 1))
  const [query, setQuery] = useState("")
  const create = findComboboxCreateOption(
    query,
    TAGS.map(tag => tag.name),
  )
  const items: (Tag | ComboboxCreateOption)[] = create ? [...TAGS, create] : TAGS

  return (
    <Combobox
      multiple
      autoHighlight
      items={items}
      value={picked}
      inputValue={query}
      itemToStringLabel={withComboboxCreateLabel((tag: Tag) => tag.name)}
      isItemEqualToValue={(item, value) =>
        !isComboboxCreateOption(item) && !isComboboxCreateOption(value) && item.id === value.id
      }
      onInputValueChange={setQuery}
      onValueChange={next => {
        const { items: tags, create: names } = splitComboboxCreateValue<Tag>(next)
        const created = names.map(name => ({ id: name.toLowerCase(), name }))
        setPicked([...tags, ...created])
        onChange([...tags, ...created])
      }}
    >
      <ComboboxChips>
        {picked.map(tag => (
          <ComboboxChip key={tag.id}>{tag.name}</ComboboxChip>
        ))}
        <ComboboxChipsInput aria-label="Tags" placeholder="Add tags" />
      </ComboboxChips>
      <ComboboxContent>
        <ComboboxEmpty>No tags match.</ComboboxEmpty>
        <ComboboxList>
          {(item: Tag | ComboboxCreateOption) =>
            isComboboxCreateOption(item) ? (
              <ComboboxCreateItem key="create" value={item}>
                {`Create tag “${item.create}”`}
              </ComboboxCreateItem>
            ) : (
              <ComboboxItem key={item.id} value={item}>
                {item.name}
              </ComboboxItem>
            )
          }
        </ComboboxList>
        <ComboboxFooter>
          <ComboboxKeyHint keys={["↑", "↓"]}>Move</ComboboxKeyHint>
          <ComboboxKeyHint keys="↵">Add</ComboboxKeyHint>
          <ComboboxKeyHint keys="Esc">Close</ComboboxKeyHint>
        </ComboboxFooter>
      </ComboboxContent>
    </Combobox>
  )
}

/** Several values as chips, with a row that creates a term nothing matches. */
export const Multiple = meta.story({
  render: () => <TagPicker onChange={action("onValueChange")} />,
  play: async ({ canvas, userEvent }) => {
    // Each chip's remove button is named after it.
    function readChips() {
      return canvas
        .queryAllByRole("button", { name: /^Remove / })
        .map(button => button.getAttribute("aria-label")?.replace("Remove ", ""))
    }

    const input = canvas.getByRole("combobox", { name: "Tags" })
    await userEvent.type(input, "Doc")
    await expectList()
    await userEvent.keyboard("{Enter}")
    await expect(readChips()).toEqual(["Marketing", "Docs"])
    await userEvent.type(input, "Blog")
    await userEvent.click(await screen.findByRole("option", { name: "Create tag “Blog”" }))
    await expect(readChips()).toEqual(["Marketing", "Docs", "Blog"])
    // Creating a tag closes the list, which leaves only once it has faded out.
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull())
  },
})
