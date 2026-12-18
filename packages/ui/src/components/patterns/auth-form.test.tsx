import { describe, expect, mock, test } from "bun:test"
import {
  click,
  listAxeViolations,
  readDescription,
  registerDom,
  render,
  typeInto,
} from "../../test-dom"

registerDom()

describe("AuthForm", () => {
  test("keeps providers and the footer outside the form and accepts app actions inside", async () => {
    const { useAppForm } = await import("../composites/app-form")
    const { AuthForm } = await import("./auth-form")
    const decline = mock()
    const submit = mock()

    function Invite() {
      const form = useAppForm({ defaultValues: { name: "Ada" }, onSubmit: submit })
      return (
        <AuthForm
          form={form}
          title="Join Northwind"
          submitLabel="Accept invite"
          providers={<button type="button">Continue with Google</button>}
          secondaryAction={
            <button type="button" onClick={decline}>
              Decline
            </button>
          }
          captcha={<span>Verification</span>}
          footer={<a href="/sign-in">Sign in</a>}
        >
          <form.AppField name="name">{field => <field.TextField label="Name" />}</form.AppField>
        </AuthForm>
      )
    }

    const view = await render(<Invite />)
    expect(document.forms).toHaveLength(1)
    expect(document.body.textContent).toBe(
      "Join NorthwindContinue with GoogleNameDeclineAccept inviteVerificationSign in",
    )
    expect(document.querySelector("form")?.textContent).toBe("NameDeclineAccept inviteVerification")
    const secondary = document.querySelector<HTMLButtonElement>('form button[type="button"]')
    if (!secondary) throw new Error("Missing secondary action")
    await click(secondary)
    expect(decline).toHaveBeenCalledTimes(1)
    expect(submit).not.toHaveBeenCalled()
    expect(await listAxeViolations()).toEqual([])
    await view.unmount()
  })

  test("retires the initial error on an invalid attempt and retries unchanged values after a failure", async () => {
    const { useAppForm } = await import("../composites/app-form")
    const { AuthForm } = await import("./auth-form")
    const { act } = await import("react")
    const pending = Promise.withResolvers<void>()
    const requests: string[] = []

    function SignIn() {
      const form = useAppForm({
        defaultValues: { email: "" },
        validators: {
          onDynamic: ({ value }) =>
            value.email ? undefined : { fields: { email: "Enter your email." } },
        },
        onSubmit: async ({ formApi, value }) => {
          requests.push(value.email)
          if (requests.length === 1) {
            formApi.setErrorMap({ onSubmit: { form: "Try again.", fields: {} } })
          } else {
            await pending.promise
          }
        },
      })
      return (
        <AuthForm form={form} title="Sign in" submitLabel="Continue" error={<p>Link expired.</p>}>
          <form.AppField name="email">
            {field => <field.TextField label="Email" type="email" />}
          </form.AppField>
        </AuthForm>
      )
    }

    const view = await render(<SignIn />)
    const input = document.querySelector("input")
    const button = document.querySelector<HTMLButtonElement>('button[type="submit"]')
    if (!input || !button) throw new Error("Missing sign-in controls")
    expect(document.body.textContent).toContain("Link expired.")
    await click(button)
    expect(document.body.textContent).not.toContain("Link expired.")
    expect(readDescription(input)).toBe("Enter your email.")
    expect(document.activeElement).toBe(input)
    expect(requests).toEqual([])

    await typeInto(input, "ada@example.com")
    await click(button)
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Try again.")
    await click(button)
    expect(requests).toEqual(["ada@example.com", "ada@example.com"])
    expect(document.querySelector('[role="alert"]')).toBeNull()
    expect(button.disabled).toBe(true)
    expect(button.getAttribute("aria-busy")).toBe("true")
    await act(async () => pending.resolve())
    expect(button.disabled).toBe(false)
    await view.unmount()
  })
})
