import preview from "../../.storybook/preview"
import { MailIcon } from "../lib/icons"
import { AuthCard, AuthCardSkeleton, AuthPage } from "./auth-card"
import { Avatar } from "./avatar"
import { Button } from "./button"
import { Callout, CalloutText } from "./callout"
import { Input } from "./input"
import { Label } from "./label"
import { TextLink } from "./text-link"

function SignInFields() {
  return (
    <form className="flex flex-col gap-4" onSubmit={event => event.preventDefault()}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="auth-email">Email</Label>
        <Input id="auth-email" type="email" placeholder="you@acme.com" />
      </div>
      <Button type="submit">Continue with email</Button>
    </form>
  )
}

const meta = preview.meta({
  component: AuthCard,
  subcomponents: { AuthCardSkeleton, AuthPage },
  args: {
    title: "Sign in to Underpin",
    description: "Welcome back. Pick how you want to sign in.",
    children: <SignInFields />,
    footer: (
      <>
        No account yet? <TextLink href="#sign-up">Sign up</TextLink>
      </>
    ),
  },
  // The card fills the column a page gives it, so a story of the card alone gives it one. The
  // full page brings its own.
  decorators: [
    (Story, { parameters }) =>
      parameters.layout === "fullscreen" ? (
        <Story />
      ) : (
        <div className="flex w-120 justify-center">
          <Story />
        </div>
      ),
  ],
})

export const Default = meta.story({})

/** The provider buttons above the form. */
export const WithProviders = meta.story({
  args: {
    providers: (
      <div className="flex flex-col gap-2">
        <Button variant="secondary">Continue with GitHub</Button>
        <Button variant="secondary">Continue with Google</Button>
      </div>
    ),
  },
})

/** The last submit failed. */
export const ErrorState = meta.story({
  name: "Error",
  args: {
    error: (
      <Callout tone="danger" live="assertive">
        <CalloutText>That link has expired. Ask for a new one.</CalloutText>
      </Callout>
    ),
  },
})

/** A step reached from a link, with a glyph over the title. */
export const WithIcon = meta.story({
  args: {
    icon: <MailIcon />,
    title: "Check your email",
    description: "We sent a sign-in link to you@acme.com.",
    children: undefined,
    footer: (
      <>
        Wrong address? <TextLink href="#sign-in">Go back</TextLink>
      </>
    ),
  },
})

/** The workspace an invite opens, in the icon’s place. */
export const WithMark = meta.story({
  args: {
    mark: <Avatar name="Northwind" shape="square" size="3xl" />,
    title: "Join Northwind",
    description: "Ada Lovelace invited you to the Northwind workspace.",
    children: <Button>Accept invite</Button>,
    footer: undefined,
  },
})

/** The card while it loads. */
export const Loading = meta.story({ render: () => <AuthCardSkeleton /> })

/** The whole signed-out page, with the logo in a band across the top. */
export const Page = meta.story({
  parameters: { layout: "fullscreen" },
  render: args => (
    <AuthPage logo={<span className="font-semibold text-lg">Underpin</span>} render={<div />}>
      <AuthCard {...args} />
    </AuthPage>
  ),
})

/** A phone gets 40px buttons and fields, a finger’s width. */
export const Phone = Page.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
