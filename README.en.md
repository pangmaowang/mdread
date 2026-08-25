# MDRead

[中文](README.md) | **English**

![](docs/01-reading.png)

A Markdown reader built to my own taste.

I read a lot more than I write, and I wanted something that reads well, writes a little,
and can plug into the newer AI things. What's out there is either a subscription or a paid
product, and comes with a pile of features I don't need. So I designed this one and wrote
it with AI tools.

It has:

- Easy-on-the-eyes, paper-like typography from a theme I wrote, on a baseline grid
- Vim-ish keys, and neovim-ish fuzzy file search and jumping
- A small agent, so I can ask questions and take notes while reading
- Chat in the right rail; notes attach to the highlights, and both export as Markdown
- What you write is what you get. ⌘E, then click a block and edit its real source

<table>
<tr>
<td width="50%"><img src="docs/03-ask-menu.png"><br>Select → right-click → ask</td>
<td width="50%"><img src="docs/04-ask-panel.png"><br>Answers stream into the right rail</td>
</tr>
<tr>
<td><img src="docs/08-files.png"><br>File tree, driven with j/k/l/h</td>
<td><img src="docs/07-edit.png"><br>⌘E, then click a block to edit it</td>
</tr>
</table>

Press `?` for the shortcuts.

## Installing

macOS Apple Silicon, Node 18+:

```bash
git clone git@github.com:pangmaowang/mdread.git && cd mdread && npm install
npm run dist
cp -R dist/mac-arm64/MDRead.app /Applications/
```

The AI needs your own key: "MDRead → Settings…" (`⌘,`), or write `~/.mdread.json`.
Defaults to OpenRouter; any OpenAI-compatible endpoint works.

For development, `npm start -- test.md`. `index.html` also opens straight in a browser.

## Licence

My own code is MIT. `Resources/vendor/` holds markdown-it, highlight.js, KaTeX and
Mermaid; in `Resources/themes/`, `paper.css` is original and the notion pair comes from
[adrian-fuertes/typora-notion-theme](https://github.com/adrian-fuertes/typora-notion-theme).
Each keeps its own licence.
