/**
 * An id list for `aria-describedby` or `aria-labelledby`, skipping the parts that are not on
 * screen; `undefined` when none are, so the attribute is left off.
 */
export function formatIdList(...ids: (string | false | undefined)[]) {
  const shown = ids.filter(Boolean)
  return shown.length ? shown.join(" ") : undefined
}

/**
 * The props of a picture that stands for a name: a named image for a screen reader when it has a
 * `label`, otherwise hidden, since a name beside it already says the same.
 */
export function labelImage(label?: string) {
  return label
    ? ({ role: "img", "aria-label": label } as const)
    : ({ "aria-hidden": true } as const)
}
