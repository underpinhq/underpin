type Property = string | [field: string, value: string]

type Extensions = Record<string, (RegExp[] | Property[])[]>

const NAME = "name"
const VERSION = "version"

// ua-parser-js 1.x tries these patterns first. Each pattern list precedes its capture
// fields and fixed values, so 1.x can recognize names it would otherwise miss.
export const extensions: Extensions = {
  browser: [
    [/\(ecosia (?:android|ios)@([\w.]+)/i],
    [VERSION, [NAME, "Ecosia"]],
    [/\bnorton\/([\w.]+)/i],
    [VERSION, [NAME, "Norton Private Browser"]],
    [/\bavira\/([\w.]+)/i],
    [VERSION, [NAME, "Avira Secure Browser"]],
    [/\bbrave chrome\/([\w.]+)/i],
    [VERSION, [NAME, "Brave"]],
    [/\bdooble\/([\w.]+)/i],
    [VERSION, [NAME, "Dooble"]],
    // Huawei uses HBPC on Windows.
    [/\bhbpc\/([\w.]+)/i],
    [VERSION, [NAME, "Huawei Browser"]],
  ],
  os: [
    // Some apps omit "CPU" and use dots in the iOS version.
    [/\biphone os ([\d.]+)(?=[;,)])/i],
    [VERSION, [NAME, "iOS"]],
    [/\bwatchos[ /]([\d.]+)/i],
    [VERSION, [NAME, "watchOS"]],
    [/\bwindows (xp|me|98|95)\b/i],
    [VERSION, [NAME, "Windows"]],
  ],
}
