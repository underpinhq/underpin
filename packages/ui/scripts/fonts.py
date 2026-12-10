# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools==4.68.0", "brotli==1.2.1"]
# ///
"""
Cuts the package's Inter from its source and writes the `@font-face` rules for it.

Run by hand from `packages/ui` with `uv run scripts/fonts.py`, then `bun run format` at the repo
root, which wraps the long `unicode-range` lists, and commit what they write. The build never
runs it.

A product's pages and events can be called anything, in any script Inter draws, so the package's
Inter keeps every character and every weight, split by script into the files in `src/fonts/`
with their faces in `src/fonts.css`. Highseat's `apps/web/index.html` preloads the Latin file by
its path.

Run it again when a component starts using an OpenType feature outside the lists below (a new
`font-feature-settings` or `font-variant-numeric` value), or when the source font is upgraded.
"""

import hashlib
import io
import pathlib
import sys
import urllib.request

from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

UI = pathlib.Path(__file__).resolve().parent.parent
CACHE_DIR = pathlib.Path.home() / ".cache/underpin-fonts"

GOOGLE_FONTS = "https://raw.githubusercontent.com/google/fonts"

# The features a browser turns on by itself for Latin text, plus `tnum` for `tabular-nums`.
SHAPING_FEATURES = [
    "ccmp", "locl", "rvrn", "rlig", "calt", "clig", "liga", "rclt", "curs",
    "kern", "dist", "mark", "mkmk", "abvm", "blwm", "tnum",
]

# Inter's alternates that `--font-sans--font-feature-settings` turns on: a one without its flag
# (`cv01`), a single-storey a (`cv11`) and round quotes and commas (`ss03`).
STYLE_FEATURES = ["cv01", "cv11", "ss03"]

# Fractions and proportional figures, which components set through `font-variant-numeric`.
NUMERIC_FEATURES = ["frac", "numr", "dnom", "pnum"]

# Every weight and optical size, one file per script, on the ranges the Google Fonts API serves
# Inter in. Ranges overlap where scripts share combining marks; the browser takes a character
# from the first face that holds it.
INTER = {
    "family": "Inter Variable",
    "slug": "inter",
    "url": f"{GOOGLE_FONTS}/e1d6480102fed30739fead0faee463101f892c8f/ofl/inter/Inter%5Bopsz,wght%5D.ttf",
    "sha256": "29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031",
    "license": f"{GOOGLE_FONTS}/e1d6480102fed30739fead0faee463101f892c8f/ofl/inter/OFL.txt",
    "format": "woff2-variations",
    "weight": "100 900",
}
SUBSETS = {
    "cyrillic-ext": "0460-052F,1C80-1C8A,20B4,2DE0-2DFF,A640-A69F,FE2E-FE2F",
    "cyrillic": "0301,0400-045F,0490-0491,04B0-04B1,2116",
    "greek-ext": "1F00-1FFF",
    "greek": "0370-0377,037A-037F,0384-038A,038C,038E-03A1,03A3-03FF",
    "vietnamese": (
        "0102-0103,0110-0111,0128-0129,0168-0169,01A0-01A1,01AF-01B0,0300-0301,0303-0304,"
        "0308-0309,0323,0329,1EA0-1EF9,20AB"
    ),
    "latin-ext": (
        "0100-02BA,02BD-02C5,02C7-02CC,02CE-02D7,02DD-02FF,0304,0308,0329,1D00-1DBF,1E00-1E9F,"
        "1EF2-1EFF,2020,20A0-20AB,20AD-20C0,2113,2C60-2C7F,A720-A7FF"
    ),
    "latin": (
        "0000-00FF,0131,0152-0153,02BB-02BC,02C6,02DA,02DC,0304,0308,0329,2000-206F,20AC,2122,"
        "2191,2193,2212,2215,FEFF,FFFD"
    ),
}

# Locations at which a subset's outlines are compared with its source, per axis.
CHECK_LOCATIONS = {"wght": [400, 500, 600, 700, 900], "opsz": [14, 22, 32]}


def fetch(url, sha256=None):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    path = CACHE_DIR / hashlib.sha256(url.encode()).hexdigest()
    if not path.exists():
        with urllib.request.urlopen(url) as response:
            path.write_bytes(response.read())
    data = path.read_bytes()
    if sha256 and hashlib.sha256(data).hexdigest() != sha256:
        path.unlink()
        sys.exit(f"{url}: sha256 is {hashlib.sha256(data).hexdigest()}, expected {sha256}")
    return data


def load(data):
    # Keeps the source's modification time, so two runs write the same bytes.
    return TTFont(io.BytesIO(data), recalcTimestamp=False)


def parse_ranges(text):
    codepoints = set()
    for part in text.split(","):
        start, _, end = part.partition("-")
        codepoints |= set(range(int(start, 16), int(end or start, 16) + 1))
    return codepoints


def build(source, unicodes, features):
    font = load(source)
    options = subset.Options()
    options.layout_features = features
    # Hinting stays. macOS ignores it, but on Linux a font without it is autohinted, which
    # widens Inter's text and moves line breaks.
    options.hinting = True
    options.desubroutinize = True
    options.notdef_outline = True
    # `STAT` stays, with the names it points at. Without it Safari's CoreText ignores the weight
    # axis and draws every weight of a variable font at its thinnest.
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    font.flavor = "woff2"
    buffer = io.BytesIO()
    font.save(buffer)
    return buffer.getvalue()


