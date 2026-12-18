import { expect, waitFor } from "storybook/test"
import { NORTHWIND } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { dayToDate } from "../../lib/day"
import { dateFormat } from "../../lib/intl"
import { Badge } from "../primitives/badge"
import { Card } from "../primitives/card"
import { Input } from "../primitives/input"
import { useAppForm, withFieldGroup } from "./app-form"
import {
  CheckboxField,
  CheckboxGroupField,
  DateField,
  Field,
  Form,
  FormError,
  NumberField,
  OtpField,
  RadioCardField,
  SaveChangesButton,
  SelectField,
  type SelectFieldGroup,
  SubmitButton,
  SwitchField,
  TextareaField,
  TextField,
} from "./form"
import { FormSection } from "./form-section"

const PLANS = { free: "Free", pro: "Pro", team: "Team" }

function formatDay(day: string) {
  return dateFormat("en-US", { dateStyle: "medium" }).format(dayToDate(day))
}

interface SignUpFormProps {
  serverError?: string
}

function SignUpForm({ serverError }: SignUpFormProps) {
  const form = useAppForm({
    defaultValues: { email: "", name: "", plan: "pro", terms: false },
    validators: {
      onSubmit: ({ value }) => {
        const fields = {
          ...(!value.email.includes("@") && {
            email: "Enter an email address, like ada@acme.com.",
          }),
          ...(!value.terms && { terms: "Accept the terms to go on." }),
        }
        if (Object.keys(fields).length > 0) return { fields }
        return serverError
      },
    },
  })

  return (
    <Form form={form} className="flex w-96 max-w-story flex-col gap-5">
      <form.FormError />
      <form.AppField name="email">
        {field => (
          <field.TextField
            label="Email"
            type="email"
            placeholder="ada@acme.com"
            description="We send the sign-in link here."
            isRequired
          />
        )}
      </form.AppField>
      <form.AppField name="name">
        {field => <field.TextField label="Name" counter={{ limit: 40 }} />}
      </form.AppField>
      <form.AppField name="plan">
        {field => <field.SelectField label="Plan" items={PLANS} />}
      </form.AppField>
      <form.AppField name="terms">
        {field => (
          <field.CheckboxField
            label="I accept the terms"
            description="Including the data processing agreement."
          />
        )}
      </form.AppField>
      <form.SubmitButton className="self-start">Create account</form.SubmitButton>
    </Form>
  )
}

const meta = preview.meta({
  component: Form,
  parameters: { controls: { disable: true } },
  subcomponents: {
    Field,
    TextField,
    TextareaField,
    NumberField,
    OtpField,
    SelectField,
    DateField,
    SwitchField,
    CheckboxField,
    CheckboxGroupField,
    RadioCardField,
    SubmitButton,
    SaveChangesButton,
    FormError,
  },
})

export const Default = meta.story({ render: () => <SignUpForm /> })

export const Counting = Default.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Name"), "Ada Lovelace")
    await expect(canvas.getByText("12 / 40")).toBeInTheDocument()
  },
})

/** Focus moves to the first invalid field after submission. */
export const Invalid = Default.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create account" }))
    const email = canvas.getByLabelText("Email")
    await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"))
    await expect(email).toHaveAccessibleDescription(
      expect.stringContaining("Enter an email address"),
    )
    await waitFor(() => expect(email).toHaveFocus())
    await expect(canvas.getByRole("checkbox", { name: "I accept the terms" })).toHaveAttribute(
      "aria-invalid",
      "true",
    )
  },
})

/** Show a form-level error when the server rejects an otherwise valid submission. */
export const FormErrorState = meta.story({
  name: "Form error",
  render: () => <SignUpForm serverError="That email already has an account. Sign in instead." />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Email"), "ada@acme.com")
    await userEvent.click(canvas.getByText("I accept the terms"))
    await userEvent.click(canvas.getByRole("button", { name: "Create account" }))
    await expect(await canvas.findByRole("alert")).toHaveTextContent("already has an account")
  },
})

