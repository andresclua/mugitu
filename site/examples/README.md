# site/examples

Each `<slug>.md` becomes `/examples/scroll/<slug>/` (site/build.mjs). Front matter, one `key: value` per line:

- `title`, `lead`: the headline and the one line under it
- `category`: one of Expand, Pin, Reveal, Path, Horizontal, Text
- `tags`: comma-separated, shown next to the category
- `order`: position in the list and in "Next example"

The body is one group of ```` ```html demo ````, ```` ```css demo ```` and ```` ```js demo ```` blocks (site/demo.mjs),
then any paragraphs. The demo runs large, with its code below. Images go in `img/` and are served from `/examples/scroll/img/`.
