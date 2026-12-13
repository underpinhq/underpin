"use client"

import { mergeProps } from "@base-ui/react/merge-props"
import { createFormHook, createFormHookContexts, revalidateLogic } from "@tanstack/react-form"
import {
  cloneElement,
  type ComponentProps,
  type ComponentType,
  lazy,
  type ReactElement,
  type ReactNode,
  Suspense,
  useId,
} from "react"
import { formatIdList } from "../lib/aria"
import { ChoiceLabel } from "../lib/choice-label"
import { descriptionClasses } from "../lib/classes"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { Callout, CalloutText } from "./callout"
import { CharacterCounter, type CharacterCounterProps } from "./character-counter"
import { Checkbox } from "./checkbox"
import type { DatePickerProps } from "./date-picker"
import { DatePickerTrigger } from "./date-picker-trigger"
import { DetailRow } from "./detail-row"
import { DisabledReason } from "./disabled-reason"
import { Input } from "./input"
import { Label } from "./label"
import { NumberInput } from "./number-input"
import { OtpInput } from "./otp-input"
import { RadioCard, RadioGroup } from "./radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./select"
import { Switch } from "./switch"
import { Textarea } from "./textarea"

/** Use these contexts with `createFormHook` to register custom components. */
export const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts()

/** Use `stack` for labels above controls and `rows` for labels beside them. */
export type FieldLayout = "stack" | "rows"

/**
 * Apply these props to the focusable control so it receives the field's label, messages and blur
 * handler.
 */
export interface FieldControlProps {
  id: string
  name: string
  "aria-describedby"?: string
  "aria-invalid"?: true
  "aria-required"?: true
  onBlur: () => void
}

// Standard Schema returns issue objects, while plain validators can return strings.
function errorMessage(error: unknown) {
  if (typeof error === "string") return error
  if (error && typeof error === "object" && "message" in error) return String(error.message)
  return
}

/** Returns the first validation error after the field has been touched. */
export function fieldError(meta: { isTouched: boolean; errors: unknown[] }) {
  if (!meta.isTouched) return
  return meta.errors.map(errorMessage).find(Boolean)
}

interface FieldMessageProps {
  id: string
  message: string | undefined
  className?: string
}

// aria-describedby reads the error on focus. A live region would announce every error at once.
function FieldMessage({ id, message, className }: FieldMessageProps) {
  if (!message) return null

  return (
    <p id={id} className={cn(descriptionClasses, "text-danger-ink", className)}>
      {message}
    </p>
  )
}

export type FieldCounterProps = Omit<CharacterCounterProps, "id" | "value">

export interface FieldProps {
  label: ReactNode
  description?: ReactNode
  isRequired?: boolean
  layout?: FieldLayout
  className?: string
  /** Use `sr-only` when the surrounding row already names the field. */
  labelClassName?: string
  trailing?: ReactNode
  /** Applies to the value column in the `rows` layout. */
  valueClassName?: string
  /**
   * Explains why the control is disabled. A render function must apply `DisabledReason` itself and
   * set `readOnly` on text fields.
   */
  disabledReason?: string
  /** Counts characters against a limit. Use a validator to enforce the limit. */
  counter?: FieldCounterProps
  /** Pass an element or a function that applies the supplied props to the focusable control. */
  children: ReactElement<FieldControlProps> | ((control: FieldControlProps) => ReactNode)
}

/**
 * Connects a control to its label, description and first validation error. In the default `stack`
 * layout, the error replaces the description.
 */
