# Sketchmind

An infinite drawing canvas — in the spirit of tldraw / Excalidraw — whose
native file format is **LLM-friendly JSON**. Anything an LLM can describe as
structured output, Sketchmind can plot: boxes, arrows, splines, arbitrary SVG
paths, images, plain text, and **LaTeX math**. Import a diagram or photo and
annotate it with numbered markers and labels; ask an LLM to draw something
and watch it appear on the canvas **as it streams in**, not after a wait.

**[📖 Full documentation](docs/index.html)** — install, embed, JSON schema
reference, streaming API, keyboard shortcuts. Open it locally, or read on
below for the short version.

![Digestive system example](docs/example-digestive.svg)

*(Every image in this README is Sketchmind's own SVG export of a bundled
example — an LLM-generated (or hand-authored) JSON document in, a standalone
vector file out.)*

## Features

- **JSON in, drawing out.** Paste any LLM's JSON reply into the JSON panel (or
  just `Ctrl+V` onto the canvas) and it is rendered. Markdown fences and
  surrounding prose are stripped; common aliases (`rectangle`, `circle`,
  `color`, `w`/`h`, flat point arrays, `x1/y1/x2/y2`, …) are normalized;
  broken elements are skipped with warnings instead of failing the import.
- **Streams as the LLM does.** Elements are drawn the instant their JSON
  completes — no waiting for the whole reply before anything appears. Works
  both by feeding chunks to a JS API (`streamStart`/`streamChunk`/`streamEnd`)
  for your own LLM integration, and live in the JSON panel itself (check
  **Live draw**, or click **Simulate stream** to see it without an LLM at
  all). See [Streaming](#streaming).
- **Write LaTeX on the canvas.** Press `X`, click, type. Math is rendered to
  pure SVG with MathJax, with a live preview while editing. Any shape can also
  carry a centered label, optionally in LaTeX — ideal for flowchart nodes like
  `x > 0?` or graph nodes like `x_1`.
- **Any shape.** Beyond the built-ins (rect, ellipse, diamond, triangle, star,
  polygon, line, arrow, curve, arc), the `path` element accepts raw SVG path
  data, so arbitrarily complex figures are possible from JSON.
- **Image import & annotation.** Insert images via button, drag & drop, or
  clipboard paste, then draw and write over them with every tool — numbered
  markers, leader lines, callout text, whatever the diagram needs. See the
  digestive-system example above: an imported image with a marker + key
  overlay drawn entirely from JSON.
- **Full editor.** Select/move/resize/rotate with handles, multi-select and
  marquee, endpoint editing for lines/arrows, freehand pencil, eraser,
  undo/redo, copy/paste/duplicate, z-ordering, style panel, pan/zoom with
  zoom-to-fit, dot grid, autosave to the browser.
- **Round-trip.** The canvas *is* the JSON: the panel always shows the current
  document, and `Copy JSON` / `Save .json` give you the exact structure back —
  so an LLM can also be asked to *edit* an existing drawing.
- **Export** to PNG (2×) and standalone SVG. Because math is SVG paths (no
  webfonts, no `foreignObject`), exports are faithful in every browser.

## Quick start

```sh
npx sketchmind        # serves the app and opens it in your browser
```

No install, no build step. Or run it from a clone with no tooling at all:

```sh
git clone <this repo> && cd sketchmind
open index.html                 # or: npx http-server .
```

MathJax loads from the jsDelivr CDN by default. For fully offline use, vendor
it locally once:

```sh
node tools/vendor-mathjax.mjs   # puts MathJax into vendor/mathjax/ (gitignored)
```

### Using it as a component in another project

For dropping just the canvas into your own UI — call `draw(json)` and it
renders — install the package and use `embed/sketchmind-embed.js`. It's a
single dependency-free file (no React/Vue/anything required to *build* it),
so it works the same way whether your project is plain HTML or bundler-based:

```sh
npm install /path/to/sketchmind   # or, once published: npm install sketchmind
```

**Plain HTML / any framework, via a script tag:**
```html
<div id="canvas" style="width:600px; height:400px;"></div>
<script src="node_modules/sketchmind/embed/sketchmind-embed.js"></script>
<script>
  Sketchmind.draw({ elements: [{ type: "latex", x: 20, y: 20, latex: "E=mc^2" }] }, "#canvas");
</script>
```

**With a bundler (Webpack/Vite/Next/etc.), `import` or `require` both work:**
```js
import Sketchmind from "sketchmind";
Sketchmind.draw(json, "#canvas");
```

**React:**
```jsx
import { useEffect, useRef } from "react";
import Sketchmind from "sketchmind";

function DiagramCanvas({ json }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = Sketchmind.create(ref.current);
    canvas.draw(json);
    return () => canvas.destroy();
  }, [json]);
  return <div ref={ref} style={{ width: "100%", height: 400 }} />;
}
```

**Vue:**
```vue
<template><div ref="el" style="width:100%; height:400px;"></div></template>
<script setup>
import { onMounted, onUnmounted, ref, watch } from "vue";
import Sketchmind from "sketchmind";
const props = defineProps(["json"]);
const el = ref(null);
let canvas;
onMounted(() => { canvas = Sketchmind.create(el.value); canvas.draw(props.json); });
onUnmounted(() => canvas.destroy());
watch(() => props.json, (j) => canvas.draw(j));
</script>
```

The container needs an explicit width/height (from your own CSS/layout) —
the widget fills whatever you give it, auto-fitting the drawing on every
`draw()`. It ships with mouse-wheel zoom and drag-to-pan for viewing (pass
`{ interactive: false }` as a third argument to disable that); there's no
toolbar, sidebar, or JSON panel — just the drawing surface. Instance API:

| Call | Description |
|---|---|
| `Sketchmind.draw(json, target, options?)` | One-liner: creates an instance on first call, reuses it after. |
| `Sketchmind.create(target, options?)` | Returns an instance without drawing anything yet. |
| `instance.draw(json, mode?)` | `'replace'` (default) or `'append'`. |
| `instance.appendJSON(json)` | Shorthand for `draw(json, 'append')`. |
| `instance.streamStart()` / `.streamChunk(text)` / `.streamEnd()` | Same streaming session API as the main app — see [Streaming](#streaming). |
| `instance.getJSON()` / `.zoomToFit()` / `.clear()` / `.destroy()` | |

`target` is a CSS selector string or an element. `options`: `{ interactive, autoFit, background, mathjaxUrl }`.

Run `npm run build:embed` after changing `js/util.js`, `js/schema.js`,
`js/render.js`, or `embed/sketchmind-embed.src.js` to regenerate the bundle
(it's a plain concatenation — no bundler needed to produce it either).

**Want the whole app instead** (toolbar, JSON panel, LaTeX tool, image
import, the works)? Point an `<iframe>` at `index.html`, or copy the `css/`
and `js/` folders alongside your own page (`js/app.js` expects the element
IDs declared in `index.html`). Either way, talk to it through
`window.Sketchmind` — see [Programmatic API](#programmatic-api).

## The LLM workflow

1. In the **JSON** tab, click **Copy LLM prompt** and paste it into any LLM
   (Claude, ChatGPT, a local model, …) — or wire the same prompt into an API
   call with structured output.
2. Ask for a drawing: *"draw a free-body diagram of a block on an incline"*,
   *"diagram of a TCP handshake"*, *"label the parts of the digestive system
   on this image"*.
3. Paste the JSON reply into the panel and hit **Draw JSON** (replace) or
   **Add to canvas** (append) — or paste it directly onto the canvas, or
   stream it in as it's generated (below).
4. Refine by hand with the editor tools, or copy the JSON back to the LLM and
   ask for changes.

## Streaming

Waiting for a large diagram's *entire* JSON reply before drawing anything
feels slow. Sketchmind can instead draw each element the moment its JSON
completes, while the rest of the document is still arriving — the same idea
as streaming text token-by-token, applied to the canvas.

**See it without an LLM:** open the JSON tab and click **▶ Simulate stream** —
it types out a full example a few characters at a time, exactly like a
streamed LLM reply, with **Live draw** rendering each element as it
completes.

**Wire it to your own LLM call:**

```js
Sketchmind.streamStart();                 // clears the canvas, opens a session
for await (const chunk of llmResponseStream) {
  Sketchmind.streamChunk(chunk);          // draws newly-completed elements immediately
}
Sketchmind.streamEnd();                   // re-parses the full text once, authoritatively
```

- `streamStart(mode)` — `'replace'` (default) clears the canvas first;
  `'append'` adds onto what's already there.
- `streamChunk(text)` — feed it *any* size chunk, split anywhere (mid-string,
  mid-number, even mid-escape) — returns how many elements that chunk
  completed.
- `streamEnd(fullText)` — closes the session. In `'replace'` mode this
  re-parses the complete text once, so the final drawing is pixel-identical
  to a non-streamed `loadJSON()` even if the incremental pass approximated
  anything; pass the full text if you didn't already accumulate it yourself,
  otherwise Sketchmind remembers what you streamed. `'append'` mode has no
  finalize step — its elements are already exact.

The parser only understands the standard document shape described in
[SCHEMA.md](SCHEMA.md) — `{"background": ..., "elements": [ {...}, {...} ]}`
— and finds each `{...}` element object the instant its closing brace
arrives, regardless of what comes after it in the document.

The same engine also drives the JSON panel itself: with **Live draw** checked
(on by default), text that purely *grows* the box — the shape of both a real
LLM stream and someone typing — is drawn live. Editing in the middle,
pasting over existing text, or clearing the box falls back to the ordinary
**Draw JSON** / **Add to canvas** buttons untouched.

## Programmatic API

This is the **full app's** API (toolbar, undo stack, the works) — for the
standalone embeddable widget's API (`create`/`draw`/instance methods), see
[Using it as a component in another project](#using-it-as-a-component-in-another-project)
above. Available on `window.Sketchmind` once `index.html` has loaded:

```js
Sketchmind.loadJSON(objOrString, 'replace' | 'append');
Sketchmind.getJSON();     // current document
Sketchmind.getPrompt();   // the LLM system prompt
Sketchmind.zoomToFit();
Sketchmind.streamStart(mode);
Sketchmind.streamChunk(text);
Sketchmind.streamEnd(fullText);
Sketchmind.state;         // the live app state, for advanced/test use
```

The complete JSON format — every element type, every property, with examples
— is documented in [SCHEMA.md](SCHEMA.md).
Ready-made drawings live in [`examples/`](examples/) and in the app's
*Load an example…* menu, including the two below.

![Water cycle example](docs/example-watercycle.svg)

*A complex diagram drawn entirely from JSON — no imported image — showing
five processes with a numbered key, generated the same way any LLM output
would be.*

## Keyboard reference

| Keys | Action |
|---|---|
| `V` `H` `R` `O` `D` `L` `A` `P` `T` `X` `E` | select, hand, rect, ellipse, diamond, line, arrow, pencil, text, LaTeX, eraser |
| Space-drag / middle-drag | pan |
| `Ctrl`+wheel | zoom (wheel alone pans) |
| `Ctrl+Z` / `Ctrl+Shift+Z` | undo / redo |
| `Ctrl+C` / `Ctrl+V` / `Ctrl+D` | copy / paste / duplicate |
| `Del`, arrows (+`Shift`) | delete, nudge 1px (10px) |
| `[` / `]` | send backward / bring forward |
| `Ctrl+A` / `Esc` | select all / deselect |
| `Ctrl+1` / `Ctrl+0` | zoom to fit / reset view |
| `Shift` while drawing/resizing | square proportions / snap angles |
| Double-click text or math | edit it in place |

## Project layout

```
index.html          app shell (toolbar, canvas, side panels)
css/style.css        styling
js/util.js           geometry, SVG path transforms, misc helpers
js/schema.js         JSON schema, defaults, forgiving normalizer, stream parser, LLM prompt
js/render.js         element -> SVG renderer (MathJax SVG for LaTeX)
js/app.js            state, tools, interactions, panels, streaming, import/export
js/examples.js       built-in example documents
embed/sketchmind-embed.src.js  the embeddable widget's own code (Canvas class, create/draw API)
embed/sketchmind-embed.js      generated bundle: util+schema+render+the widget, one file — see `npm run build:embed`
examples/*.json      the same examples as plain files
docs/index.html      full illustrated documentation (open it directly, or see the link above)
docs/*.svg           SVG exports of the examples (made with the app itself)
tools/               vendor-mathjax.mjs, build-embed.mjs (offline MathJax setup / embed bundle build)
bin/cli.js           `npx sketchmind` static server + browser launcher
package.json         npm packaging (bin, files, metadata)
SCHEMA.md            full JSON format specification
```

Plain browser JavaScript throughout — no framework, no bundler, no
dependencies beyond MathJax (CDN by default, vendorable for offline use;
MathJax is Apache-2.0 licensed) and, for `npx sketchmind`, Node's own
built-ins (no npm dependencies at all).

## License

MIT — see [LICENSE](LICENSE).
