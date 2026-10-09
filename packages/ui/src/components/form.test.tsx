import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../test-dom"

registerDom()

/** Submits the only form on the page and lets the validation and the focus move settle. */
async function submitForm() {
  const { act } = await import("react")

  await act(async () => {
    document.querySelector("form")?.requestSubmit()
    await new Promise(resolve => setTimeout(resolve, 20))
  })
}

async function loadForm() {
  const { createFormHook } = await import("@tanstack/react-form")
  const form = await import("./form")
  const { useAppForm } = createFormHook({
    fieldContext: form.fieldContext,
    formContext: form.formContext,
    fieldComponents: form.fieldComponents,
    formComponents: form.formComponents,
  })

  return { Form: form.Form, useAppForm }
}

describe("Form fields", () => {
  test("a checkbox shows its error, is marked invalid and takes focus", async () => {
    const { Form, useAppForm } = await loadForm()

    function Terms() {
      const form = useAppForm({
        defaultValues: { accepted: false },
        validators: {
          onSubmit: ({ value }) =>
            value.accepted ? undefined : { fields: { accepted: "Accept the terms." } },
        },
      })

      return (
        <Form form={form}>
          <form.AppField name="accepted">
            {field => <field.CheckboxField label="I accept the terms" />}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(<Terms />)
    await submitForm()

    const checkbox = document.querySelector<HTMLElement>('[role="checkbox"]')
    const message = document.getElementById(checkbox?.getAttribute("aria-describedby") ?? "")
    expect(checkbox?.getAttribute("aria-invalid")).toBe("true")
    expect(message?.textContent).toBe("Accept the terms.")
    expect(document.activeElement).toBe(checkbox)
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("a switch shows its error and is marked invalid", async () => {
    const { Form, useAppForm } = await loadForm()

    function Consent() {
      const form = useAppForm({
        defaultValues: { consent: false },
        validators: {
          onSubmit: ({ value }) =>
            value.consent ? undefined : { fields: { consent: "Turn it on to go on." } },
        },
      })

      return (
        <Form form={form}>
          <form.AppField name="consent">
            {field => <field.SwitchField label="Email me" description="Once a week." />}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(<Consent />)
    await submitForm()

    const control = document.querySelector<HTMLElement>('[role="switch"]')
    const describedBy = control?.getAttribute("aria-describedby")?.split(" ") ?? []
    expect(control?.getAttribute("aria-invalid")).toBe("true")
    expect(describedBy).toHaveLength(2)
    expect(document.getElementById(describedBy[1] ?? "")?.textContent).toBe("Turn it on to go on.")
    expect(document.activeElement).toBe(control)

    await view.unmount()
  })

  test("an unpicked radio-card field shows its error and focuses a card", async () => {
    const { Form, useAppForm } = await loadForm()

    function Plan() {
      const form = useAppForm({
        defaultValues: { plan: "" },
        validators: {
          onSubmit: ({ value }) => (value.plan ? undefined : { fields: { plan: "Pick a plan." } }),
        },
      })

      return (
        <Form form={form}>
          <form.AppField name="plan">
            {field => (
              <field.RadioCardField
                label="Plan"
                options={[
                  { value: "monthly", label: "Monthly" },
                  { value: "yearly", label: "Yearly" },
                ]}
              />
            )}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(<Plan />)
    await submitForm()

    const group = document.querySelector<HTMLElement>('[role="radiogroup"]')
    expect(group?.getAttribute("aria-invalid")).toBe("true")
    expect(
      document.getElementById(group?.getAttribute("aria-describedby") ?? "")?.textContent,
    ).toBe("Pick a plan.")
    expect(document.activeElement?.getAttribute("role")).toBe("radio")

    await view.unmount()
  })
})