export function Field({
  label,
  description,
  isRequired,
  layout = "stack",
  className,
  labelClassName,
  valueClassName,
  trailing,
  disabledReason,
  counter,
  children,
}: FieldProps) {
  const field = useFieldContext()
  const id = useId()
  const descriptionId = `${id}-description`
  const messageId = `${id}-message`
  const counterId = `${id}-counter`
  const message = fieldError(field.state.meta)
  // Keep the description beside the label when an error appears under the control.
  const showsDescription = !!description && (layout === "rows" || !message)
  const countsOnLabel = !!counter && layout === "stack"

  const controlProps: FieldControlProps = {
    id,
    name: field.name,
    "aria-describedby": formatIdList(
      showsDescription && descriptionId,
      message && messageId,
      !!counter && counterId,
    ),
    "aria-invalid": message ? true : undefined,
    "aria-required": isRequired ? true : undefined,
    onBlur: field.handleBlur,
  }

  const control =
    typeof children === "function" ? (
      children(controlProps)
    ) : (
      <DisabledReason reason={disabledReason}>
        {cloneElement(
          children,
          mergeProps(controlProps, children.props, {
            "aria-describedby": formatIdList(
              controlProps["aria-describedby"],
              children.props["aria-describedby"],
            ),
          }),
        )}
      </DisabledReason>
    )

  const value: unknown = field.state.value
  let counterNode: ReactNode
  if (counter) {
    counterNode = (
      <CharacterCounter
        id={counterId}
        value={typeof value === "string" ? value : ""}
        {...counter}
        className={cn("ml-auto", counter.className)}
      />
    )
  }

  const hasLabelLine = !!trailing || countsOnLabel
  let labelNode = (
    <Label
      htmlFor={id}
      isRequired={isRequired}
      // Override the label's self-start to keep trailing content on its baseline.
      className={cn(hasLabelLine && "self-baseline", labelClassName)}
    >
      {label}
    </Label>
  )
  if (hasLabelLine) {
    labelNode = (
      <div className="flex items-baseline justify-between gap-2">
        {labelNode}
        <div className="flex shrink-0 items-baseline gap-2 text-control">
          {countsOnLabel && counterNode}
          {trailing}
        </div>
      </div>
    )
  }
  const messageNode = <FieldMessage id={messageId} message={message} />

  if (layout === "rows") {
    return (
      <DetailRow
        density="form"
        label={labelNode}
        description={description && <p id={descriptionId}>{description}</p>}
        className={className}
        valueClassName={valueClassName}
      >
        {control}
        {counterNode ? (
          <div className="flex items-start gap-3">
            {messageNode}
            {counterNode}
          </div>
        ) : (
          messageNode
        )}
      </DetailRow>
    )
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 has-disabled:[&_label]:cursor-default has-aria-disabled:[&_label]:cursor-default",
        className,
      )}
    >
      {labelNode}
      {control}
      {showsDescription && (
        <p id={descriptionId} className={descriptionClasses}>
          {description}
        </p>
      )}
      {messageNode}
    </div>
  )
}

type FrameProps = Omit<FieldProps, "children" | "counter">

type TextFrameProps = FrameProps & Pick<FieldProps, "counter">

function splitFrame<T extends TextFrameProps>({
  label,
  description,
  isRequired,
  layout,
  className,
  labelClassName,
  valueClassName,
  trailing,
  disabledReason,
  counter,
  ...control
}: T) {
  const frame = {
    label,
    description,
    isRequired,
    layout,
    className,
    labelClassName,
    valueClassName,
    trailing,
    disabledReason,
    counter,
  }
  return [frame, control] as const
}

type TextFieldProps = TextFrameProps &
  Omit<ComponentProps<typeof Input>, "value" | "onChange" | "id" | "name" | "className">

/** Binds a single line of text to a string field. */
export function TextField(props: TextFieldProps) {
  const [frame, control] = splitFrame(props)
  const field = useFieldContext<string>()

  return (
    <Field {...frame}>
      <Input
        {...control}
        value={field.state.value}
        readOnly={control.readOnly === true || !!frame.disabledReason}
        onChange={event => field.handleChange(event.target.value)}
      />
    </Field>
  )
}

type TextareaFieldProps = TextFrameProps &
  Omit<ComponentProps<typeof Textarea>, "value" | "onChange" | "id" | "name" | "className">

