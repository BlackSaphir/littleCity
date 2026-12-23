---
date: 2026-12-23T12:13:17+00:00
git_commit: "none (not a git repository)"
branch: "none (not a git repository)"
topic: "How do Canvas 2D, PixiJS, Phaser and plain CSS/SVG compare for rendering a clickable pixel-art city in the browser?"
tags: [research, web-research, rendering, canvas-2d, pixijs, phaser, svg, css, pixel-art, hit-testing]
status: complete
---

# Research: Rendering options for a clickable pixel-art city

## Research Question

How do Canvas 2D, PixiJS, Phaser and plain CSS/SVG compare for rendering a clickable pixel-art city in the browser?

## Scope and evidence

This is web research. The `littleCity` directory was empty, so there is no existing code to relate it to. As the city's size, projection (flat or isometric) and amount of animation are not specified, the document describes trade-offs and makes no recommendation.

Evidence labels:

- **[doc]**: official documentation, specification or library source
- **[measured]**: measured for this document on 2026-12-23
- **[benchmark]**: third-party benchmark, with its limits noted
- **[inference]**: conclusion drawn from the other evidence, not stated by a source

## Summary

All four can show a crisp, clickable pixel-art city. They differ mainly in who does the work of clicking, camera, accessibility and redrawing.

| | Canvas 2D | PixiJS 8.24.0 | Phaser 4.3.0 | CSS / SVG |
|---|---|---|---|---|
| What it is | Browser drawing API | Rendering library with scene graph | Full game framework | Browser DOM |
| Added JS, gzipped [measured] | 0 | ~182 KB minimal app; 257 KB full build | 408 KB full build | 0 |
| Draws with | Canvas 2D | WebGL by default; WebGPU and Canvas experimental | WebGL; Canvas deprecated | Browser layout and paint |
| Crisp pixels | CSS `image-rendering` plus integer drawing | `scaleMode: 'nearest'` | `pixelArt` / `smoothPixelArt` config | CSS `image-rendering` |
| Click on a building | You write it | Built-in events, bounds or custom `hitArea` | Built-in, including per-pixel alpha test | Native DOM events, box-shaped by default |
| Isometric picking | You write the maths | You write the maths | Built into tilemaps | One element per tile, or your own maths |
| Camera pan/zoom | You write it | Move/scale a container | Built-in camera | CSS transform or SVG `viewBox` |
| Keyboard / screen reader | Parallel DOM needed | Opt-in DOM overlay module | No built-in equivalent found in the docs checked | Native with semantic elements |
| Scaling limit | Main-thread draw calls | Highest of the four, along with Phaser | Same class as PixiJS | Number of DOM nodes, especially animated ones |

Three findings matter most for this use case:

1. **Transparent corners are the main clicking problem.** Building sprites have transparent areas that overlap neighbours. SVG images, and PixiJS sprites by default, are hit-tested on a rectangle. Only Phaser has a ready-made per-pixel option, and its docs advise using it for a few objects only.
2. **Published benchmarks do not show a performance need for WebGL at small scale.** In the one academic comparison found, SVG held about 60 FPS up to roughly 8,000 graphical elements. The benchmarks are not pixel-art cities, however.
3. **Non-integer scaling breaks pixel art in every option.** This includes browser zoom and fractional `devicePixelRatio`. No library removes the problem.

## Detailed Findings

### 1. Versions and size

| Package | Version | Raw minified | Gzipped |
|---|---|---|---|
| `pixi.min.js` (full) | 8.24.0 | 919,821 B | 257,393 B |
| PixiJS minimal app, WebGL path | 8.24.0 | 599,314 B | 181,737 B |
| `phaser.min.js` (full) | 4.3.0 | 1,561,258 B | 408,465 B |
| `phaser-arcade-physics.min.js` | 4.3.0 | 1,450,303 B | not measured |