const SiteFields = withFieldGroup({
  defaultValues: { siteName: "", domain: "" },
  render: ({ group }) => (
    <>
      <group.AppField name="siteName">
        {field => <field.TextField layout="rows" label="Name" description="Shown in reports." />}
      </group.AppField>
      <group.AppField name="domain">
        {field => (
          <field.TextField
            layout="rows"
            label="Domain"
            description="Where the tracking script runs."
            disabledReason="A site’s domain is set when it is added."
          />
        )}
      </group.AppField>
    </>
  ),
})

function SiteSettingsForm() {
  const form = useAppForm({
    defaultValues: {
      name: NORTHWIND.name,
      domain: NORTHWIND.domain,
      retention: 24,
      notes: "",
      launch: "2026-03-10",
    },
  })

  return (
    <Card className="w-180 max-w-story">
      <FormSection
        render={<Form form={form} />}
        title="General"
        description="The site’s name and where it runs."
        footer={<form.SaveChangesButton />}
      >
        <SiteFields form={form} fields={{ siteName: "name", domain: "domain" }} />
        <form.AppField name="retention">
          {field => (
            <field.NumberField
              layout="rows"
              label="Data retention"
              description="Months of visits to keep."
              min={1}
              max={60}
            />
          )}
        </form.AppField>
        <form.AppField name="launch">
          {field => (
            <field.DateField
              layout="rows"
              label="Launch date"
              description="Reports start here."
              formatDay={formatDay}
            />
          )}
        </form.AppField>
        <form.AppField name="notes">
          {field => (
            <field.TextareaField
              layout="rows"
              label="Notes"
              description="Only your team sees them."
              counter={{ limit: 280 }}
              rows={3}
            />
          )}
        </form.AppField>
      </FormSection>
    </Card>
  )
}

/** Save becomes available when a field differs from its saved value. */
export const Rows = meta.story({
  render: () => <SiteSettingsForm />,
  play: async ({ canvas, userEvent }) => {
    // Find the button again after its disabled reason disappears and it remounts.
    function save() {
      return canvas.getByRole("button", { name: "Save changes" })
    }
    await expect(save()).toHaveAttribute("aria-disabled", "true")
    await expect(canvas.getByLabelText("Domain")).toHaveAttribute("readonly")

    await userEvent.type(canvas.getByLabelText("Name"), " Analytics")
    await waitFor(() => expect(save()).not.toHaveAttribute("aria-disabled"))
  },
})

const TIME_ZONES: SelectFieldGroup[] = [
  { label: "Europe", items: { "Europe/London": "London", "Europe/Warsaw": "Warsaw" } },
  {
    label: "Americas",
    items: { "America/New_York": "New York", "America/Los_Angeles": "Los Angeles" },
  },
]

interface ProfileFormProps {
  isPending?: boolean
}

function ProfileForm({ isPending }: ProfileFormProps) {
  const form = useAppForm({
    defaultValues: { headline: "Analytics for small teams", timeZone: "Europe/Warsaw" },
  })

  return (
    <Form form={form} className="flex w-96 max-w-story flex-col gap-5">
      <form.AppField name="headline">
        {field => <field.TextField label="Headline" counter={{ limit: 60 }} />}
      </form.AppField>
      <form.AppField name="timeZone">
        {field => <field.SelectField label="Time zone" groups={TIME_ZONES} />}
      </form.AppField>
      <form.SubmitButton className="self-start" isPending={isPending}>
        Save profile
      </form.SubmitButton>
    </Form>
  )
}

/** Placing the counter beside the label leaves room for help text below the field. */
export const Profile = meta.story({ render: () => <ProfileForm /> })

export const Pending = meta.story({
  render: () => <ProfileForm isPending />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Save profile" })).toHaveAttribute(
      "aria-busy",
      "true",
    )
  },
})

