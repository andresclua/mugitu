# site/examples

Each `<slug>.md` becomes `/examples/<slug>/` (site/build.mjs). Front matter, one `key: value` per line:

- `title`, `lead`: the headline and the one line under it
- `category`: one of `CATS` in site/examples.mjs (Expand, Pin, Reveal, Path, Horizontal, Text, Gesture, Drag, Split, SVG, Alter, Physics, Sequence, Follow)
- `tags`: comma-separated, shown next to the category; each one becomes a filter button on /examples
- `word`: the big word on the index card, like `shake.`
- `order`: position in the list and in "Next example"

The body is one group of ```` ```html demo ````, ```` ```css demo ```` and ```` ```js demo ```` blocks (site/demo.mjs),
then any paragraphs. The demo runs large, with its code below. Images go in `img/` and are served from `/examples/img/`.

Every example ends in one product CTA marked `data-cta` (an `<a>` or `<button>`). A draggable demo puts `data-drag-demo` on what you drag. When the drag changes a slide instead of moving the element, give it the selector of what changes: `data-drag-demo=".num"`.
