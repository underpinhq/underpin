import { expect, waitFor } from "storybook/test"
import { drawImage } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { Avatar, AvatarGroup } from "./avatar"

const SIZES = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl"] as const

const PHOTO = drawImage("", "steelblue")
const LOGO = drawImage("N", "seagreen")
/** A `data:` URL the browser cannot decode, so the image fails as a dead link would. */
const BROKEN = "data:image/png;base64,AAAA"

const PEOPLE = ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Katherine Johnson", "Linus Pauling"]

const meta = preview.meta({
  component: Avatar,
  subcomponents: { AvatarGroup },
  args: { name: "Ada Lovelace", size: "xl" },
})

/** No image: the initials from `name`. */
export const Default = meta.story()

export const WithImage = meta.story({
  args: { src: PHOTO, label: "Ada Lovelace" },
  play: async ({ canvas }) => {
    const avatar = canvas.getByRole("img", { name: "Ada Lovelace" })
    await waitFor(() => expect(avatar.querySelector("img")).toBeInTheDocument())
  },
})

/** The initials replace an image that fails to load. */
export const BrokenImage = meta.story({
  args: { src: BROKEN },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("AL")).toBeInTheDocument()
  },
})

/** One initial below 24px, where two would touch the edge. */
export const Sizes = meta.story({
  render: args => (
    <div className="flex items-center gap-3">
      {SIZES.map(size => (
        <Avatar key={size} {...args} size={size} />
      ))}
    </div>
  ),
})

/** A site, workspace or brand is a rounded square, with a hairline edge. */
export const Square = meta.story({
  args: { name: "Northwind", shape: "square", src: LOGO },
  render: args => (
    <div className="flex items-center gap-3">
      {SIZES.map(size => (
        <Avatar key={size} {...args} size={size} />
      ))}
    </div>
  ),
})

/** Padding around a logo drawn on transparency, from `lg` up. */
export const Inset = meta.story({
  args: { name: "Northwind", shape: "square", src: LOGO, inset: true, size: "3xl" },
})

export const CustomFallback = meta.story({ args: { fallback: "?" } })

export const Group = meta.story({
  render: args => (
    <AvatarGroup size={args.size} label="5 people on this site">
      {PEOPLE.map((name, index) => (
        <Avatar key={name} name={name} src={index === 0 ? PHOTO : undefined} />
      ))}
    </AvatarGroup>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "5 people on this site" })).toHaveTextContent("+1")
  },
})

/** Only the first few of a longer list, with `total` naming how many there are in all. */
export const GroupWithTotal = meta.story({
  render: args => (
    <AvatarGroup size={args.size} max={3} total={16} label="Used by 16 people">
      {PEOPLE.slice(0, 3).map(name => (
        <Avatar key={name} name={name} />
      ))}
    </AvatarGroup>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("+13")).toBeInTheDocument()
  },
})
