import type { ComponentProps } from "react"
import { NORTHWIND } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { MailIcon } from "../../lib/icons"
import { Avatar } from "../primitives/avatar"
import { Button } from "../primitives/button"
import { Callout, CalloutText } from "../primitives/callout"
import { Input } from "../primitives/input"
import { Label } from "../primitives/label"
import { TextLink } from "../primitives/text-link"
import { AuthCard, AuthCardSkeleton, AuthPage } from "./auth-card"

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
  decorators: [
    (Story, { parameters }) =>
      parameters.layout === "fullscreen" ? (
        <Story />
      ) : (
        <div className="flex w-120 max-w-story justify-center">
          <Story />
        </div>
      ),
  ],
})

export const Default = meta.story({})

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

export const WithMark = meta.story({
  args: {
    mark: <Avatar name={NORTHWIND.name} shape="square" size="3xl" />,
    title: "Join Northwind",
    description: "Ada Lovelace invited you to the Northwind workspace.",
    children: <Button>Accept invite</Button>,
    footer: undefined,
  },
})

export const Loading = meta
  .type<{ args: Pick<ComponentProps<typeof AuthCardSkeleton>, "mark"> }>()
  .story({
    args: { mark: true },
    argTypes: { mark: { control: "boolean" } },
    parameters: { controls: { include: ["mark"] } },
    render: ({ mark }) => <AuthCardSkeleton mark={mark} />,
  })

export const LoadingWithoutMark = Loading.extend({ args: { mark: false } })

export const Page = meta
  .type<{ args: Pick<ComponentProps<typeof AuthPage>, "background"> }>()
  .story({
    parameters: { layout: "fullscreen" },
    render: ({ background, ...args }) => (
      <AuthPage
        logo={<span className="font-semibold text-lg">Underpin</span>}
        background={background}
        // Each example shares the docs page, so avoid duplicate main landmarks and IDs.
        render={<main />}
      >
        <AuthCard {...args} />
      </AuthPage>
    ),
  })

export const PageWithBackground = Page.extend({
  args: {
    background: (
      <div aria-hidden className="absolute inset-x-0 top-0 h-80 bg-linear-to-b from-brand-subtle" />
    ),
  },
})

/** Fields and submit buttons grow to 40px on phones. */
export const Phone = Page.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
