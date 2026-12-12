const DIGITS = "0123456789"
const LETTERS_AND_DIGITS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

// `crypto.getRandomValues` fills at most 65,536 bytes per call.
const MAX_RANDOM_BYTES = 65_536

/**
 * Use at most 256 characters. Reject the uneven tail of the byte range
 * so `byte % alphabet.length` gives each character the same probability.
 */
function getRandomCharacters(alphabet: string, length: number) {
  const target = Math.floor(length)
  const limit = 256 - (256 % alphabet.length)
  let result = ""

  while (result.length < target) {
    // A few percent of bytes are rejected, so ask for some spare ones.
    const size = Math.min(MAX_RANDOM_BYTES, Math.ceil((target - result.length) * 1.1) + 8)

    for (const byte of crypto.getRandomValues(new Uint8Array(size))) {
      if (byte >= limit) continue
      result += alphabet[byte % alphabet.length]
      if (result.length === target) break
    }
  }

  return result
}

/**
 * Generates tokens of equally likely letters and digits with `crypto.getRandomValues`.
 * Defaults to 16 characters.
 */
export function getRandomString(length = 16): string {
  return getRandomCharacters(LETTERS_AND_DIGITS, length)
}

/** Picks an integer between `min` and `max`, inclusive, using `Math.random`. */
export function getRandomNumber(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

/** Uses `crypto.getRandomValues` for one-time codes. Each digit is equally likely. */
export function getRandomDigits(length: number): string {
  return getRandomCharacters(DIGITS, length)
}

/** Returns `undefined` for an empty array. */
export function getRandomElement<T>(array: readonly T[]): T | undefined {
  return array[Math.floor(Math.random() * array.length)]
}