/** Binds multiline text to a string field. */
export function TextareaField(props: TextareaFieldProps) {
  const [frame, control] = splitFrame(props)
  const field = useFieldContext<string>()

  return (
    <Field {...frame}>
      <Textarea
        {...control}
        value={field.state.value}
        readOnly={control.readOnly === true || !!frame.disabledReason}
        onChange={event => field.handleChange(event.target.value)}
      />
    </Field>
  )
}

type NumberFieldProps = FrameProps &
  Omit<ComponentProps<typeof NumberInput>, "value" | "onValueChange" | "id" | "name" | "className">

/** Binds a numeric input to a number field. Use `nullable` to allow a null value. */
export function NumberField(props: NumberFieldProps) {
  const [frame, control] = splitFrame(props)
  const field = useFieldContext<number | null | undefined>()

  return (
    <Field {...frame}>
      <NumberInput
        {...control}
        value={field.state.value}
        readOnly={control.readOnly === true || !!frame.disabledReason}
        onValueChange={value => field.handleChange(value)}
      />
    </Field>
  )
}

type OtpFieldProps = FrameProps &
  Omit<ComponentProps<typeof OtpInput>, "value" | "onValueChange" | "id" | "name" | "className">

/** Binds a one-time code to a string field and prevents edits during submission. */
export function OtpField(props: OtpFieldProps) {
  const [frame, control] = splitFrame(props)
  const field = useFieldContext<string>()
  const form = useFormContext()

  return (
    <form.Subscribe selector={state => state.isSubmitting}>
      {isSubmitting => (
        <Field {...frame}>
          <OtpInput
            {...control}
            value={field.state.value}
            readOnly={control.readOnly === true || !!frame.disabledReason}
            isPending={control.isPending === true || isSubmitting}
            onValueChange={value => field.handleChange(value)}
          />
        </Field>
      )}
    </form.Subscribe>
  )
}

/** Groups related options under an optional heading. */
export interface SelectFieldGroup {
  label?: string
  items: Record<string, string>
}

interface SelectFieldProps extends FrameProps {
  /** Maps values to labels. Use `groups` to divide options into sections. */
  items?: Record<string, string>
  groups?: SelectFieldGroup[]
  /** Maps disabled values to the reasons shown beside them. */
  reasons?: Record<string, string>
  prefix?: (value: string) => ReactNode
  placeholder?: string
}

