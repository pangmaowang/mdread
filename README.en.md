# MDRead

[中文](README.md) | **English**

A Markdown reader that only reads. Our own shell, wearing open-source Typora themes.

![Reading](docs/01-reading.png)

## Why

I read far more Markdown than I write, but nearly every tool is an editor that renders
on the side. I wanted a reader with good typography and a few things that help while
reading, and nothing else.

Codex or Claude Code can read documents too, but a terminal is not built for long-form
reading, and their AI is a subscription with a model you don't pick and a data path you
can't see. Here the typography is Typora's own theme CSS, and the AI runs on your key
against any OpenAI-compatible endpoint. A round trip on the default DeepSeek v4-flash
costs about $0.0003.

Three and a half thousand lines of our own code, small enough to read and change.

## What it does

<table>
<tr>
<td width="50%"><img src="docs/03-ask-menu.png" alt="Right-click a selection"><br>Select, right-click, ask — or just type a question</td>
<td width="50%"><img src="docs/04-ask-panel.png" alt="Answer panel"><br>Answers stream into the right rail; follow up freely</td>
</tr>
<tr>
<td><img src="docs/02-outline.png" alt="Outline rail"><br>The outline follows where you are</td>
<td><img src="docs/08-files.png" alt="File tree"><br>Same rail, Files tab: the folder you opened</td>
</tr>
<tr>
<td><img src="docs/05-dark.png" alt="Dark theme"><br>Switching themes recolours the diagrams too</td>
<td><img src="docs/07-edit.png" alt="In-place editing"><br>⌘E, then click a block to edit its real source</td>
</tr>
</table>

**Reading.** Three Typora themes (paper / notion / notion-dark, plus Auto), syntax
highlighting, KaTeX, Mermaid, footnotes, task lists. YAML frontmatter renders as a quiet
info block instead of a wall of punctuation. Code blocks get a hover copy button, images
zoom on click, the outline rail shows word count and reading time. Each file's scroll
position comes back when you reopen it.

**Asking.** Select a passage and right-click for Explain or Translate, or type your own
question. `⌘J` asks about the whole document with nothing selected. Answers stream into
the right rail and you can keep going. The model has four tools for reading the document,
searching it, reading your highlights and keeping long-term notes — plus web search when
you point it at OpenRouter.

**Annotating.** Highlight and attach notes, anchored to exact text, stored locally.
"File → Export annotations…" writes the quotes and notes out as a Markdown file in
document order.

**Editing.** `⌘E` turns on edit mode; click a block and edit it where it sits. What you
edit is that block's real Markdown source — there is no HTML-to-Markdown round trip, so
tables, math and footnotes never get rewritten behind your back. The editor lives inside
the block and inherits the size, weight and margins the theme gives it, so editing a
heading happens at heading size, and the caret lands where you clicked. The dashed line
at the end of the document is where you add something new. Committing writes to disk;
there is no unsaved state. Reading mode behaves exactly as it did before.

**Finding.** `⌘P` fuzzy-searches recents, the workspace and sibling files. `⇧⌘O` makes a
notes folder the workspace — subdirectories included, remembered across restarts. The
sidebar's Files tab is that folder as a tree; `⌘B` opens the rail and puts the cursor in
it for `j`/`k`/`l`/`h`. `⌘F` finds in page, `⌘[` and `⌘]` walk history.

Press `?` for the full list.

![Shortcuts](docs/09-keys.png)

## Installing

No prebuilt download — building it takes two minutes (macOS Apple Silicon, Node 18+):

```bash
git clone git@github.com:pangmaowang/mdread.git && cd mdread && npm install
npm run dist
cp -R dist/mac-arm64/MDRead.app /Applications/
```

There is no download because the app is not code-signed (that needs a $99/year developer
account). An unsigned `.app` from someone else gets stopped by Gatekeeper; one you built
does not, and you get to confirm you are running the code you just read.

Then set it as the default: Get Info on any `.md` → Open with → MDRead → Change All.
Recent macOS ignores hand-written `defaults write LSHandlers`, so outside Finder the only
reliable route is the official API. Save this as `setdefault.swift` and run
`swift setdefault.swift`:

```swift
import AppKit
import UniformTypeIdentifiers
let app = URL(fileURLWithPath: "/Applications/MDRead.app")
NSWorkspace.shared.setDefaultApplication(at: app, toOpen: UTType("net.daringfireball.markdown")!) { print($0 ?? "OK") }
```

An unsigned build signs itself as `Electron` rather than as its bundle id, so an ad-hoc
signature makes the association stick:

```bash
codesign --force --deep --sign - --identifier io.github.pangmaowang.mdread /Applications/MDRead.app
```

