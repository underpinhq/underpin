"use client"

import type { ReactNode } from "react"
import { Form, type formComponents, type SubmittableForm, useFormContext } from "../composites/form"
import { AuthCard, type AuthCardProps } from "./auth-card"

export interface AuthFormProps extends AuthCardProps {
  form: SubmittableForm & Pick<typeof formComponents, "SubmitButton" | "FormError">
  submitLabel: string
  children: ReactNode
  /** A message from an earlier step. The first submit attempt hides it, even if validation fails. */
  error?: ReactNode
  /** Appears to the left of the submit button. Use `type="button"` for a separate action. */
  secondaryAction?: ReactNode
  /** A verification widget below the buttons, inside the form. */
  captcha?: ReactNode
}

function PresubmitError({ children }: { children: ReactNode }) {
  const form = useFormContext()

  return (
    <form.Subscribe selector={state => state.submissionAttempts === 0}>
      {isFresh => isFresh && children}
    </form.Subscribe>
  )
}

/** Wraps a `useAppForm` form in an `AuthCard`. The app supplies the fields and handles submission. */
export function AuthForm({
  form,
  submitLabel,
  error,
  secondaryAction,
  captcha,
  children,
  ...card
}: AuthFormProps) {
  return (
    <form.AppForm>
      <AuthCard
        {...card}
        error={
          <>
            <PresubmitError>{error}</PresubmitError>
            <form.FormError />
          </>
        }
      >
        <Form form={form} className="flex flex-col gap-4">
          {children}
          <div className="flex gap-2">
            {secondaryAction}
            <form.SubmitButton size="lg" className="flex-1">
              {submitLabel}
            </form.SubmitButton>
          </div>
          {captcha}
        </Form>
      </AuthCard>
    </form.AppForm>
  )
}
