import { expect, test } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import { ViewPicker } from "../components/composites/view-picker"
import { Checkbox } from "../components/primitives/checkbox"
import { Radio, RadioCard, RadioGroup } from "../components/primitives/radio-group"
import { Switch } from "../components/primitives/switch"

test("server rendering resolves state classes just like literal classes", () => {
  function controls(dynamic: boolean) {
    return renderToStaticMarkup(
      <>
        <Checkbox
          indeterminate
          disabled
          className={
            dynamic
              ? ({ indeterminate, disabled }) => (indeterminate && disabled ? "size-6" : undefined)
              : "size-6"
          }
        />
        <Switch
          defaultChecked
          className={dynamic ? ({ checked }) => (checked ? "w-12" : undefined) : "w-12"}
        />
        <RadioGroup
          defaultValue="a"
          disabled
          className={dynamic ? ({ disabled }) => (disabled ? "gap-4" : undefined) : "gap-4"}
        >
          <Radio
            value="a"
            className={
              dynamic
                ? ({ checked, disabled }) => (checked && disabled ? "size-5" : undefined)
                : "size-5"
            }
          />
          <Radio
            value="b"
            className={dynamic ? ({ checked }) => (checked ? "size-5" : undefined) : undefined}
          />
        </RadioGroup>
      </>,
    )
  }
  expect(controls(true)).toBe(controls(false))
})

test("server rendering puts the checked radio card class on the label", () => {
  const html = renderToStaticMarkup(
    <RadioGroup defaultValue="a">
      <RadioCard
        value="a"
        label="Annual"
        className={({ checked }) => (checked ? "gap-4" : undefined)}
      />
    </RadioGroup>,
  )
  expect(html).toMatch(/<label [^>]*class="[^"]*gap-4/)
})

test("ViewPicker preserves the caller's overrides through SegmentedControl", () => {
  const html = renderToStaticMarkup(
    <ViewPicker
      disabled
      value="all"
      defaultValue="all"
      options={[{ value: "all", label: "All" }]}
      onChange={() => {}}
      className={({ disabled }) => (disabled ? "max-w-40 shadow-none" : undefined)}
    />,
  )
  expect(html).toContain("max-w-40")
  expect(html).not.toContain("max-w-full")
  expect(html).toContain("shadow-none")
  expect(html).not.toContain("shadow-well")
})