def get_features(font):
    tags = set()
    for table in ("GSUB", "GPOS"):
        if table in font and font[table].table.FeatureList:
            tags |= {record.FeatureTag for record in font[table].table.FeatureList.FeatureRecord}
    return tags


def get_outlines(font, location, codepoints):
    glyph_set = font.getGlyphSet(location=location or None)
    cmap = font.getBestCmap()
    outlines = {}
    for codepoint in codepoints:
        glyph = glyph_set[cmap[codepoint]]
        pen = DecomposingRecordingPen(glyph_set)
        glyph.draw(pen)
        points = [
            value for _, args in pen.value for point in args if isinstance(point, tuple) for value in point
        ]
        outlines[codepoint] = (glyph.width, points)
    return outlines


def check(spec, source, data, expected, features):
    """Fails on the quirks a subsetter can leave behind."""
    font = load(data)
    name = f"{spec['slug']} ({len(data)} B)"
    cmap = set(font.getBestCmap())
    if cmap != expected:
        sys.exit(f"{name}: holds {sorted(cmap ^ expected)} it should not, or lacks them")
    extra = get_features(font) - set(features)
    if extra:
        sys.exit(f"{name}: kept features {sorted(extra)}")
    original = load(source)
    dropped = [tag for tag in ("fpgm", "prep", "cvt ", "cvar", "gasp") if tag in original and tag not in font]
    if dropped:
        sys.exit(f"{name}: lost the hinting tables {dropped}")
    if "fvar" in font and "STAT" not in font:
        sys.exit(f"{name}: lost STAT, which Safari needs to vary the weight")
    # Advances and outlines match the source at every checked location, outlines within half a
    # unit, 1/4096 of the em.
    axes = {axis.axisTag: axis for axis in font["fvar"].axes} if "fvar" in font else {}
    locations = [{}]
    for tag, axis in axes.items():
        values = [value for value in CHECK_LOCATIONS[tag] if axis.minValue <= value <= axis.maxValue]
        locations = [{**location, tag: value} for location in locations for value in values]
    for location in locations:
        before = get_outlines(original, location, expected)
        after = get_outlines(font, location, expected)
        for codepoint in expected:
            (width_before, points_before), (width_after, points_after) = before[codepoint], after[codepoint]
            drift = max([abs(x - y) for x, y in zip(points_before, points_after)], default=0)
            # A font left variable interpolates its advances in floating point, so two equal
            # widths can differ in the last bits.
            moved = abs(width_before - width_after) > 1e-6
            if len(points_before) != len(points_after) or drift > 0.5 or moved:
                sys.exit(f"{name}: U+{codepoint:04X} at {location} differs from the source")


def format_unicode_range(codepoints):
    ranges = []
    for codepoint in sorted(codepoints):
        if ranges and ranges[-1][1] == codepoint - 1:
            ranges[-1][1] = codepoint
        else:
            ranges.append([codepoint, codepoint])
    return ", ".join(f"U+{start:X}" if start == end else f"U+{start:X}-{end:X}" for start, end in ranges)


def format_face(spec, path, codepoints):
    return "\n".join([
        "@font-face {",
        f'  font-family: "{spec["family"]}";',
        "  font-style: normal;",
        "  font-display: swap;",
        f"  font-weight: {spec['weight']};",
        f'  src: url("./{path}") format("{spec["format"]}");',
        f"  unicode-range: {format_unicode_range(codepoints)};",
        "}",
    ])


def read_source(spec):
    """The source font and its licence, after checking the licence lets a subset keep its name."""
    source = fetch(spec["url"], spec["sha256"])
    font = load(source)
    license_text = fetch(spec["license"])
    # The OFL declares a Reserved Font Name in its copyright line, before the licence text,
    # which defines the term too. A reserved name forbids a modified font from using it, so
    # the subset would have to be renamed inside the file. Inter declares none.
    notice = license_text.decode().split("This Font Software is licensed")[0]
    notice += " ".join(record.toUnicode() for record in font["name"].names if record.nameID == 0)
    if "reserved font name" in notice.lower():
        sys.exit(f"{spec['slug']}: declares a Reserved Font Name, rename it inside the subset")
    return source, font, license_text


def main():
    source, font, license_text = read_source(INTER)
    available = set(font.getBestCmap())
    features = SHAPING_FEATURES + STYLE_FEATURES + NUMERIC_FEATURES
    directory = UI / "src/fonts"
    directory.mkdir(parents=True, exist_ok=True)
    faces = []
    for name, ranges in SUBSETS.items():
        path = directory / f"{INTER['slug']}-{name}.woff2"
        codepoints = parse_ranges(ranges) & available
        data = build(source, codepoints, features)
        check(INTER, source, data, codepoints, features)
        path.write_bytes(data)
        faces.append(format_face(INTER, path.relative_to(UI / "src"), codepoints))
        print(f"{path.name:34} {len(data):>7} B  {len(codepoints):>4} characters")
    (directory / f"{INTER['slug']}-OFL.txt").write_bytes(license_text)
    header = [
        "Generated by `scripts/fonts.py` in this package, which says when to run it again. Edit the",
        "script, not this file. One file per script; the browser fetches a file only for a character in",
        "its `unicode-range`, and Highseat's `apps/web/index.html` preloads the Latin one.",
    ]
    comment = "\n".join(["/*", *[f" * {line}" for line in header], " */"])
    (UI / "src/fonts.css").write_text(comment + "\n\n" + "\n\n".join(faces) + "\n")


if __name__ == "__main__":
    main()
