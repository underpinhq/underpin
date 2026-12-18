import { expect, waitFor } from "storybook/test"
import { withStoryWidth } from "../../../.storybook/decorators"
import preview from "../../../.storybook/preview"
import { useAppForm } from "../composites/app-form"
import { Button } from "../primitives/button"
import { Callout, CalloutText } from "../primitives/callout"
import { TextLink } from "../primitives/text-link"
import { AuthForm, type AuthFormProps } from "./auth-form"

interface SignInProps extends Partial<Omit<AuthFormProps, "form" | "children">> {
  pending?: boolean
  serverError?: string
}

function SignIn({ pending, serverError, ...card }: SignInProps) {
  const form = useAppForm({
    defaultValues: { email: "" },
    validators: {
      onDynamic: ({ value }) =>
        value.email.includes("@") ? undefined : { fields: { email: "Enter an email address." } },
    },
    onSubmit: ({ formApi }) => {
      if (pending) return new Promise<void>(() => {})
      if (serverError) formApi.setErrorMap({ onSubmit: { form: serverError, fields: {} } })
    },
  })

  return (
    <AuthForm title="Sign in to Underpin" submitLabel="Continue with email" {...card} form={form}>
      <form.AppField name="email">
        {field => (
          <field.TextField label="Email" type="email" placeholder="you@acme.com" isRequired />
        )}
      </form.AppField>
    </AuthForm>
  )
}

const meta = preview.meta({
  component: AuthForm,
  decorators: [withStoryWidth("w-96")],
  parameters: { controls: { disable: true } },
})

export const Default = meta.story({ render: () => <SignIn /> })

export const WithProviders = meta.story({
  render: () => (
    <SignIn
      providers={<Button variant="secondary">Continue with GitHub</Button>}
      footer={
        <>
          No account yet? <TextLink href="#sign-up">Sign up</TextLink>
        </>
      }
    />
  ),
})

export const WithSecondaryAction = meta.story({
  render: () => (
    <SignIn
      title="Join Northwind"
      secondaryAction={
        <Button size="lg" variant="secondary">
          Decline
        </Button>
      }
      submitLabel="Accept invite"
    />
  ),
})

export const Controlled = meta.story({
  render: function Render() {
    const form = useAppForm({ defaultValues: { email: "ada@acme.com" } })

    return (
      <AuthForm
        form={form}
        title="Confirm your email"
        submitLabel="Send link"
        secondaryAction={
          <Button size="lg" variant="secondary" onClick={() => form.reset()}>
            Reset
          </Button>
        }
      >
        <form.AppField name="email">
          {field => <field.TextField label="Email" type="email" />}
        </form.AppField>
      </AuthForm>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const email = canvas.getByLabelText("Email")
    await userEvent.clear(email)
    await userEvent.type(email, "grace@acme.com")
    await expect(email).toHaveValue("grace@acme.com")
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }))
    await expect(email).toHaveValue("ada@acme.com")
  },
})

export const PresubmitError = meta.story({
  render: () => (
    <SignIn
      error={
        <Callout tone="danger">
          <CalloutText>That link has expired. Ask for a new one.</CalloutText>
        </Callout>
      }
    />
  ),
})

export const Invalid = PresubmitError.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }))
    const email = canvas.getByLabelText("Email")
    await waitFor(() => expect(email).toHaveFocus())
    await expect(email).toHaveAccessibleDescription("Enter an email address.")
    await expect(canvas.queryByRole("note")).toBeNull()
  },
})

export const ErrorState = meta.story({
  name: "Error",
  render: () => <SignIn serverError="We couldn’t send the link. Try again." />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Email"), "ada@acme.com{Enter}")
    await expect(await canvas.findByRole("alert")).toHaveTextContent("We couldn’t send the link.")
  },
})

export const Pending = meta.story({
  render: () => <SignIn pending />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Email"), "ada@acme.com")
    const submit = canvas.getByRole("button", { name: "Continue with email" })
    await userEvent.click(submit)
    await waitFor(() => expect(submit).toHaveAttribute("aria-busy", "true"))
    await expect(submit).toBeDisabled()
  },
})

export const Phone = WithProviders.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
