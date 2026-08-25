# The Shape of a Reader

Most Markdown tools are editors that happen to render. This one only reads — and,
when you want it to, lets you add a line of your own. Body text is set in **PT Serif**
at a measure that keeps lines short enough to scan without your eye losing its place.

## Typography first

> The best code is the code never written.
> — someone who has been paged at 3am

Inline styles come along for the ride: **bold**, *italic*, `inline code`,
[a link](https://example.com), and ~~struck-through text~~.

### Code

```python
def read(path: str) -> str:
    """Only reads. Never writes."""
    return open(path).read()
```

```js
const md = window.markdownit({ html: true, linkify: true });
```

### Math

Inline $E = mc^2$, and set on its own line:

$$\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}$$

### Diagrams

```mermaid
graph LR
  Markdown --> markdown-it --> Render
  Render -->|CSS| Theme[Typora theme]
  Render -->|JS| Math[KaTeX / Mermaid]
```

### Tables

| Feature | Where it runs | Notes |
|---|---|---|
| Rendering | Renderer | markdown-it + Typora CSS |
| File writes | Main | Atomic, one file only |
| Ask AI | Main | Any OpenAI-compatible endpoint |

### Lists

- [x] Read a document
- [x] Ask about a paragraph
- [ ] Write the whole thing yourself

1. Open a folder
2. Search it with ⌘P
3. Never leave the reader

Footnotes work too[^1].

[^1]: Rendered by markdown-it-footnote, styled by the theme.
