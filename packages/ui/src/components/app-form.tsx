"use client"

import { createFormHook, revalidateLogic } from "@tanstack/react-form"
import { fieldComponents, fieldContext, formComponents, formContext } from "./form"

type AppFormHook = ReturnType<typeof createFormHook<typeof fieldComponents, typeof formComponents>>

const formHook: AppFormHook = /* @__PURE__ */ createFormHook({
  fieldContext,
  formContext,
  fieldComponents,
  formComponents,
})

/**
 * Registers all fields and form actions with TanStack Form 1.17 or newer.
 * By default, `validators.onDynamic` runs on submit and then on every change.
 * Pass `validationLogic` to change the timing.
 */
// oxlint-disable-next-line func-style -- Keep TanStack's inferred validator and submit types.
export const useAppForm: AppFormHook["useAppForm"] = options =>
  formHook.useAppForm({
    ...options,
    validationLogic: options.validationLogic ?? revalidateLogic(),
    // A submit validator clears stale server errors on retry. TanStack infers the validator
    // type from the caller alone, so it cannot see the fallback when the caller omits one.
    validators: {
      ...options.validators,
      onSubmit: options.validators?.onSubmit ?? (() => undefined),
    } as typeof options.validators,
  })

/** Reuses fields across forms. Map the group's names to each form's values with `fields`. */
export const withFieldGroup: AppFormHook["withFieldGroup"] = formHook.withFieldGroup

/** Splits a form into components that share the same values and field names. */
export const withForm: AppFormHook["withForm"] = formHook.withForm
