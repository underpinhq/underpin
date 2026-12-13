---
"@underpin/ui": minor
---

`useAppForm`, `withFieldGroup` and `withForm` from `@underpin/ui/app-form` register the shared fields and actions and let you reuse groups of fields. These helpers require `@tanstack/react-form` 1.17.0 or newer. Existing registrations from `@underpin/ui/form` still work on earlier 1.x versions.

`useAppForm` runs `validators.onDynamic` on submit and then on every change. You can retry after a server error without editing a field. Pass your own `validationLogic` or `validators.onSubmit` to override either default.

`AuthForm` from `@underpin/ui/auth-form` wraps your `form` and fields in an `AuthCard` with a `submitLabel` and inline submission errors. The optional `error` disappears on the first submit attempt. Pass `providers`, `secondaryAction`, `captcha` and `footer` to add your own controls and links.
