# LLM Supported Canvas

An infinite drawing canvas — in the spirit of tldraw / Excalidraw — whose
native file format is **LLM-friendly JSON**. Anything an LLM can describe as
structured output, the canvas can plot: boxes, arrows, splines, arbitrary SVG
paths, images, plain text, and **LaTeX math**.

![Physics example](docs/example-physics.svg)

*(Both images in this README are the app's own SVG exports of the bundled
examples — an LLM-generated JSON document in, a standalone vector file out.)*

## Features

- **JSON in, drawing out.** Paste any LLM's JSON reply into the JSON panel (or
  just `Ctrl+V` onto the canvas) and it is rendered. Markdown fences and
  surrounding prose are stripped; common aliases (`rectangle`, `circle`,
  `color`, `w`/`h`, flat point arrays, `x1/y1/x2/y2`, …) are normalized;
  broken elements are skipped with warnings instead of failing the import.
- **Write LaTeX on the canvas.** Press `X`, click, type. Math is rendered to
  pure SVG with MathJax, with a live preview while editing. Any shape can also carry a centered label, optionally in LaTeX —
  ideal for flowchart nodes like `x > 0?` or graph nodes like `x_1`.
- **Any shape.** Beyond the built-ins (rect, ellipse, diamond, triangle, star,
  polygon, line, arrow, curve, arc), the `path` element accepts raw SVG path
  data, so arbitrarily complex figures are possible from JSON.
- **Image import & annotation.** Insert images via button, drag & drop, or
  clipboard paste, then draw and write over them with every tool. Images are
  stored as data URLs, so saved `.json` files remain self-contained.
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

No build step, no dependencies to install:

```sh
# either just open index.html in a browser, or serve the folder:
npx http-server .    # then open http://localhost:8080
```

MathJax loads from the jsDelivr CDN by default. For fully offline use, vendor
it locally once:

```sh
node tools/vendor-mathjax.mjs   # puts MathJax into vendor/mathjax/ (gitignored)
```

## The LLM workflow

1. In the **JSON** tab, click **Copy LLM prompt** and paste it into any LLM
   (Claude, ChatGPT, a local model, …) — or wire the same prompt into an API
   call with structured output.
2. Ask for a drawing: *"draw a free-body diagram of a block on an incline"*,
   *"diagram of a TCP handshake"*, *"plot the area under a parabola with the
   integral annotated"*.
3. Paste the JSON reply into the panel and hit **Draw JSON** (replace) or
   **Add to canvas** (append) — or paste it directly onto the canvas.
4. Refine by hand with the editor tools, or copy the JSON back to the LLM and
   ask for changes.

Programmatic access is available on `window.LLMCanvas`:

```js
LLMCanvas.loadJSON(objOrString, 'replace' | 'append');
LLMCanvas.getJSON();     // current document
LLMCanvas.getPrompt();   // the LLM system prompt
```

The complete JSON format is documented in [SCHEMA.md](SCHEMA.md).
Ready-made drawings live in [`examples/`](examples/) and in the app's
*Load an example…* menu.

![Flowchart example](docs/example-flowchart.svg)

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
css/style.css       styling
js/util.js          geometry, SVG path transforms, misc helpers
js/schema.js        JSON schema, defaults, forgiving normalizer, LLM prompt
js/render.js        element -> SVG renderer (MathJax SVG for LaTeX)
js/app.js           state, tools, interactions, panels, import/export
js/examples.js      built-in example documents
examples/*.json     the same examples as plain files
docs/*.svg          SVG exports of the examples (made with the app itself)
tools/              vendor-mathjax.mjs (optional offline MathJax setup)
SCHEMA.md           full JSON format specification
```

Plain browser JavaScript throughout — no framework, no bundler, no
dependencies beyond MathJax (CDN by default, vendorable for offline use;
MathJax is Apache-2.0 licensed).
