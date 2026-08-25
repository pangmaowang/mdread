# MDRead

**English** | [中文](README.zh.md)

![](docs/01-reading.png)

A Markdown reader built to my own taste.

I read a lot more than I write, and I wanted something that reads well, writes a little,
and can plug into the newer AI things. What's out there is either a subscription or a paid
product, and comes with a pile of features I don't need. So I designed this one and wrote
it with AI tools.

- Easy-on-the-eyes, paper-like typography
- Vim-ish keys, and neovim-ish fuzzy file search and jumping
- A small agent for asking questions and taking notes while reading
- A simple chat and notes system
- A simple what-you-write-is-what-you-get editing system

<table>
<tr>
<td width="50%"><img src="docs/03-ask-menu.png"></td>
<td width="50%"><img src="docs/04-ask-panel.png"></td>
</tr>
<tr>
<td><img src="docs/08-files.png"></td>
<td><img src="docs/07-edit.png"></td>
</tr>
</table>

Press `?` for the shortcuts.

## Installing

macOS Apple Silicon, Node 18+:

```bash
npm install && npm run dist
cp -R dist/mac-arm64/MDRead.app /Applications/
```

The AI needs your own key: "MDRead → Settings…" (`⌘,`). For development,
`npm start -- test.md`.

## Licence

My own code is MIT. Third-party libraries and themes live under `Resources/` and keep
their own licences.
