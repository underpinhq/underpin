---
"@underpin/ui": minor
---

`useAppForm` from `@underpin/ui/form` registers the fields and buttons for you. By default, `onDynamic` runs on submit and then on every change. You can retry after a server error without editing a field, or supply your own `validators.onSubmit` and `validationLogic`.

`withFieldGroup` and `withForm` from `@underpin/ui/form` let you reuse fields across forms or split one form into sections.

`AuthForm` from `@underpin/ui/auth-form` wraps your `form` and fields in an `AuthCard` with a `submitLabel` and inline submission errors. The optional `error` disappears on the first submit attempt. Pass `providers`, `secondaryAction`, `captcha` and `footer` to add your own controls and links.
