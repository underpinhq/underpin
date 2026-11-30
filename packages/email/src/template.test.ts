import { describe, expect, it } from "bun:test"
import { createElement } from "react"
import { assertEmailTemplate, composeEmail, type EmailTemplate } from "~/react"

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
    const email = composeEmail(Receipt, { name: "Łukasz" })

    expect("subject" in email).toBe(false)
  })
})

describe("assertEmailTemplate", () => {
  it("accepts letters, digits, underscores and dashes", () => {
    expect(() => assertEmailTemplate(Object.assign(Welcome, {}))).not.toThrow()
  })

  it("throws for a type SES would refuse as a tag value", () => {
    const template = Object.assign(() => createElement("p"), { emailType: "first site" })

    expect(() => assertEmailTemplate(template)).toThrow(TypeError)
  })

  it("throws for a template without a type", () => {
    const template = Object.assign(() => createElement("p"), {}) as unknown as EmailTemplate<never>

    expect(() => assertEmailTemplate(template)).toThrow(TypeError)
  })
})