function NotificationsForm() {
  const form = useAppForm({
    defaultValues: {
      digest: true,
      digestEmail: `ada@${NORTHWIND.domain}`,
      events: ["goals"],
      frequency: "weekly",
    },
  })

  return (
    <Form form={form} className="flex w-120 max-w-story flex-col gap-6">
      <form.AppField name="digest">
        {field => (
          <field.SwitchField label="Email digest" description="A summary of every site you own.">
            <form.AppField name="digestEmail">
              {email => <email.TextField label="Send it to" type="email" />}
            </form.AppField>
          </field.SwitchField>
        )}
      </form.AppField>
      <form.AppField name="events">
        {field => (
          <field.CheckboxGroupField
            label="Alerts"
            description="Sent the moment they happen."
            options={[
              { value: "goals", label: "A goal is reached" },
              {
                value: "spikes",
                label: "Traffic spikes",
                description: "Three times the usual visitors in an hour.",
              },
              {
                value: "uptime",
                label: "The site goes down",
                badge: <Badge size="sm">Pro</Badge>,
              },
            ]}
          />
        )}
      </form.AppField>
      <form.AppField name="frequency">
        {field => (
          <field.RadioCardField
            label="Digest frequency"
            options={[
              { value: "daily", label: "Daily", description: "Every morning at 9:00." },
              { value: "weekly", label: "Weekly", description: "Every Monday at 9:00." },
              {
                value: "monthly",
                label: "Monthly",
                description: "On the first of the month.",
                disabledReason: "Monthly digests come with the Team plan.",
              },
            ]}
          />
        )}
      </form.AppField>
    </Form>
  )
}

export const Choices = meta.story({
  render: () => <NotificationsForm />,
  play: async ({ canvas, userEvent }) => {
    const spikes = canvas.getByRole("checkbox", { name: "Traffic spikes" })
    await expect(spikes).toHaveAccessibleDescription("Three times the usual visitors in an hour.")
    await userEvent.click(canvas.getByText("Traffic spikes"))
    await expect(spikes).toBeChecked()
    const digest = canvas.getByRole("switch", { name: "Email digest" })
    await userEvent.click(digest)
    await expect(digest).not.toBeChecked()
    await waitFor(() => expect(canvas.queryByLabelText("Send it to")).toBeNull())
  },
})

function CodeForm() {
  const form = useAppForm({ defaultValues: { code: "" } })

  return (
    <Form form={form} className="flex w-80 max-w-story flex-col items-center gap-4">
      <form.AppField name="code">
        {field => (
          <field.OtpField
            label="Sign-in code"
            description="We sent it to ada@acme.com."
            className="max-w-72"
            submitOnComplete
          />
        )}
      </form.AppField>
      <form.Subscribe selector={state => state.isSubmitSuccessful}>
        {isSent => isSent && <output className="text-copy text-ink-muted">Signing you in…</output>}
      </form.Subscribe>
    </Form>
  )
}

export const Code = meta.story({ render: () => <CodeForm /> })

/** Filling the last slot submits the form automatically. */
export const CodeComplete = Code.extend({
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByLabelText("Sign-in code")
    const form = field.closest("form")
    if (!form) throw new Error("Missing sign-in form")
    const bounds = field.getBoundingClientRect()
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    await expect(bounds.width).toBe(Math.min(form.clientWidth, 18 * rem))

    await userEvent.type(field, "482913")
    await expect(await canvas.findByRole("status")).toHaveTextContent("Signing you in…")
    await expect(canvas.getByText("3").getBoundingClientRect().right).toBeCloseTo(bounds.right, 0)
  },
})

// The field passes its ID and accessibility attributes to the custom control.
function CustomFieldForm() {
  const form = useAppForm({ defaultValues: { slug: "northwind" } })

  return (
    <Form form={form} className="w-96 max-w-story">
      <form.AppField name="slug">
        {field => (
          <field.Field label="Public URL" description="Where the shared dashboard lives.">
            <Input
              prefix="underpin.dev/share/"
              value={field.state.value}
              onChange={event => field.handleChange(event.target.value)}
            />
          </field.Field>
        )}
      </form.AppField>
    </Form>
  )
}

export const CustomControl = meta.story({
  render: () => <CustomFieldForm />,
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Public URL")).toHaveAccessibleDescription(
      "Where the shared dashboard lives.",
    )
  },
})