/** Binds a single selection to a string field. */
export function SelectField({
  items,
  groups,
  reasons,
  prefix,
  placeholder,
  ...frame
}: SelectFieldProps) {
  const field = useFieldContext<string>()
  const sections = groups ?? [{ items: items ?? {} }]
  const labels = Object.assign({}, ...sections.map(section => section.items))

  function item(value: string, label: string) {
    return (
      <SelectItem
        key={value}
        value={value}
        label={label}
        prefix={prefix?.(value)}
        disabledReason={reasons?.[value]}
      >
        {label}
      </SelectItem>
    )
  }

  return (
    <Field {...frame}>
      {({ onBlur, ...control }) => (
        <Select
          items={labels}
          value={field.state.value}
          readOnly={!!frame.disabledReason}
          // Ignore Base UI’s null value when the select has no empty option.
          onValueChange={value => value !== null && field.handleChange(value)}
          onOpenChange={open => !open && onBlur()}
        >
          <DisabledReason reason={frame.disabledReason}>
            <SelectTrigger {...control}>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
          </DisabledReason>
          <SelectContent>
            {sections.map((section, index) => (
              <SelectGroup key={index}>
                {index > 0 && <SelectSeparator />}
                {section.label && <SelectLabel>{section.label}</SelectLabel>}
                {Object.entries(section.items).map(([value, label]) => item(value, label))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  )
}

type DateFieldProps = FrameProps &
  Pick<DatePickerProps, "min" | "max" | "placeholder" | "formatDay" | "disabled" | "clearable">

// Load the calendar only on forms with a date field.
const DatePicker = lazy(() =>
  import("./date-picker").then(module => ({ default: module.DatePicker })),
)

/** Stores a date as a YYYY-MM-DD string. */
export function DateField({
  min,
  max,
  placeholder,
  formatDay,
  disabled = false,
  clearable,
  ...frame
}: DateFieldProps) {
  const field = useFieldContext<string>()

  return (
    <Field {...frame}>
      {({ name: _name, ...control }) => (
        // An inert trigger keeps its size and colour while the calendar loads.
        <Suspense
          fallback={
            <DatePickerTrigger
              value={field.state.value}
              aria-hidden
              placeholder={placeholder}
              formatDay={formatDay}
              disabled={disabled}
              inert
            />
          }
        >
          <DatePicker
            {...control}
            value={field.state.value}
            min={min}
            max={max}
            placeholder={placeholder}
            formatDay={formatDay}
            clearable={clearable}
            disabled={disabled}
            disabledReason={frame.disabledReason}
            onChange={value => field.handleChange(value)}
          />
        </Suspense>
      )}
    </Field>
  )
}

interface SwitchFieldProps {
  label: ReactNode
  description?: ReactNode
  className?: string
  /** Appears only while the switch is on. */
  children?: ReactNode
}

/**
 * Binds a switch to a boolean field. The label toggles the switch and links in the description
 * stay independent.
 */
export function SwitchField({ label, description, className, children }: SwitchFieldProps) {
  const field = useFieldContext<boolean>()
  const id = useId()
  const descriptionId = `${id}-description`
  const messageId = `${id}-message`
  const message = fieldError(field.state.meta)

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <label id={id} htmlFor={`${id}-switch`} className="cursor-pointer font-medium text-sm">
            {label}
          </label>
          {description && (
            <span id={descriptionId} className={descriptionClasses}>
              {description}
            </span>
          )}
          <FieldMessage id={messageId} message={message} />
        </div>

        <Switch
          id={`${id}-switch`}
          checked={field.state.value}
          aria-labelledby={id}
          aria-describedby={formatIdList(!!description && descriptionId, message && messageId)}
          aria-invalid={message ? true : undefined}
          className="mt-0.5 shrink-0"
          onCheckedChange={checked => field.handleChange(checked)}
          onBlur={field.handleBlur}
        />
      </div>

      {field.state.value && children}
    </div>
  )
}

interface CheckboxFieldProps {
  label: ReactNode
  description?: ReactNode
  className?: string
}

/** Binds a checkbox to a boolean field. Clicking the label toggles the checkbox. */
export function CheckboxField({ label, description, className }: CheckboxFieldProps) {
  const field = useFieldContext<boolean>()
  const id = useId()
  const descriptionId = `${id}-description`
  const messageId = `${id}-message`
  const message = fieldError(field.state.meta)

  return (
    <div className={cn("flex flex-col gap-0.5 self-start", className)}>
      <label htmlFor={`${id}-checkbox`} className="flex cursor-pointer items-start gap-2">
        <Checkbox
          id={`${id}-checkbox`}
          checked={field.state.value}
          aria-labelledby={id}
          aria-describedby={formatIdList(!!description && descriptionId, message && messageId)}
          aria-invalid={message ? true : undefined}
          className="mt-0.5"
          onCheckedChange={checked => field.handleChange(checked)}
          onBlur={field.handleBlur}
        />

        <ChoiceLabel descriptionId={descriptionId} description={description}>
          <span id={id} className="text-sm">
            {label}
          </span>
        </ChoiceLabel>
      </label>

      <FieldMessage id={messageId} message={message} className="pl-6" />
    </div>
  )
}

export interface CheckboxGroupOption {
  value: string
  label: ReactNode
  description?: ReactNode
  badge?: ReactNode
}

interface CheckboxGroupFieldProps {
  label: ReactNode
  description?: ReactNode
  options: CheckboxGroupOption[]
  className?: string
}

/** Stores selected values in option order, regardless of which checkbox was checked first. */
export function CheckboxGroupField({
  label,
  description,
  options,
  className,
}: CheckboxGroupFieldProps) {
  const field = useFieldContext<string[]>()
  const id = useId()
  const descriptionId = `${id}-description`
  const messageId = `${id}-message`
  const message = fieldError(field.state.meta)

  function toggle(value: string, checked: boolean) {
    const next = new Set(field.state.value)
    if (checked) next.add(value)
    else next.delete(value)
    field.handleChange(options.map(option => option.value).filter(option => next.has(option)))
  }

  return (
    // Keep the legend first so it names the group.
    <fieldset
      aria-describedby={formatIdList(!!description && descriptionId, message && messageId)}
      className={cn("min-w-0", className)}
    >
      <legend className="font-medium text-sm">{label}</legend>
      {description && (
        <p id={descriptionId} className={cn(descriptionClasses, "mt-0.5")}>
          {description}
        </p>
      )}

      <div className="mt-3 flex flex-col gap-3">
        {options.map(option => {
          const optionId = `${id}-${option.value}`

          return (
            <label
              key={option.value}
              htmlFor={`${optionId}-checkbox`}
              className="flex cursor-pointer items-start gap-2"
            >
              <Checkbox
                id={`${optionId}-checkbox`}
                checked={field.state.value.includes(option.value)}
                aria-labelledby={`${optionId}-label`}
                aria-describedby={option.description ? `${optionId}-description` : undefined}
                aria-invalid={message ? true : undefined}
                className="mt-0.5"
                onCheckedChange={checked => toggle(option.value, checked)}
                onBlur={field.handleBlur}
              />

              <ChoiceLabel
                descriptionId={`${optionId}-description`}
                description={option.description}
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <span id={`${optionId}-label`} className="text-sm">
                    {option.label}
                  </span>
                  {option.badge}
                </span>
              </ChoiceLabel>
            </label>
          )
        })}
      </div>

      <FieldMessage id={messageId} message={message} className="mt-3" />
    </fieldset>
  )
}

export interface RadioCardOption {
  value: string
  label: ReactNode
  description?: ReactNode
  badge?: ReactNode
  /** Explains why this option is disabled. */
  disabledReason?: string
}

interface RadioCardFieldProps {
  label: ReactNode
  description?: ReactNode
  options: RadioCardOption[]
  className?: string
  /** Disables all options and announces the reason when each receives focus. */
  disabledReason?: string
  /** Appears below the options. */
  children?: ReactNode
}

/** Selects one card and stores its string value. Use cards when each option needs a description. */
export function RadioCardField({
  label,
  description,
  options,
  className,
  disabledReason,
  children,
}: RadioCardFieldProps) {
  const field = useFieldContext<string>()
  const id = useId()
  const descriptionId = `${id}-description`
  const messageId = `${id}-message`
  const message = fieldError(field.state.meta)

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span id={id} className="font-medium text-sm">
          {label}
        </span>
        {description && (
          <span id={descriptionId} className={descriptionClasses}>
            {description}
          </span>
        )}
      </div>

      <RadioGroup
        value={field.state.value}
        readOnly={!!disabledReason}
        aria-labelledby={id}
        aria-describedby={formatIdList(!!description && descriptionId, message && messageId)}
        aria-invalid={message ? true : undefined}
        onValueChange={value => field.handleChange(value)}
      >
        {options.map(({ value, disabledReason: optionReason, ...option }) => (
          <RadioCard
            key={value}
            value={value}
            disabledReason={disabledReason ?? optionReason}
            onBlur={field.handleBlur}
            {...option}
          />
        ))}
      </RadioGroup>

      <FieldMessage id={messageId} message={message} />

      {children}
    </div>
  )
}

export interface SubmittableForm {
  AppForm: ComponentType<{ children?: ReactNode }>
  validate: (cause: "submit") => unknown
  handleSubmit: () => Promise<void>
}

interface FormProps extends Omit<ComponentProps<"form">, "onSubmit"> {
  form: SubmittableForm
}

// An invalid group may delegate focus to its selected control.
function findInvalidControl(form: HTMLFormElement) {
  const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]')
  if (!invalid) return
  if (invalid.tabIndex >= 0) return invalid
  return invalid.querySelector<HTMLElement>('[tabindex="0"]') ?? undefined
}

/**
 * Submits a TanStack form and focuses the first invalid control. Form validators supply the
 * messages.
 */
export function Form({ form: { AppForm, validate, handleSubmit }, ...props }: FormProps) {
  return (
    <AppForm>
      <form
        noValidate
        {...props}
        onSubmit={event => {
          event.preventDefault()
          event.stopPropagation()
          const element = event.currentTarget
          // handleSubmit skips schema validation while other errors remain, hiding new field errors.
          void Promise.resolve(validate("submit"))
            .then(() => handleSubmit())
            .then(() => findInvalidControl(element)?.focus())
        }}
      />
    </AppForm>
  )
}

/** A submit button that shows the form's pending state. */
export function SubmitButton({ isPending = false, ...props }: ComponentProps<typeof Button>) {
  const form = useFormContext()

  return (
    <form.Subscribe selector={state => state.isSubmitting}>
      {isSubmitting => <Button type="submit" isPending={isPending || isSubmitting} {...props} />}
    </form.Subscribe>
  )
}

interface SaveChangesButtonProps extends Omit<ComponentProps<typeof Button>, "disabled"> {
  unchangedReason?: string
}

/** Keeps the submit button disabled until a field differs from its default value. */
export function SaveChangesButton({
  unchangedReason = "No changes to save.",
  children = "Save changes",
  ...props
}: SaveChangesButtonProps) {
  const form = useFormContext()

  return (
    <form.Subscribe selector={state => state.isDefaultValue}>
      {unchanged => (
        <DisabledReason reason={unchanged ? unchangedReason : undefined}>
          <SubmitButton disabled={unchanged} {...props}>
            {children}
          </SubmitButton>
        </DisabledReason>
      )}
    </form.Subscribe>
  )
}

interface FormErrorProps {
  className?: string
}

/** Shows the last submission error for the whole form. */
export function FormError({ className }: FormErrorProps) {
  const form = useFormContext()

  return (
    <form.Subscribe selector={state => errorMessage(state.errorMap.onSubmit)}>
      {message =>
        message ? (
          <Callout tone="danger" live="assertive" className={className}>
            <CalloutText>{message}</CalloutText>
          </Callout>
        ) : null
      }
    </form.Subscribe>
  )
}

/** Register these fields and `formComponents` with `createFormHook`. */
export const fieldComponents = {
  Field,
  TextField,
  TextareaField,
  NumberField,
  OtpField,
  SelectField,
  DateField,
  SwitchField,
  CheckboxField,
  CheckboxGroupField,
  RadioCardField,
}
export const formComponents = { SubmitButton, SaveChangesButton, FormError }

type AppFormHook = ReturnType<typeof createFormHook<typeof fieldComponents, typeof formComponents>>

const formHook: AppFormHook = /* @__PURE__ */ createFormHook({
  fieldContext,
  formContext,
  fieldComponents,
  formComponents,
})

/**
 * Registers all fields and form actions. By default, `validators.onDynamic` runs on submit,
 * then on every change. Pass `validationLogic` to change the timing.
 */
// oxlint-disable-next-line func-style -- Keep TanStack's inferred validator and submit types.
export const useAppForm: AppFormHook["useAppForm"] = options =>
  formHook.useAppForm({
    validationLogic: revalidateLogic(),
    ...options,
    // A submit validator clears stale server errors on retry. TanStack infers the validator
    // type from the caller alone, so it cannot see the fallback when the caller omits one.
    validators: { onSubmit: () => undefined, ...options.validators } as typeof options.validators,
  })

/** Reuses fields across forms. Map the group's names to each form's values with `fields`. */
export const withFieldGroup: AppFormHook["withFieldGroup"] = formHook.withFieldGroup

/** Splits a form into components that share the same values and field names. */
export const withForm: AppFormHook["withForm"] = formHook.withForm
