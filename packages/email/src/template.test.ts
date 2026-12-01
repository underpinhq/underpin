import { describe, expect, it } from "bun:test"
import { createElement } from "react"
import { composeEmail, type EmailTemplate } from "~/react"

interface WelcomeProps {
  name: string
}

const Welcome: EmailTemplate<WelcomeProps> = Object.assign(
  ({ name }: WelcomeProps) => createElement("p", null, `Welcome, ${name}.`),
  { emailType: "welcome", subject: ({ name }: WelcomeProps) => `Welcome, ${name}` },
)

const Receipt: EmailTemplate<WelcomeProps> = Object.assign(
  ({ name }: WelcomeProps) => createElement("p", null, `Thanks, ${name}.`),
  { emailType: "receipt" },
)

describe("composeEmail", () => {
  it("builds the element, the type tag and the subject", () => {
    const email = composeEmail(Welcome, { name: "Łukasz" })

    expect(email.react.props).toEqual({ name: "Łukasz" })
    expect(email.tags).toEqual({ type: "welcome" })
    expect(email.subject).toBe("Welcome, Łukasz")
  })

  it("leaves the subject out when the template has none", () => {
    expect("subject" in composeEmail(Receipt, { name: "Łukasz" })).toBe(false)
  })

  it.each([{ emailType: "first site" }, {}])(
    "throws a TypeError for a type SES would refuse as a tag value: %j",
    fields => {
      const template = Object.assign(() => createElement("p"), fields) as EmailTemplate<object>

      expect(() => composeEmail(template, {})).toThrow(TypeError)
    },
  )
})