[measured] Files came from [unpkg PixiJS](https://unpkg.com/pixi.js@8.24.0/dist/pixi.min.js) and [unpkg Phaser](https://unpkg.com/phaser@4.3.0/dist/phaser.min.js), compressed with `gzip -9`. The minimal app used `Application`, `Sprite`, `Assets` and `Container`, bundled by esbuild with code splitting. Its gzip figure is the sum of the separately compressed chunks loaded for WebGL. A custom Phaser build was not measured.

- Both libraries are MIT licensed [measured, npm registry metadata].
- Phaser 4.3.0 is dated 10 December 2026 and includes breaking changes ([changelog](https://github.com/phaserjs/phaser/blob/master/changelog/v4/4.3/CHANGELOG-v4.3.0.md)) [doc].
- Phaser 4 replaced the whole v3 WebGL renderer ([migration guide](https://github.com/phaserjs/phaser/blob/master/changelog/v4/4.0/MIGRATION-GUIDE.md)) [doc]. Many older tutorials therefore describe v3 behaviour [inference].

### 2. Pixel-art crispness

**Shared rule.** `image-rendering: pixelated` keeps hard edges when scaling up, for both `<img>` and `<canvas>`. If CSS pixels do not align with device pixels, some art pixels appear larger than others. MDN shows this at 110% browser zoom ([MDN: Crisp pixel art look](https://developer.mozilla.org/en-US/docs/Games/Techniques/Crisp_pixel_art_look)) [doc].

**Canvas 2D**
- MDN's method is a low-resolution canvas, enlarged with CSS and `image-rendering: pixelated` ([same guide](https://developer.mozilla.org/en-US/docs/Games/Techniques/Crisp_pixel_art_look)) [doc].
- Images drawn inside the canvas must also use integer multiples, otherwise they blur [doc, same guide].
- `imageSmoothingEnabled` defaults to `true` and controls smoothing of scaled images ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/imageSmoothingEnabled)) [doc].

**PixiJS**
- Texture sources have a `scaleMode`, with `'nearest'` and `'linear'` among its values ([textures guide](https://pixijs.com/8.x/guides/components/textures)) [doc].

**Phaser**
- `pixelArt: true` turns antialiasing off and `roundPixels` on. The guide says to avoid scaling, rotating and zooming in this mode ([Pixel Art Guide](https://cdn.jsdelivr.net/npm/phaser@4.3.0/docs/Phaser%204%20Pixel%20Art%20Guide/Phaser%204%20Pixel%20Art%20Guide.md)) [doc].
- `smoothPixelArt: true` is meant for scaled-up or rotated objects made of big pixels [doc, same guide].
- `roundPixels` on its own now defaults to `false`; it was `true` in v3 ([migration guide](https://github.com/phaserjs/phaser/blob/master/changelog/v4/4.0/MIGRATION-GUIDE.md)) [doc].

**CSS / SVG**
- The same CSS property applies to `<img>` and backgrounds, and SVG has a matching `image-rendering` attribute ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/image-rendering)) [doc].

### 3. Clicking on buildings

```
   Sprite box               What the user sees
  +-----------+
  |    /\     |   Corners are transparent, but still inside
  |   /  \    |   the box. In a dense city they overlap the
  |  |    |   |   neighbouring buildings.
  |   \  /    |
  +----\/-----+
```

**Canvas 2D: nothing built in**

A canvas is just a bitmap with no information about drawn objects ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas)) [doc]. The usual techniques are:

| Technique | How it works | Fits |
|---|---|---|
| Grid maths | Convert the pointer position to a tile coordinate | Ground tiles, regular plots |
| [`isPointInPath()`](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/isPointInPath) | Test a point against an outline | Buildings with simple outlines |
| Colour picking | Draw each object in a unique colour on a hidden canvas and read one pixel | Irregular, overlapping sprites ([forum description](https://gamedev.net/forums/topic/631902-canvas-hit-detection/4984894/)) |

For an isometric grid with tile width `w` and height `h`, with `px, py` measured from the top corner of tile (0,0):

```
tileX = floor( (px / (w/2) + py / (h/2)) / 2 )
tileY = floor( (py / (h/2) - px / (w/2)) / 2 )
```

This is the form used in Phaser's own [`IsometricWorldToTileXY.js`](https://unpkg.com/phaser@4.3.0/src/tilemaps/components/IsometricWorldToTileXY.js) [doc]. It finds the ground tile, not a tall building that visually covers the tile behind it [inference].

**PixiJS** ([events guide](https://pixijs.com/8.x/guides/components/events)) [doc]
- Set `eventMode = 'static'` and listen for `pointertap`. Events bubble as in the DOM.
- The top-most interactive object under the pointer is chosen.
- Testing is bounds-based unless `hitArea` is set. That can be a rectangle, circle, polygon or any object with a `contains(x, y)` function, so an alpha lookup can be added by hand.
- `eventMode = 'none'` skips an object and its children.

**Phaser** ([input documentation shipped with 4.3.0](https://unpkg.com/phaser@4.3.0/skills/input-keyboard-mouse-touch/SKILL.md)) [doc]
- `setInteractive()` uses the frame size by default and accepts custom shapes.
- `setInteractive({ pixelPerfect: true })` tests alpha. It reads texture pixels on every test, so the docs say to "keep it for a few objects".
- Only the top object receives the event by default.
- Isometric tilemaps support `getTileAtWorldXY` and `getIsoTileAtWorldXY`, the latter choosing between a tile's top face and base ([tilemap documentation](https://unpkg.com/phaser@4.3.0/skills/tilemaps/SKILL.md)).
- An often-cited isometric picking bug, [#5781](https://github.com/phaserjs/phaser/issues/5781), was closed as completed in November 2022.

**CSS / SVG**
- Each building can be an element with normal `click`, `:hover` and `:focus` behaviour.
- For raster images in SVG, hit-testing covers the whole image rectangle ([SVG 2, section 15.6](https://www.w3.org/TR/SVG2/interact.html)) [doc]. Transparent pixels therefore still catch clicks.
- Clipped-away areas must not capture pointer events [doc, same specification], so `clip-path` can restrict the clickable shape.
- An alternative is `pointer-events: none` on the artwork, with an invisible SVG polygon above it. `pointer-events: fill` makes a shape clickable whatever its fill value ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/pointer-events)) [doc; combination is inference].

### 4. Performance

No benchmark was found that compares all four with the same pixel-art scene. The available numbers measure different things and cannot be combined into one ranking.

| Source | Test | Result | Limits |
|---|---|---|---|
| [Horak et al., IEEE VIS 2018](https://mt.inf.tu-dresden.de/cnt/uploads/Horak-2018-Graph-Performance-Poster.pdf) | Large node graphs during interaction | Losses above 400 nodes (~8,000 elements). SVG and Canvas about equal. WebGL (PixiJS) faster, near-constant without text | 2018 browsers; graphs, not sprites |
| [Chapparam](https://dev.to/jaya_chapparam/svg-renders-telemetry-at-60fps-we-use-canvas-anyway-and-here-is-the-measured-reason-15gc) | 200 widgets, all changing every frame | All 60 FPS. Work per frame: Canvas 1.07 ms, direct SVG 5.18 ms, SVG via React 10.51 ms | One machine; vector widgets |
| Same, 6x CPU throttle | 200 widgets | Canvas 60 FPS, direct SVG 18.8, SVG via React 11.6 | As above |
| [js-game-rendering-benchmark](https://github.com/Shirajuki/js-game-rendering-benchmark) | 10,000 moving sprites | PixiJS 47 FPS, Phaser 43 | Edge 109 (Phaser 3 era), one laptop |

What the sources support:

- Constant animation costs more in SVG than in Canvas, and updating through React adds further cost [benchmark].
- PixiJS and Phaser were close to each other [benchmark]. The Phaser figure predates the version 4 renderer.
- A mostly static city is a much lighter load than any of these tests [inference].

Documented ways to reduce work:

- **Canvas 2D:** pre-render repeated objects, stack several canvases so static layers are not redrawn, and use integer coordinates ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)) [doc].
- **PixiJS:** use spritesheets, group similar object types, and set simple hit areas. Culling is off by default ([performance tips](https://pixijs.com/8.x/guides/concepts/performance-tips)) [doc].
- **Phaser:** the fast `TilemapGPULayer` handles **orthogonal maps only**. Isometric maps use the CPU-side `TilemapLayer` ([tilemap documentation](https://unpkg.com/phaser@4.3.0/skills/tilemaps/SKILL.md)) [doc].

### 5. Accessibility

- **Canvas 2D:** content is not exposed to assistive technology. MDN says to generally avoid canvas in an accessible site ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas)). The HTML standard describes mapping each interactive region one-to-one to a focusable element in the fallback content ([WHATWG](https://html.spec.whatwg.org/multipage/canvas.html)) [doc].
- **PixiJS:** importing `pixi.js/accessibility` overlays invisible DOM elements that support Tab, titles and hints. It is opt-in ([guide](https://pixijs.com/8.x/guides/components/accessibility)) [doc].
- **Phaser:** no equivalent was found in the 4.3 input, configuration and tilemap documentation. This was not an exhaustive search.
- **CSS / SVG:** `<button>` and `<a>` elements bring native focus and keyboard activation. SVG uses the same focus model as HTML ([SVG 2](https://www.w3.org/TR/SVG2/interact.html)) [doc].

### 6. Renderer stability

- **PixiJS** recommends WebGL for production. WebGPU and Canvas are both marked experimental ([renderers guide](https://pixijs.com/8.x/guides/components/renderers)). The Canvas fallback returned in [8.16.0](https://pixijs.com/blog/8.16.0), February 2026 [doc].
- **Phaser** treats its Canvas renderer as deprecated and recommends WebGL for new projects ([migration guide](https://github.com/phaserjs/phaser/blob/master/changelog/v4/4.0/MIGRATION-GUIDE.md)) [doc].
- **Canvas 2D and CSS/SVG** are browser standards with no library version to migrate.

### 7. What each option leaves to the developer

| Need | Canvas 2D | PixiJS | Phaser | CSS / SVG |
|---|---|---|---|---|
| Redraw after changes | Manual | Automatic | Automatic | Automatic |
| Depth order of buildings | Sort before drawing | Child order or `zIndex` | `setDepth` | DOM order or `z-index` |
| Sprite animation | Manual | `AnimatedSprite` | Animation system | CSS `steps()` |
| Map-editor import (Tiled) | Manual | Not in core | Built-in | Manual |
| Sound, physics, scenes | Manual | Not in core | Built-in | Manual |
| Text panels and forms | HTML beside the canvas | HTML beside the canvas | HTML beside the canvas, or `this.add.dom()` | Same DOM |

The Tiled and `add.dom()` entries come from the Phaser 4.3 documentation cited above. The other entries are general knowledge of the APIs and were not individually checked.

## How the trade-offs line up with city types

This is descriptive, not a recommendation [inference].

| City characteristics | Properties that become relevant |
|---|---|
| Tens to a few hundred mostly static buildings | DOM node count stays low; native clicks, focus and links carry the most weight |
| Medium city with some animation, no dependencies wanted | Canvas 2D layering; picking and accessibility are your own code |
| Thousands of moving sprites, effects, smooth zoom | GPU batching in PixiJS or Phaser |
| Growing into a game with tilemaps, sound and scenes | Phaser's built-in systems versus its larger download |

The options can also be combined, for example a canvas city with HTML panels. Horak et al. name keeping two scenes synchronised as the challenge of mixed approaches.

## Open Questions

- Is the city flat or isometric, and how many buildings and moving objects will it have?
- Are zoom levels limited to whole numbers?
- Which devices must it support, and are keyboard and screen-reader access required?
- How do the options perform with the real artwork? No published benchmark answers this.
- How small does a custom Phaser 4 build get? This was not measured.

## Follow-up Research 2026-12-23

**Constraints from the user:** isometric, at most 10 buildings, fixed zoom steps, fixed camera angle. The only moving things are some humans walking around on their own (assumed not clickable).

This section narrows the comparison using the evidence above; no new sources were consulted. All conclusions are [inference].

**Result: plain CSS/SVG fits best, with Canvas 2D as the runner-up.**

| Constraint | Effect on the comparison |
|---|---|
| Max 10 buildings | Far below the element counts where the cited benchmarks lose frames. GPU batching has no visible benefit. |
| Fixed zoom steps | Whole-number scales avoid uneven art pixels at a whole-number `devicePixelRatio`. Browser zoom and fractional ratios remain a limit. |
| Fixed camera angle | One sprite per building, and one fixed outline for its clickable shape. |
| Buildings are the click targets | No tile picking needed. Phaser's isometric picking loses its value. |
| A few walking humans | A small animation load, suitable for sprite sheets with CSS `steps()`. |

How the pieces map to CSS/SVG:

- **Buildings:** image with `pointer-events: none`, plus a focusable control clipped to the building outline.
- **Humans:** sprite-sheet elements with `pointer-events: none`, so they never block a building click.
- **Depth:** `z-index` from the ground-contact y position, updated as humans walk. A single value per building can fail for long or L-shaped footprints; those need splitting or restricted walking paths.
- **Movement:** positions rounded to whole art pixels to stay on the pixel grid.
- **Zoom:** one whole-number scale on the city container.

What would change the result: hundreds of humans, or weather, particle and lighting effects, favour Canvas 2D or PixiJS. Physics, sound and game scenes favour Phaser.

The earlier open questions on projection, object count and zoom are answered. Target devices and accessibility needs remain open.
