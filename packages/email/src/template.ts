import { createElement, type ReactElement } from "react"

export interface EmailTemplate<Props> {
  (props: Props): ReactElement
  // Static ID for SES tags, delivery rows and jobs. Use ASCII letters, digits, `_` and `-`.
  emailType: string
  // A message can override the template's subject.
  subject?: (props: Props) => string
}

export interface ComposedEmail {
  react: ReactElement
  // SES uses this tag to identify the template in bounce and complaint events.
  tags: { type: string }
  subject?: string
}

const EMAIL_TYPE_PATTERN = /^[A-Za-z0-9_-]+$/

export function assertEmailTemplate(template: EmailTemplate<never>): void {
  const { emailType } = template

  if (typeof emailType !== "string" || !EMAIL_TYPE_PATTERN.test(emailType)) {
    throw new TypeError(
      `The email template ${template.name || "(anonymous)"} needs an emailType of letters, digits, "_" and "-".`,
    )
  }
}

// A worker reads props from JSON without the original template's type information.
export function createTemplateElement(template: EmailTemplate<never>, props: object): ReactElement {
  return createElement(template as unknown as (props: object) => ReactElement, props)
}

// The mailer renders the element at send time.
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
