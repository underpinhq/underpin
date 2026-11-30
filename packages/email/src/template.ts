import { createElement, type ReactElement } from "react"

// A React Email template. `emailType` is a static property on the component.
export interface EmailTemplate<Props> {
  (props: Props): ReactElement
  // Names the template in the SES `type` tag, the delivery table and queued jobs, such as
  // `first-site`. Letters, digits, `_` and `-` only, because SES tag values allow nothing else.
  emailType: string
  // The subject for these props. A message that sets its own `subject` overrides it.
  subject?: (props: Props) => string
}

export interface ComposedEmail {
  react: ReactElement
  // The `type` tag names the template, so SES bounce and complaint events show which email it was.
  tags: { type: string }
  // Set when the template has a `subject` function.
  subject?: string
}

// SES message tag values allow only ASCII letters, digits, `_` and `-`.
const EMAIL_TYPE_PATTERN = /^[A-Za-z0-9_-]+$/

// Throws a `TypeError` when the template's `emailType` is missing or not a valid SES tag value.
export function assertEmailTemplate(template: EmailTemplate<never>): void {
  const { emailType } = template

  if (typeof emailType !== "string" || !EMAIL_TYPE_PATTERN.test(emailType)) {
    throw new TypeError(
      `The email template ${template.name || "(anonymous)"} needs an emailType of letters, digits, "_" and "-".`,
    )
  }
}

// The template as an element for these props. The props are untyped here, because a queue reads
// them back from JSON.
export function createTemplateElement(template: EmailTemplate<never>, props: object): ReactElement {
  return createElement(template as unknown as (props: object) => ReactElement, props)
}

// The message a template and its props make, without the recipient. The mailer renders `react`
// at send time.
export function composeEmail<Props extends object>(
  template: EmailTemplate<Props>,
  props: Props,
): ComposedEmail {
  assertEmailTemplate(template)

  const react = createTemplateElement(template, props)
  const subject = template.subject?.(props)

  return {
    react,
    tags: { type: template.emailType },
    ...(subject !== undefined && { subject }),
  }
}
