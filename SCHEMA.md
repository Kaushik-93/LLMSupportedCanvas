# Sketchmind JSON Schema

This document specifies the JSON format [Sketchmind](README.md) draws. It is
designed to be **LLM-friendly**: ask any LLM to produce this JSON (the app's
**Copy LLM prompt** button gives you a ready-made prompt), paste the reply
into the JSON panel — or straight onto the canvas with `Ctrl+V`, or streamed
in chunk by chunk (see [Streaming](README.md#streaming)) — and it is plotted.

The importer is deliberately forgiving. Markdown code fences and surrounding
prose are stripped, common aliases are accepted (see [Aliases](#aliases)), and
unrecognizable elements are skipped with a warning instead of failing the whole
document.

## Document

```json
{
  "background": "#ffffff",
  "elements": [ ... ]
}
```

A bare JSON array of elements is also accepted, as are `shapes`, `objects`,
`items`, or `drawing` in place of `elements`.

**Coordinate system:** `x` grows right, `y` grows down, origin at the top-left.
Units are pixels at 100% zoom. The canvas is infinite; a working area of about
1200×800 is a good default for generated drawings.

## Common properties

Every element accepts these (all optional):

| Property      | Type    | Default     | Meaning |
|---------------|---------|-------------|---------|
| `id`          | string  | generated   | Unique id (duplicates are re-assigned) |
| `stroke`      | color   | `"#1e1e1e"` | Outline color; `"transparent"`/`"none"` to hide |
| `fill`        | color   | `"transparent"` | Fill color |
| `strokeWidth` | number  | `2`         | Outline width |
| `opacity`     | 0..1    | `1`         | Element opacity |
| `dash`        | string  | `"solid"`   | `"solid"`, `"dashed"`, `"dotted"`, or a dash array like `[8, 4]` |
| `angle`       | degrees | `0`         | Rotation around the element's center |
| `label`       | string  | —           | Short text drawn centered on the shape |
| `labelSize`   | number  | `16`        | Label font size |
| `labelColor`  | color   | `"#1e1e1e"` | Label color |
| `labelLatex`  | bool    | `false`     | Render the label as LaTeX |

Labels on lines/arrows are drawn just above the midpoint, which is handy for
flowchart edge labels ("yes"/"no").

## Element types

### Boxes

```json
{"type": "rect",     "x": 0, "y": 0, "width": 120, "height": 80, "rx": 8}
{"type": "ellipse",  "x": 0, "y": 0, "width": 100, "height": 60}
{"type": "diamond",  "x": 0, "y": 0, "width": 120, "height": 80}
{"type": "triangle", "x": 0, "y": 0, "width": 100, "height": 90}
{"type": "star",     "x": 0, "y": 0, "width": 100, "height": 100, "points": 5, "innerRatio": 0.5}
```

- `x`/`y` are the **top-left of the bounding box**.
- `rect.rx` is the corner radius.
- `ellipse` may instead be given as a circle: `{"cx": 100, "cy": 100, "r": 40}`
  or `{"cx", "cy", "rx", "ry"}`.
- `triangle` is isoceles with the apex on top.
- `star.points` is the spike count, `innerRatio` the inner/outer radius ratio.

### Lines and arrows

```json
{"type": "line",  "points": [[100, 100], [200, 150], [300, 100]]}
{"type": "arrow", "points": [[100, 100], [300, 200]],
 "startArrowhead": "none", "endArrowhead": "triangle", "curved": false}
{"type": "curve", "points": [[0, 0], [50, 80], [120, 20], [200, 60]]}
{"type": "freedraw", "points": [[...], ...]}
```

- `points` may be `[[x, y], ...]`, `[{"x": ..., "y": ...}, ...]`, or a flat
  `[x1, y1, x2, y2, ...]`. A two-point line may instead use
  `x1, y1, x2, y2` or `start`/`end`.
- Arrowheads: `"none"`, `"arrow"`, `"triangle"`, `"dot"`, `"bar"`.
- `arrow.curved: true` draws a smooth spline through the points.
- `curve` is a Catmull-Rom spline through the points; `freedraw` is a
  smoothed polyline (what the pencil tool produces).

### Filled outlines and arbitrary shapes

```json
{"type": "polygon", "points": [[100, 500], [600, 500], [600, 260]], "fill": "#f1e8d8"}
{"type": "path", "d": "M 0 0 C 20 40, 60 40, 80 0 Z", "fill": "#aed6f1"}
{"type": "arc", "cx": 100, "cy": 100, "radius": 50,
 "startAngle": 0, "endAngle": 135, "closed": false}
```

- `path.d` is standard **SVG path data** — use it for anything complex or
  organic. Set `fill` to shade a region (e.g. area under a curve).
- `arc` angles are in degrees; `0` points along +x and angles grow clockwise
  (because y points down). `closed: true` makes a pie wedge.

### Text and LaTeX

```json
{"type": "text", "x": 0, "y": 0, "text": "Hello\nworld", "fontSize": 20,
 "fill": "#1e1e1e", "align": "left", "bold": false, "italic": false}

{"type": "latex", "x": 0, "y": 0, "latex": "\\int_0^1 x^2\\,dx = \\tfrac{1}{3}",
 "fontSize": 20, "fill": "#1e1e1e", "displayMode": false}
```

- `x`/`y` are the **top-left** of the rendered block.
- LaTeX is rendered to pure SVG with MathJax, so it exports cleanly to both
  SVG and PNG. Remember to escape backslashes in JSON (`"\\frac{a}{b}"`).
- `displayMode: true` uses display-style layout (larger operators/limits).

### Images

```json
{"type": "image", "x": 0, "y": 0, "width": 300, "height": 200,
 "src": "data:image/png;base64,... or https://..."}
```

Images imported through the UI (button, drag & drop, or paste) are stored as
data URLs, so saved `.json` files are self-contained.

### Groups

```json
{"type": "group", "angle": 0, "children": [ ...elements ]}
```

Children use **absolute coordinates**; the group moves, scales, and rotates as
one unit.

## Aliases

The importer maps common LLM variations onto the canonical schema:

- **Types:** `rectangle`/`box`/`square` → `rect` · `circle`/`oval` → `ellipse`
  · `rhombus` → `diamond` · `poly` → `polygon` · `polyline`/`segment` → `line`
  · `connector`/`edge` → `arrow` · `spline`/`bezier` → `curve` ·
  `pencil`/`pen`/`draw`/`scribble` → `freedraw` ·
  `math`/`equation`/`tex`/`formula`/`katex` → `latex` ·
  `label`/`textbox`/`caption` → `text` · `img`/`picture`/`photo` → `image`.
  A missing `type` is inferred from the properties present.
- **Style:** `color` → `stroke` (or text color) · `strokeColor` → `stroke` ·
  `fillColor`/`background`/`backgroundColor` → `fill` ·
  `lineWidth`/`thickness` → `strokeWidth` · `strokeStyle`/`lineStyle` → `dash`
  · `rotation`/`rotate` → `angle`.
- **Geometry:** `w`/`h` → `width`/`height` · `left`/`top` → `x`/`y` ·
  `vertices`/`pts` → `points` · numbers given as strings are parsed.
- **Content:** `content`/`value` → `text` ·
  `tex`/`formula`/`math`/`equation` → `latex` · `href`/`url` → `image.src` ·
  `size` → `fontSize`.

## Prompting an LLM

The exact prompt the app copies to your clipboard lives in
[`js/schema.js`](js/schema.js) (`LLM_PROMPT`). The short version:

> Respond ONLY with a single JSON object
> `{"background": "#ffffff", "elements": [...]}`. Coordinates: x right,
> y down, origin top-left, ~1200×800 working area. *(then the element list
> above)*

Works well with structured-output / JSON modes; with plain chat models the
importer's fence-stripping usually copes with the extra prose.

## Streaming the JSON

Sketchmind can also draw elements as this JSON is *still arriving* — see
[Streaming](README.md#streaming) in the README for the API. The incremental
parser only understands the standard document shape at the top of this file:

```json
{ "background": "#ffffff", "elements": [ {...}, {...}, {...} ] }
```

(or `shapes`/`objects`/`items`/`drawing` in place of `elements`). It watches
for that key's array and, from there, emits each `{...}` element the instant
its closing brace arrives — it does not need the rest of the document (the
closing `]}`) to exist yet, and copes with a chunk boundary landing anywhere,
including inside a string or an escape sequence. `background` is picked up
early if it appears (as it usually does) before the elements array. Once the
full document is available, it is re-parsed once with the same forgiving
`normalizeDocument()` used everywhere else, so aliases, coercions, and
warnings all apply exactly as they would to a non-streamed reply — the
incremental pass is only ever a live preview.