During development skip packaging — `npm start -- test.md`. `index.html` also opens directly
in a browser: typography, themes, the outline, annotations and the lightbox all work there.
The AI, editing, the file tree and the exports need the shell, and finding is your
browser's own.

On an Intel Mac, change `arch` to `x64` under `mac.target` in `package.json`.
**Windows does not work today**: four places in the renderer hard-code `/` as the
separator (`fileKey()`, `groupTree()`, `openQuick()`, `treeHtml()`) while the main process
uses `path.join`, which yields `\` there, so tree rows stop matching the open file. The
fix is small, but there is no Windows machine here to verify it on and untested
cross-platform code is worse than an honest limitation.

## Configuring the AI

"MDRead → Settings…" (`⌘,`) takes a model, an API key and a base URL. Blank means default.
The key lives in `~/.mdread.json`, written `0600` by the app; write it by hand and you
need to set that yourself, because `echo >` creates 0644:

```bash
echo '{"apiKey":"sk-or-yourkey"}' > ~/.mdread.json && chmod 600 ~/.mdread.json
```

| Field | Default | Notes |
|---|---|---|
| `apiKey` | none, required | Stays in the main process; the page can write it, never read it |
| `model` | `deepseek/deepseek-v4-flash-0731` | $0.09/$0.18 per M tokens, 1M context |
| `baseURL` | `https://openrouter.ai/api/v1` | Any OpenAI-compatible endpoint |
| `lang` | follows the OS | `zh` / `en`; the top-right button writes it too |

Nothing here is tied to one provider. DeepSeek directly, Kimi, a local Ollama or LM Studio
— change `baseURL` and `model`. The tools live in `TOOLS` in `main.js`; adding one is
adding an object:

| Tool | Runs | Does |
|---|---|---|
| `read_document` | local | Reads the whole document (truncated at 60k chars) |
| `search_document` | local | Keyword hits with line numbers |
| `read_annotations` | local | Your highlights and notes in this document |
| `remember` | local | Appends a long-term note to `~/.mdread-notes.md` |
| `openrouter:web_search` | OpenRouter | Web search |
| `openrouter:datetime` | OpenRouter | Current time, for judging whether a document is stale |

The last two are server-side tools: they go in the `tools` array and OpenRouter runs them.
Point `baseURL` elsewhere and they are dropped automatically.

## Limits worth knowing

Writes are atomic (temp file, then rename). Before committing, the file on disk is compared
against what was loaded; if something else changed it, the write is refused and says so,
and your text stays in the editor. The save IPC takes no path — the main process only ever
writes the file it currently has open.

- Files that are not UTF-8 (GB18030, UTF-16 …) are refused rather than corrupted, which
  also means they cannot be edited
- Rename-over breaks hard links and drops extended attributes; there is no fsync, so
  durability at the moment of a power cut is not guaranteed
- Mixed line endings inside one block collapse to whichever the first line uses
- Annotations anchor to exact text, so editing highlighted words hides that annotation
  until the text comes back

A `.md` can come from anyone, so documents are treated as untrusted input. Remote images
are blocked by CSP, so opening a document makes no network request. `<meta refresh>`,
`<style>` and `popover` are stripped before the content enters the page. External links
are http(s) only and open in your browser. The filename, outline and every tool result go
to the model fenced, in a user turn, never in the system prompt.

Self-check: `MDREAD_SELFTEST=1 npm start -- test.md` prints about seventy verdict lines,
and the exit code is the pass condition.

## Licence and dependencies

Our own code is MIT — see LICENSE. Dependencies are vendored offline under
`Resources/vendor/`: markdown-it (with the footnote, task-lists and texmath plugins),
highlight.js, KaTeX and Mermaid, all MIT. There is no build step at runtime and no
backend. Mermaid is 3.4MB — 87% of the JavaScript in `vendor/` — so it is loaded on
demand, only when a document actually contains a mermaid block.

Themes:

- `paper.css` is original to this repo and MIT with it. Paper-coloured, serif; English
  uses [PT Serif](https://fonts.google.com/specimen/PT+Serif) (SIL OFL, 126KB bundled
  under `paper/`), CJK falls back to the system serif.
- `notion.css` / `notion-dark.css` come from
  [adrian-fuertes/typora-notion-theme](https://github.com/adrian-fuertes/typora-notion-theme),
  MIT. Not one `@font-face` — system fonts throughout.

[theme.typora.io](https://theme.typora.io) has a couple of hundred more: drop one into
`Resources/themes/` and add a line to the `THEMES` array in `app.js` (licence is on you).
