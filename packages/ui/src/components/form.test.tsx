import { describe, expect, expectTypeOf, mock, test } from "bun:test"
import type { ComponentProps } from "react"
import {
  click,
  listAxeViolations,
  readDescription,
  registerDom,
  render,
  typeInto,
} from "../test-dom"
import type { NumberField } from "./form"

registerDom()

function getInput() {
  const input = document.querySelector("input")
  if (!input) throw new Error("Missing input")
  return input
}

async function submitForm(form = document.querySelector("form")) {
  if (!form) throw new Error("Missing form")
  const { act } = await import("react")

  await act(async () => {
    form.requestSubmit()
    await new Promise(resolve => setTimeout(resolve, 20))
  })
}

describe("Form fields", () => {
  test("a checkbox shows its error, is marked invalid and takes focus", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")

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
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")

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

    const label = document.querySelector("label")
    if (!label) throw new Error("Missing switch label")
    await click(label)
    expect(control?.getAttribute("aria-checked")).toBe("true")

    await view.unmount()
  })

  test("a checkbox group keeps the options' order and shows its error", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")
    let submitted: string[] = []

    function Scopes() {
      const form = useAppForm({
        defaultValues: { scopes: [] as string[] },
        validators: {
          onSubmit: ({ value }) =>
            value.scopes.length ? undefined : { fields: { scopes: "Pick at least one." } },
        },
        onSubmit: ({ value }) => {
          submitted = value.scopes
        },
      })

      return (
        <Form form={form} aria-label="Key scopes">
          <form.AppField name="scopes">
            {field => (
              <field.CheckboxGroupField
                label="Scopes"
                options={[
                  { value: "send", label: "Send" },
                  { value: "admin", label: "Admin", description: "Manage the keys." },
                ]}
              />
            )}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(<Scopes />)
    const scope = document.querySelector<HTMLFormElement>('form[aria-label="Key scopes"]')
    if (!scope) throw new Error("No form")

    await submitForm(scope)

    const [send, admin] = scope.querySelectorAll<HTMLElement>('[role="checkbox"]')
    if (!send || !admin) throw new Error("Missing scope checkboxes")
    expect(readDescription(admin)).toBe("Manage the keys.")
    const fieldset = scope.querySelector("fieldset")
    const message = document.getElementById(fieldset?.getAttribute("aria-describedby") ?? "")
    // Only a legend that comes first names its fieldset.
    expect(fieldset?.firstElementChild?.tagName).toBe("LEGEND")
    expect(send.getAttribute("aria-invalid")).toBe("true")
    expect(message?.textContent).toBe("Pick at least one.")
    expect(document.activeElement).toBe(send)

    // Select in reverse order to check that submission follows the option order.
    const [sendLabel, adminLabel] = scope.querySelectorAll<HTMLLabelElement>("fieldset label")
    if (!sendLabel || !adminLabel) throw new Error("Missing scope labels")
    await click(adminLabel)
    await click(sendLabel)
    await submitForm(scope)
    await view.unmount()

    expect(submitted).toEqual(["send", "admin"])
  })

  test("an unpicked radio-card field shows its error and focuses a card", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")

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

  test("a field under a reason stays reachable, reads the reason and cannot change", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")
    const { TooltipProvider } = await import("./tooltip")
    const { act } = await import("react")
    const reason = "Only an admin can change this."
    let values: { name: string; model: string; focus: string } | undefined

    function Settings() {
      const form = useAppForm({
        defaultValues: { name: "Blog", model: "last", focus: "traffic" },
        listeners: {
          onChange: ({ formApi }) => {
            values = formApi.state.values
          },
        },
      })

      return (
        <Form form={form}>
          <form.AppField name="name">
            {field => <field.TextField label="Name" disabledReason={reason} />}
          </form.AppField>
          <form.AppField name="model">
            {field => (
              <field.SelectField
                label="Model"
                items={{ last: "Last touch", first: "First touch" }}
                disabledReason={reason}
              />
            )}
          </form.AppField>
          <form.AppField name="focus">
            {field => (
              <field.RadioCardField
                label="Focus"
                options={[
                  { value: "traffic", label: "Traffic" },
                  { value: "revenue", label: "Revenue" },
                ]}
                disabledReason={reason}
              />
            )}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(
      <TooltipProvider>
        <Settings />
      </TooltipProvider>,
    )

    const input = document.querySelector<HTMLInputElement>("input[name='name']")
    const trigger = document.querySelector<HTMLElement>('[role="combobox"]')
    const [traffic, revenue] = document.querySelectorAll<HTMLElement>('[role="radio"]')
    if (!input || !trigger || !traffic || !revenue) throw new Error("Missing settings controls")
    for (const control of [input, trigger, traffic]) {
      expect(control.hasAttribute("disabled")).toBe(false)
      expect(control.tabIndex).toBe(0)
      expect(readDescription(control)).toBe(reason)
    }
    expect(input.getAttribute("aria-disabled")).toBe("true")
    expect(input.readOnly).toBe(true)
    expect(trigger.getAttribute("aria-disabled")).toBe("true")
    // The radios' group is read-only instead: the arrow keys skip a radio marked disabled.
    const group = document.querySelector('[role="radiogroup"]')
    expect(group?.getAttribute("aria-readonly")).toBe("true")

    await act(async () => {
      trigger.click()
      revenue.click()
      traffic.focus()
      traffic.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
      )
    })
    expect(document.activeElement).toBe(revenue)
    expect(document.querySelector('[role="listbox"]')).toBeNull()
    expect(values).toBeUndefined()

    await view.unmount()
  })

  test("a card under its own reason reads it and cannot be picked, beside one that can", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")
    const { TooltipProvider } = await import("./tooltip")
    const reason = "Only an admin can give write access."

    function Access() {
      const form = useAppForm({ defaultValues: { access: "read" } })

      return (
        <Form form={form}>
          <form.AppField name="access">
            {field => (
              <field.RadioCardField
                label="Access"
                options={[
                  { value: "read", label: "Read only" },
                  { value: "write", label: "Read and write", disabledReason: reason },
                ]}
              />
            )}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(
      <TooltipProvider>
        <Access />
      </TooltipProvider>,
    )

    const [read, write] = document.querySelectorAll<HTMLElement>('[role="radio"]')
    if (!read || !write) throw new Error("Missing access options")
    expect(readDescription(write)).toBe(reason)
    expect(readDescription(read)).not.toContain(reason)

    await click(write)
    expect(read.getAttribute("aria-checked")).toBe("true")
    expect(write.getAttribute("aria-checked")).toBe("false")

    await view.unmount()
  })
})

function getSubmit() {
  const button = document.querySelector<HTMLButtonElement>('button[type="submit"]')
  if (!button) throw new Error("No submit button")
  return button
}

/** Disabled natively or only to assistive tech, whichever the button does. */
function isLocked(button: HTMLButtonElement) {
  return button.disabled || button.getAttribute("aria-disabled") === "true"
}

describe("SaveChangesButton", () => {
  test("stays locked with its reason until a field differs from the saved value", async () => {
    const { act, useEffect } = await import("react")
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")
    const rendered: { form?: { setFieldValue: (field: "name", value: string) => void } } = {}

    function Profile() {
      const form = useAppForm({ defaultValues: { name: "Ada" } })
      useEffect(() => {
        rendered.form = form
      })

      return (
        <Form form={form}>
          <form.AppField name="name">{field => <field.TextField label="Name" />}</form.AppField>
          <form.SaveChangesButton unchangedReason="Nothing changed yet." />
        </Form>
      )
    }

    const view = await render(<Profile />)
    const button = getSubmit()

    expect(button.textContent).toBe("Save changes")
    expect(isLocked(button)).toBe(true)
    expect(readDescription(button)).toContain("Nothing changed yet.")

    await act(async () => rendered.form?.setFieldValue("name", "Grace"))
    expect(isLocked(getSubmit())).toBe(false)

    await act(async () => rendered.form?.setFieldValue("name", "Ada"))
    expect(isLocked(getSubmit())).toBe(true)

    await view.unmount()
  })
})

describe("OtpField", () => {
  test("submits a pasted code and locks the input while the request is pending", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")
    const pending = Promise.withResolvers<void>()
    const onSubmit = mock((_code: string) => pending.promise)

    function CodeForm() {
      const app = useAppForm({
        defaultValues: { code: "" },
        onSubmit: ({ value }) => onSubmit(value.code),
      })

      return (
        <Form form={app}>
          <app.AppField name="code">
            {field => <field.OtpField label="Code" submitOnComplete />}
          </app.AppField>
        </Form>
      )
    }

    const view = await render(<CodeForm />)
    const label = document.querySelector("label")
    const input = getInput()
    expect(label?.getAttribute("for")).toBe(input.id)

    const { act } = await import("react")
    const event = new Event("paste", { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { getData: () => "482913" } })
    await act(async () => {
      input.dispatchEvent(event)
      await new Promise(resolve => setTimeout(resolve, 20))
    })

    expect(onSubmit).toHaveBeenCalledWith("482913")
    expect(input.readOnly).toBe(true)
    expect(input.getAttribute("aria-busy")).toBe("true")
    await act(async () => pending.resolve())
    expect(input.readOnly).toBe(false)
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })
})

describe("Field", () => {
  test.each(["stack", "rows"] as const)(
    "a text field in %s reads its character count with its description",
    async layout => {
      const { useAppForm } = await import("./app-form")
      const { Form } = await import("./form")

      function Seo() {
        const form = useAppForm({ defaultValues: { title: "Figma", description: "" } })

        return (
          <Form form={form}>
            <form.AppField name="title">
              {field => (
                <field.TextField
                  label="Meta title"
                  description="Shown in search results."
                  layout={layout}
                  counter={{ limit: 10 }}
                />
              )}
            </form.AppField>
            <form.AppField name="description">
              {field => <field.TextareaField label="Meta description" counter={{ limit: 160 }} />}
            </form.AppField>
          </Form>
        )
      }

      const view = await render(<Seo />)

      const input = getInput()
      expect(readDescription(input)).toBe("Shown in search results. 5 / 105 of 10 characters")
      expect(readDescription(document.querySelector("textarea") as Element)).toBe(
        "0 / 1600 of 160 characters",
      )
      expect(await listAxeViolations()).toEqual([])

      await typeInto(input, "Figma alternatives")
      const statuses = [...document.querySelectorAll("output")]
      expect(statuses[0]?.textContent).toBe("8 characters over the limit")
      expect(statuses[0]?.parentElement?.getAttribute("data-tone")).toBe("danger")
      expect(input.value).toBe("Figma alternatives")

      await view.unmount()
    },
  )

  test.each([
    ["stack", true],
    ["rows", false],
  ] as const)("a %s field draws the counter on the label line: %s", async (layout, onLabelLine) => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")

    function Checkout() {
      const form = useAppForm({ defaultValues: { tagline: "Figma" } })

      return (
        <Form form={form}>
          <form.AppField name="tagline">
            {field => (
              <field.TextField
                label="Tagline"
                description="Shown under the name."
                layout={layout}
                trailing={<span id="trailing">Optional</span>}
                counter={{ limit: 10 }}
              />
            )}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(<Checkout />)

    const input = getInput()
    const label = document.querySelector("label") as HTMLLabelElement
    const counter = document.querySelector("[data-tone]") as HTMLElement
    const trailing = document.getElementById("trailing") as HTMLElement
    expect(document.querySelectorAll("[data-tone]")).toHaveLength(1)
    expect(label.parentElement?.contains(counter)).toBe(onLabelLine)
    // On the label line the counter comes before `trailing`, and nothing counts under the control.
    expect(!!(counter.compareDocumentPosition(trailing) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      onLabelLine,
    )
    expect(!!(input.compareDocumentPosition(counter) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      !onLabelLine,
    )
    expect(readDescription(input)).toBe("Shown under the name. 5 / 105 of 10 characters")
    expect(await listAxeViolations()).toEqual([])

    await typeInto(input, "Figma alternatives")
    expect(document.querySelector("output")?.textContent).toBe("8 characters over the limit")
    expect(counter.getAttribute("data-tone")).toBe("danger")

    await view.unmount()
  })

  test("a stack field draws its counter on the label line with no trailing", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")

    function Note() {
      const form = useAppForm({ defaultValues: { note: "Renewal" } })

      return (
        <Form form={form}>
          <form.AppField name="note">
            {field => <field.TextareaField label="Note" counter={{ limit: 160 }} />}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(<Note />)

    const textarea = document.querySelector("textarea") as HTMLTextAreaElement
    const label = document.querySelector("label") as HTMLLabelElement
    const counter = document.querySelector("[data-tone]") as HTMLElement
    expect(label.parentElement?.contains(counter)).toBe(true)
    expect(!!(counter.compareDocumentPosition(textarea) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      true,
    )

    await view.unmount()
  })

  test("a field keeps the caller's own aria-describedby beside its own ids", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")

    function Seo() {
      const form = useAppForm({ defaultValues: { title: "Figma" } })

      return (
        <Form form={form}>
          <p id="hint">Keep it short.</p>
          <form.AppField name="title">
            {field => (
              <field.TextField
                label="Meta title"
                description="Shown in search results."
                aria-describedby="hint"
                counter={{ limit: 60 }}
              />
            )}
          </form.AppField>
        </Form>
      )
    }

    const view = await render(<Seo />)

    expect(readDescription(getInput())).toBe(
      "Shown in search results. 5 / 605 of 60 characters Keep it short.",
    )

    await view.unmount()
  })

  test("rejects a counter on a number field", () => {
    expectTypeOf<ComponentProps<typeof NumberField>>().not.toHaveProperty("counter")
  })
})

describe("useAppForm", () => {
  test("maps a typed field group to a different name and validates changes after submit", async () => {
    const { useAppForm, withFieldGroup, withForm } = await import("./app-form")
    const { Form } = await import("./form")
    const submitted = mock()
    const Name = withFieldGroup({
      defaultValues: { name: "" },
      props: { label: "" },
      render: ({ group, label }) => (
        <group.AppField name="name">
          {field => {
            expectTypeOf(field.state.value).toEqualTypeOf<string>()
            return <field.TextField label={label} />
          }}
        </group.AppField>
      ),
    })
    const defaultValues = { profile: { displayName: "" }, active: true }
    const Profile = withForm({
      defaultValues,
      render: ({ form }) => (
        <Name form={form} fields={{ name: "profile.displayName" }} label="Display name" />
      ),
    })

    function Settings() {
      const form = useAppForm({
        defaultValues,
        validators: {
          onDynamic: ({ value }) =>
            value.profile.displayName.length < 3
              ? { fields: { "profile.displayName": "Enter at least three characters." } }
              : undefined,
        },
        onSubmit: ({ value }) => {
          expectTypeOf(value).toEqualTypeOf<typeof defaultValues>()
          submitted(value)
        },
      })
      return (
        <Form form={form}>
          <Profile form={form} />
        </Form>
      )
    }

    const view = await render(<Settings />)
    const input = getInput()
    expect(input.name).toBe("profile.displayName")
    expect(document.querySelector("label")?.textContent).toBe("Display name")
    await typeInto(input, "A")
    expect(readDescription(input)).toBe("")
    await submitForm()
    expect(readDescription(input)).toBe("Enter at least three characters.")
    expect(submitted).not.toHaveBeenCalled()
    await typeInto(input, "Ada")
    expect(readDescription(input)).toBe("")
    await submitForm()
    expect(submitted).toHaveBeenCalledWith({ profile: { displayName: "Ada" }, active: true })
    await view.unmount()
  })

  test("keeps a server field error through blur and retries with the same value", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")
    const { act } = await import("react")
    const requests: string[] = []

    function Profile() {
      const form = useAppForm({
        defaultValues: { name: "Ada" },
        validators: { onDynamic: () => undefined },
        onSubmit: ({ value, formApi }) => {
          requests.push(value.name)
          if (requests.length === 1) {
            formApi.setErrorMap({ onDynamic: { form: undefined, fields: { name: "Name taken." } } })
          }
        },
      })
      return (
        <Form form={form}>
          <form.AppField name="name">{field => <field.TextField label="Name" />}</form.AppField>
        </Form>
      )
    }

    const view = await render(<Profile />)
    const input = getInput()
    await submitForm()
    await act(async () => input.focus())
    expect(document.activeElement).toBe(input)
    await act(async () => input.blur())
    expect(document.activeElement).not.toBe(input)
    expect(readDescription(input)).toBe("Name taken.")
    await submitForm()
    expect(requests).toEqual(["Ada", "Ada"])
    expect(readDescription(input)).toBe("")
    await view.unmount()
  })

  test("keeps dynamic validation and unchanged retries when overrides are undefined", async () => {
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")
    const requests: string[] = []

    function Profile() {
      const form = useAppForm({
        defaultValues: { name: "" },
        validationLogic: undefined,
        validators: {
          onSubmit: undefined,
          onDynamic: ({ value }) => (value.name ? undefined : "Enter a name."),
        },
        onSubmit: ({ value, formApi }) => {
          requests.push(value.name)
          if (requests.length === 1) {
            formApi.setErrorMap({ onSubmit: { form: "Try again.", fields: {} } })
          }
        },
      })
      return (
        <Form form={form}>
          <form.FormError />
          <form.AppField name="name">{field => <field.TextField label="Name" />}</form.AppField>
        </Form>
      )
    }

    const view = await render(<Profile />)
    await submitForm()
    expect(requests).toEqual([])
    await typeInto(getInput(), "Ada")
    await submitForm()
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Try again.")
    await submitForm()
    expect(requests).toEqual(["Ada", "Ada"])
    expect(document.querySelector('[role="alert"]')).toBeNull()
    await view.unmount()
  })

  test("keeps the caller's validation timing and submit validator", async () => {
    const { revalidateLogic } = await import("@tanstack/react-form")
    const { useAppForm } = await import("./app-form")
    const { Form } = await import("./form")
    const submitted = mock()

    function Profile() {
      const form = useAppForm({
        defaultValues: { name: "" },
        validationLogic: revalidateLogic({ mode: "change" }),
        validators: {
          onDynamic: ({ value }) =>
            value.name.length < 2 ? { fields: { name: "Too short." } } : undefined,
          onSubmit: ({ value }) => (value.name === "Admin" ? "Reserved name." : undefined),
        },
        onSubmit: submitted,
      })
      return (
        <Form form={form}>
          <form.FormError />
          <form.AppField name="name">{field => <field.TextField label="Name" />}</form.AppField>
        </Form>
      )
    }

    const view = await render(<Profile />)
    const input = getInput()
    await typeInto(input, "A")
    expect(readDescription(input)).toBe("Too short.")
    await typeInto(input, "Admin")
    await submitForm()
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Reserved name.")
    expect(submitted).not.toHaveBeenCalled()
    await view.unmount()
  })
})
