// --- the net ------------------------------------------------------------------
// Must be the first thing in this file. The failure it catches, measured as
// complete silence: a vendor script that did not load aborts this script at the
// `md = markdownit(...)` line, leaving a blank window with not even a drop hint
// (applyLang never ran). It is also the backstop for anything thrown from a
// listener or a timer. A throw inside render() is NOT left to it any more —
// show() catches that one itself, because the state it leaves behind (old
// document on screen, new `source` underneath, `restoring` latched) outlives a
// toast and needs a sticky message, not a 1.6-second one.
// Function declarations are hoisted at script instantiation, so `fatal` exists
// even when execution never reaches this line. The CSP is script-src 'self', so
// an inline <script> in the head is not an option, and a preload/isolated-world
// listener does not see page errors (measured: registered one in a real isolated
// world, threw and rejected in the main world, caught nothing). Here is the only
// place this works.
function fatal(m) { const d = document.getElementById('drop');
  // Both `toast` and `fatal` are function declarations, so hoisting is not what
  // makes the boot path special. `toastT` is: it is a `let` far below, and after
  // an aborted script it is still in TDZ, so toast()'s clearTimeout(toastT)
  // throws — AFTER el.textContent = msg has already run, on an element the CSS
  // keeps at opacity 0. A message written and never shown. Hence #drop here.
  if (document.body.classList.contains('loaded')) toast(m); else d.textContent = m }
addEventListener('error', e => fatal('⚠ ' + (e.message || e.type)));
addEventListener('unhandledrejection', e => fatal('⚠ ' + (e.reason?.message || e.reason)));

// --- i18n --------------------------------------------------------------------
// Two dictionaries, one toggle. The main process keeps its own copy for the
// app menu and model prompts (synced through save-config {lang}).
const I18N = {
  zh: {
    dropHint: '拖入 .md 文件开始阅读<br><small>（图片和 md 一起拖进来）</small>',
    toc: '目录（t）', smaller: '缩小（-）', larger: '放大（+）', themeT: '主题',
    gearT: '模型与 API Key（⌘,）', langT: 'Switch to English',
    explain: '解释一下', explainP: '解释下面这段内容，简明扼要，用中文：',
    translate: '翻译', translateP: '翻译下面这段：中文译成英文，其他语言译成中文。只输出译文：',
    freeP: (s, q) => `参考下面这段内容回答问题。\n\n内容：\n${s}\n\n问题：${q}`,
    askAnything: '随便问点什么…', followUp: '接着问，回车发送', stop: '停止',
    cfgTitle: '划词问 AI（OpenRouter）', model: '模型', defaultSuffix: '（默认）',
    keyKept: '已配置 ✓ 留空保持不变',
    cfgHint: '回车保存，Esc 关闭。模型留空走默认，配置只存本机。', saved: '已保存 ✓',
    quickPh: '搜最近文件和同目录 md，↑↓ 选，回车打开',
    hl: '高亮', hlNote: '高亮并写笔记', notePh: '写点笔记…', delAnno: '删除高亮',
    findPh: '查找…', annoTitle: '标注', exported: '已导出 ✓', noAnnosToast: '这篇还没有标注',
    copy: '复制代码', askDoc: '问本文', copied: '已复制全文 ✓', exportFail: '导出失败',
    editT: '编辑模式（⌘E）', addBlock: '＋ 在这里补充…', notEditable: '这一块不能就地编辑',
    tabToc: '目录', tabFiles: '文件', pickFolder: '＋ 打开文件夹…', treeCapped: '文件太多，列表已截断',
    treeUnreadable: '有目录读不了，已跳过',
    saveConflict: '文件已被外部修改，没有覆盖', saveFail: '保存失败', editLost: '未保存的编辑已丢弃',
    saveEncoding: '不是 UTF-8 文件，没有改写',
    // Honest, because the app cannot keep the old promise ("你的编辑还在"): once
    // a reload is held, `source` is stale and every save comes back 'conflict',
    // so the ONLY remaining exit destroys the text. Say that while it can still
    // be copied out, rather than after it is gone.
    editHeld: '文件已在磁盘上变了 — 现在保存会被挡下，关掉编辑器就丢了，先复制走',
    renderBroken: '这篇没能渲染出来，屏幕上还是上一篇',
    // ponytail: names the documented path, not MDREAD_CONFIG's override — that
    // env var exists for the self-check, and the self-check reads the verdict.
    cfgBad: '配置文件 ~/.mdread.json 格式坏了，没有保存',
    cfgBadOpen: '配置文件 ~/.mdread.json 格式坏了，下面是空的；先手动改好，否则保存会被拒绝',
    cfgWriteFail: '配置文件写不进去，没有保存',
    meta: (n, m) => `${n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n} 字 · 约 ${m} 分钟`,
    keysTitle: '快捷键',
    keysHint: '按 ? 或 ⌘/ 打开这张表，Esc 关掉。带 ⌘ 的多数在应用菜单里也能找到（⌘E 和 ⌘Enter 只在这里）。',
    keys: [
      ['打开文件', [
        ['⌘O', '打开文件'],
        ['⇧⌘O', '打开文件夹（成为工作区）'],
        ['⌘P', '快速打开：最近 + 工作区 + 同目录，模糊搜索'],
        ['⌘[ / ⌘]', '后退 / 前进'],
        ['拖入窗口', '打开（浏览器模式下图片要一起拖）'],
      ]],
      ['侧栏', [
        ['t / ⌘\\', '开关侧栏'],
        ['⌘B', '文件树：开侧栏并把焦点给树'],
        ['j / k / ↑↓', '树里上下移动'],
        ['l / →', '展开目录；已展开则进入；文件则打开'],
        ['h / ←', '折叠目录；已折叠或在文件上则跳到父目录'],
        ['g / G', '跳到第一行 / 最后一行'],
        ['Enter', '打开文件 / 折叠切换目录'],
        ['Esc', '离开树，焦点回正文'],
      ]],
      ['阅读', [
        ['⌘F', '页内查找（回车下一个，⇧回车上一个）'],
        ['+ / - / 0', '字号放大 / 缩小 / 复位（菜单里是 ⌘+ / ⌘- / ⌘0）'],
        ['h', '常驻显示右上角控件'],
        ['点击图片', '放大看'],
        ['⇧⌘C', '复制整篇原文'],
      ]],
      ['标注与编辑', [
        ['划词右键', '高亮 / 写笔记 / 问 AI'],
        ['⌘E', '编辑模式：点哪段改哪段'],
        ['⌘Enter', '提交这一段（点别处也提交）'],
        ['Esc', '放弃这次编辑'],
      ]],
      ['AI 与导出', [
        ['⌘J', '问本文（不用先划词）'],
        ['⌘,', '设置：模型与 API Key'],
        ['菜单', '导出 → 标注 / PDF'],
      ]],
    ],
  },
  en: {
    dropHint: 'Drop a .md file to start reading<br><small>(drag its images along)</small>',
    toc: 'Outline (t)', smaller: 'Smaller (-)', larger: 'Larger (+)', themeT: 'Theme',
    gearT: 'Model & API key (⌘,)', langT: '切换到中文',
    explain: 'Explain', explainP: 'Explain the following, briefly and clearly:',
    translate: 'Translate', translateP: 'Translate the following into English. Output only the translation:',
    freeP: (s, q) => `Answer the question based on this passage.\n\nPassage:\n${s}\n\nQuestion: ${q}`,
    askAnything: 'Ask anything…', followUp: 'Follow up, Enter to send', stop: 'Stop',
    cfgTitle: 'Ask AI (OpenRouter)', model: 'Model', defaultSuffix: ' (default)',
    keyKept: 'Configured ✓ — leave blank to keep',
    cfgHint: 'Enter saves, Esc closes. Blank model = default. Stored only on this Mac.', saved: 'Saved ✓',
    quickPh: 'Recent & sibling files — ↑↓ select, Enter opens',
    hl: 'Highlight', hlNote: 'Highlight + note', notePh: 'Add a note…', delAnno: 'Remove highlight',
    findPh: 'Find…', annoTitle: 'Annotations', exported: 'Exported ✓', noAnnosToast: 'No annotations yet',
    copy: 'Copy code', askDoc: 'Ask this doc', copied: 'Copied ✓', exportFail: 'Export failed',
    editT: 'Edit mode (⌘E)', addBlock: '＋ Add something here…',
    notEditable: 'This block cannot be edited in place',
    tabToc: 'Outline', tabFiles: 'Files', pickFolder: '＋ Open a folder…',
    // capitalized because this renders standalone as the ⌘P notice, not only as
    // the ' · ' suffix in the file pane's header
    treeCapped: 'Too many files — list truncated',
    treeUnreadable: 'Some folders could not be read — skipped',
    saveConflict: 'Changed on disk — not overwritten', saveFail: 'Save failed', editLost: 'Unsaved edit discarded',
    saveEncoding: 'Not UTF-8 — not rewritten',
    editHeld: 'Changed on disk — saving is blocked now; copy your text, closing discards it',
    renderBroken: 'This document failed to render — the screen still shows the previous one:',
    cfgBad: 'Config file ~/.mdread.json is malformed — nothing saved',
    cfgBadOpen: 'Config file ~/.mdread.json is malformed — the fields below are empty; fix it by hand or saving will be refused',
    cfgWriteFail: 'Could not write the config file — nothing saved',
    meta: (n, m) => `${n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n} words · ~${m} min`,
    keysTitle: 'Keyboard shortcuts',
    keysHint: 'Press ? or ⌘/ for this sheet, Esc to close. Most ⌘ keys are in the app menu too (⌘E and ⌘Enter are not).',
    keys: [
      ['Opening files', [
        ['⌘O', 'Open a file'],
        ['⇧⌘O', 'Open a folder (becomes the workspace)'],
        ['⌘P', 'Quick open: recents + workspace + siblings, fuzzy'],
        ['⌘[ / ⌘]', 'Back / forward'],
        ['Drag', 'Open a dropped file (in browser mode, drag its images along)'],
      ]],
      ['The sidebar', [
        ['t / ⌘\\', 'Toggle the sidebar'],
        ['⌘B', 'File tree: open the rail and focus it'],
        ['j / k / ↑↓', 'Move up and down the tree'],
        ['l / →', 'Unfold a folder; step in if open; open a file'],
        ['h / ←', 'Fold a folder; on a folded one or a file, go to the parent'],
        ['g / G', 'First / last row'],
        ['Enter', 'Open the file / fold the folder'],
        ['Esc', 'Leave the tree, focus back to the document'],
      ]],
      ['Reading', [
        ['⌘F', 'Find in page (Enter next, ⇧Enter previous)'],
        ['+ / - / 0', 'Bigger / smaller / actual size (⌘+ / ⌘- / ⌘0 in the menu)'],
        ['h', 'Pin the top-right controls'],
        ['Click', 'Zoom an image'],
        ['⇧⌘C', 'Copy the whole document source'],
      ]],
      ['Annotating and editing', [
        ['Right-click', 'On a selection: highlight / note / ask AI'],
        ['⌘E', 'Edit mode: click a block to edit it in place'],
        ['⌘Enter', 'Commit the block (clicking elsewhere also commits)'],
        ['Esc', 'Discard this edit'],
      ]],
      ['AI and export', [
        ['⌘J', 'Ask this document (no selection needed)'],
        ['⌘,', 'Settings: model and API key'],
        ['Menu', 'Export → annotations / PDF'],
      ]],
    ],
  },
};
let LANG = localStorage.mdreadLang || (navigator.language.startsWith('zh') ? 'zh' : 'en');
const t = k => I18N[LANG][k];

// --- themes -----------------------------------------------------------------
// dark: true only picks the matching code-block stylesheet.
// Display names are language-neutral on purpose.
const THEMES = [
  ['auto', 'Auto'],   // resolves to paper / notion-dark from the OS setting
  ['paper', 'Paper'],
  ['notion', 'Notion'], ['notion-dark', 'Notion Dark', 1],
];
const pick = document.getElementById('pick');
pick.innerHTML = THEMES.map(([f, n]) => `<option value="${f}">${n}</option>`).join('');

// Mermaid picks its colors up from the loaded theme CSS, so diagrams sit on
// the page instead of floating on white. Re-init needs loaded styles: once at
// startup (scripts run after head stylesheets), then on every theme switch —
// setting the same href fires no onload, hence the explicit initial call.
const themeLink = document.getElementById('theme-css');
function applyTheme() {
  const bg = getComputedStyle(document.body).backgroundColor;
  // getElementById, not the `write` const: this runs at startup (below) before
  // that const is initialized, so the "obvious cleanup" is a TDZ ReferenceError.
  const cs = getComputedStyle(document.getElementById('write'));
  // chrome (context menu etc.) borrows the page's colors via these two vars
  document.documentElement.style.setProperty('--pg', bg);
  document.documentElement.style.setProperty('--fg', cs.color);
  // mermaid may not be loaded yet (it arrives with the first diagram) — the
  // loader below re-runs applyTheme once it is, so a late arrival still matches.
  // diagramPadding: 0 — mermaid inflates a flowchart's viewBox by 8px on every
  // side, so the first box sat 8px right of the text column it should line up
  // with (measured: first-ink offset 8px → 0.02px on paper, 0 on notion).
  // ponytail: per-diagram-type on purpose. It does NOT generalise — with the fix
  // applied the same offset is sequence 50, pie 39, er/gitGraph/class/state 8,
  // journey 10.8, gantt 0. Flowcharts are what these documents contain; zeroing
  // the other eight is config surface for types nobody writes here. Add the
  // matching key if one of them ever shows up.
  window.mermaid?.initialize({ startOnLoad: false, theme: 'base', flowchart: { diagramPadding: 0 }, themeVariables: {
    background: bg, fontFamily: cs.fontFamily,
    primaryColor: bg, secondaryColor: bg, tertiaryColor: bg,
    primaryTextColor: cs.color, primaryBorderColor: cs.color,
    lineColor: cs.color, edgeLabelBackground: bg,
  } });
}
// Skipped while a block is open: show() drops the open editor (it has to — see
// the orphan comment there), so switching theme, or Auto flipping when macOS
// goes dark, threw away whatever you had just typed. The stylesheet swap lands
// on its own; the re-render only recolors mermaid and redoes the image rewrite,
// both of which can wait for the next render.
themeLink.onload = () => { applyTheme(); if (source && !editing) show(source, { ...ctx, keepScroll: true }) };
const sysDark = matchMedia('(prefers-color-scheme: dark)');
function setTheme(f) {
  if (!THEMES.some(th => th[0] === f)) f = 'paper';   // a saved theme that no longer ships
  const real = f === 'auto' ? (sysDark.matches ? 'notion-dark' : 'paper') : f;
  themeLink.href = `Resources/themes/${real}.css`;   // onload above re-renders
  const dark = THEMES.find(th => th[0] === real)?.[2];
  document.body.classList.toggle('dark', !!dark);   // annotation colors follow
  document.getElementById('hljs-css').href =
    `Resources/vendor/hljs/github${dark ? '-dark' : ''}.css`;
  pick.value = f;
  localStorage.mdreadTheme = f;
}
// mermaid is 87% of the vendor payload and ~95 ms of startup, spent on every
// open even though most documents have no diagram — so it arrives with the
// first one. This must never reject: render() awaits it, and a rejection there
// aborts show(), leaving `restoring` true and the drop overlay over the
// document. onerror resolves too; applyTheme then simply stays a no-op.
let mermaidP;
const loadMermaid = () => mermaidP ??= new Promise(done => Object.assign(
  document.head.appendChild(document.createElement('script')),
  { src: 'Resources/vendor/mermaid.min.js', onload: done, onerror: done },
)).then(() => { try { applyTheme() } catch {} });   // configure once it exists;
// swallowing here matters: a throw would poison the memoised promise and kill
// diagrams for the rest of the session, with no way to retry.

sysDark.onchange = () => { if (pick.value === 'auto') setTheme('auto') };
pick.onchange = () => setTheme(pick.value);
setTheme(localStorage.mdreadTheme);
applyTheme();   // the startup theme's CSS is already loaded; onload may never fire for it

// --- font size --------------------------------------------------------------
let zoom = +localStorage.mdreadZoom || 1;
const setZoom = z => {
  zoom = Math.min(2, Math.max(.6, z));
  document.documentElement.style.setProperty('--z', zoom);
  localStorage.mdreadZoom = zoom;
};
setZoom(zoom);
document.getElementById('fs-plus').onclick = () => setZoom(zoom + .1);
document.getElementById('fs-minus').onclick = () => setZoom(zoom - .1);
document.getElementById('toc').onclick = () => document.body.classList.toggle('outline');

// --- markdown ---------------------------------------------------------------
const md = window.markdownit({
  html: true, linkify: true, typographer: true, breaks: false,
  highlight: (str, lang) => {
    if (lang === 'mermaid') return null;          // handled after render
    if (lang && hljs.getLanguage(lang))
      try { return hljs.highlight(str, { language: lang }).value } catch {}
    return null;
  },
})
  .use(window.markdownitFootnote)
  .use(window.markdownitTaskLists, { label: true })
  .use(texmath, { engine: katex, delimiters: 'dollars' });

// Stamp every top-level block with the source lines it came from, so clicking a
// paragraph can find its markdown again. Line numbers are relative to what was
// rendered — see fmLines, which frontmatter shifts them by.
md.core.ruler.push('src_lines', state => {
  for (const tok of state.tokens)
    if (tok.map && tok.level === 0) {
      tok.attrSet('data-ls', tok.map[0]);
      tok.attrSet('data-le', tok.map[1]);
    }
});

// Chat bubbles render model/API output — a different trust boundary than the
// user's own document, so raw HTML stays off here (blocks <img onerror> etc).
const mdChat = window.markdownit({ linkify: true, highlight: md.options.highlight });
// `"` is in the class because esc() also fills attributes (buildOutline's href,
// treeHtml's data-p/data-d), not just text nodes.
const esc = s => s.replace(/[<&"]/g, c => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));

// One entry per line, terminator attached. The alternation is markdown-it's own
// (\r\n?|\n), so these indices are exactly token.map's — split('\n') is not, and
// a lone CR silently slid every data-ls past its block. The trailing zero-length
// match is always present, hence slice(0, -1).
const lines = s => s.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g).slice(0, -1);
const term = l => /\r\n|\r|\n/.exec(l ?? '')?.[0] ?? '';

let source = '';
// Lines of YAML frontmatter stripped before rendering. data-ls/data-le count
// from the rendered body, so every mapping back into `source` adds this.
let fmLines = 0;
const write = document.getElementById('write');

async function render() {
  // YAML frontmatter: strip it from the markdown and show a small meta block
  // instead of letting `---` render as a stray heading/hr.
  // ponytail: line-level `key: value` only — nested YAML shows as plain lines.
  let body = source;
  // the closing fence must be a line of exactly --- (an unanchored match eats
  // into a ----- thematic rule and leaves "--" in the body)
  // ﻿: a BOM is what VS Code and every Windows editor put in front of the
  // opening ---, and without it the block renders as a setext <h2> that is
  // click-to-edit as prose. It sits inside fmM[0], so it is stripped with the
  // rest of the frontmatter and fmLines still counts 3.
  const fmM = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(source);
  fmLines = 0;
  if (fmM) {
    body = source.slice(fmM[0].length);
    // how many source lines the frontmatter consumed — the offset for data-ls.
    // Same count as split('\n').length - 1 for LF and CRLF; a lone CR *inside*
    // the block is a line break to markdown-it and to lines(), and missing it
    // slides every data-ls past its block. (A CR-only file never gets here at
    // all — the regex needs an \n.)
    fmLines = lines(fmM[0]).length;
  }
  // We render with html:true, so a document can smuggle in head tags. No CSP
  // directive governs <meta http-equiv=refresh> — once in the document it
  // navigates the window on open with no click, which main.js hands to
  // openExternal. <base> rewrites every relative link; <link rel=preconnect>
  // leaks too. Parse into a <template> first: its contents belong to an inert
  // document, so nothing is scheduled until we adopt them — stripping after
  // `write.innerHTML =` would be too late, Blink has already queued the reload.
  const tpl = document.createElement('template');
  // same split as fmLines counts with, or a lone CR shows two keys on one row
  tpl.innerHTML = (fmM ? `<div class="fm">${fmM[1].split(/\r\n?|\n/).map(l => {
    const kv = /^(\w[\w-]*):\s*(.*)$/.exec(l);
    return kv ? `<span>${esc(kv[1])}</span><span>${esc(kv[2])}</span>`
              : `<span></span><span>${esc(l)}</span>`;
  }).join('')}</div>` : '') + md.render(body);
  // `style` joined the strip list for a reason of its own: one
  // `<style>#toast{display:none!important}</style>` in a document switched off
  // the app's entire feedback channel — the toast measured `lit: 0` while its
  // text was being set, and the same selector aimed at `.b.tool` erases the
  // `⚙` tool bubbles. Cost: documents lose embedded CSS. Rare in markdown, and
  // the look of the page comes from the theme picker anyway.
  // Stripping alone is only half of it — an inline `style` attribute needs no
  // <style> element to cover the window. See `#write { isolation: isolate }`.
  // And `isolation` is only half of THAT: an open [popover] is painted in the
  // browser's top layer, above every stacking context there is, so it covers
  // the whole window including the ⚙ receipts — no JS needed, `popovertarget`
  // is declarative and CSP does not touch it. `popover="manual"` does not even
  // light-dismiss. Measured with capturePage; see DOC_CANNOT_HIDE_UI's popover
  // leg. Markdown has no legitimate use for one, so it goes with the rest.
  tpl.content.querySelectorAll('meta,base,link,style,[popover]').forEach(e => e.remove());
  write.replaceChildren(tpl.content);

  // A fence stamps its <code>, but a click can land on the <pre>'s own padding
  // — and the copy button is the <pre>'s child. Mirror the stamp onto the <pre>
  // so closest('[data-ls]') finds the block from anywhere inside it. (The open
  // editor leans on this too: emptying the host deletes the <code>.)
  write.querySelectorAll('pre > code[data-ls]').forEach(c =>
    Object.assign(c.closest('pre').dataset, { ls: c.dataset.ls, le: c.dataset.le }));

  // Hover-copy on code blocks. The glyph lives in CSS (::after, see #write pre
  // .copy) — a text node here would land inside #write's text and end up baked
  // into annotation anchors and exported quotes.
  write.querySelectorAll('pre > code:not(.language-mermaid)').forEach(c => {
    const b = document.createElement('button');
    b.className = 'copy';
    b.title = t('copy');
    b.onclick = e => {
      e.stopPropagation();   // not a click on the document — keep the note popup out of it
      navigator.clipboard.writeText(c.textContent);
      b.classList.add('done');
      setTimeout(() => b.classList.remove('done'), 900);
    };
    c.closest('pre').append(b);
  });

  // mermaid: markdown-it leaves these as <pre><code class="language-mermaid">
  const blocks = [...write.querySelectorAll('code.language-mermaid')];
  blocks.forEach(c => {
    const d = document.createElement('div');
    d.className = 'mermaid';
    d.textContent = c.textContent;
    // carry the source range over, or the diagram becomes the one uneditable block
    if (c.dataset.ls) { d.dataset.ls = c.dataset.ls; d.dataset.le = c.dataset.le }
    c.closest('pre').replaceWith(d);
  });
  // a broken diagram — or a mermaid that never loaded — must not take the whole
  // document down with it; the blocks just stay as text.
  // KNOWN COST, unfixed: every diagram is re-rendered from scratch on every
  // re-render — theme switch, file-watcher reload, ⌘E commit — at ~14ms each.
  // A 366KB document with 30 diagrams takes 517ms to show against 83ms for the
  // same bytes without them, which is over every perceptibility threshold, and
  // the watcher path means it repeats on each external save. The fix is a cache
  // keyed by diagram source, but it has to be invalidated on theme change
  // (applyTheme re-initialize()s mermaid with new themeVariables) and it leans
  // on mermaid's data-processed to skip re-running — worth doing deliberately,
  // not as a footnote to something else.
  if (blocks.length) await loadMermaid()
    .then(() => window.mermaid?.run({ querySelector: '.mermaid' })).catch(() => {});

  buildOutline();
}

// --- outline ----------------------------------------------------------------
let spy;
function buildOutline() {
  const hs = [...write.querySelectorAll('h1,h2,h3,h4')];
  const nav = document.getElementById('side-toc');   // the file pane is a sibling
  // word count + reading time, tucked above the outline entries
  const text = write.textContent;
  const cjk = (text.match(/[一-鿿]/g) || []).length;
  const words = (text.replace(/[一-鿿]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
  const mins = Math.max(1, Math.round(cjk / 400 + words / 220));
  nav.innerHTML = `<div class="meta">${t('meta')(cjk + words, mins)}</div>`
    + hs.map((h, i) => {
      h.id = h.id || 'h' + i;
      const d = +h.tagName[1];
      // h.id comes from the document (a heading may carry its own id), so it is
      // attacker-controlled and goes into an attribute — esc() covers the quote.
      return `<a href="#${esc(h.id)}" style="padding-left:${(d - 1) * 12}px">${esc(h.textContent)}</a>`;
    }).join('');

  spy?.disconnect();
  const links = [...nav.querySelectorAll('a')];
  spy = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => a.classList.remove('on'));
      links[hs.indexOf(e.target)]?.classList.add('on');
    });
  }, { rootMargin: '0px 0px -75% 0px' });
  hs.forEach(h => spy.observe(h));
}

// --- loading ----------------------------------------------------------------
// ctx is kept so re-rendering (theme switch) can redo the <img> rewrite below.
let ctx = {};

let restoring = false;

// The self-check's verdict, once it has one — show() must not overwrite it.
// selftest()'s autoTheme probe swaps the stylesheet, and themeLink.onload
// re-renders when that load lands, a second later: a passing #selftest run was
// titled PASS for one tick and then "t", the test document's name.
let selftestTitle = '';

// `restoring` gates the scroll listener, and paint() below latched it true for
// the rest of the session if anything after render() threw — scroll positions
// silently stopped being saved, with nothing on screen to say so. One wrapper
// instead of a reset at each of paint()'s exits, which is how the last one got
// missed.
async function show(text, opts = {}) {
  try { return await paint(text, opts) }
  finally { restoring = false }
}

async function paint(text, opts = {}) {
  // Which document is active is these three together: the text the AI tools
  // read, the identity every save is checked against, and the offset every
  // data-ls maps through. They used to be switched to the incoming document
  // BEFORE the render that can throw, so a document that failed to render left
  // the screen showing the old one while `source`/`ctx` named the new one —
  // the AI answered about a file the user could not see, and an edit would have
  // been checked against the wrong identity. Activation is now committed only
  // once the render has survived; the catch below puts all three back.
  const src0 = source, ctx0 = ctx, fm0 = fmLines;
  source = text;
  ctx = opts;
  // A note popup still open belongs to the outgoing document: its `a` object is
  // about to be replaced by the reload below, and typing into an orphan writes
  // nowhere. Close it before anything else.
  closeNote();
  // And the lightbox, which used to survive a document swap — it kept showing
  // the OUTGOING document's image over the incoming one, and only Esc closed it.
  // Harmless-looking until the revoke above: in browser mode that src is now
  // dead, so what stays on screen is a full-window BROKEN image.
  lightbox.style.display = 'none';
  // Same for an open editor, and worse: render() detaches the textarea without
  // Chromium firing blur, so ta.onblur → commitEdit never runs and `editing`
  // keeps the OUTGOING document's line range. The next editBlock() commits it —
  // into whatever file is open by then. Drop it here, loudly if text was typed.
  if (editing) {
    if (editing.ta.value !== editing.before) toast(t('editLost'));
    editing = null;
  }
  // Read the target scroll position NOW, and stop the scroll listener from
  // writing until we've used it: render() awaits (mermaid, katex), and the
  // shrinking page fires clamp events that would otherwise store the OUTGOING
  // document's offset under this document's key.
  const wantPos = opts.keepScroll ? null : +localStorage.getItem('mdreadPos:' + fileKey()) || 0;
  restoring = true;
  try { await render() }
  catch (e) {
    // Roll the activation back, so the app's answer to "which document is
    // this?" matches what is on the screen. Without this the toast below was
    // only half true — it said the previous document is still shown, while
    // every non-visual consumer had already moved to the new one, and that
    // never healed. Sticky for the same reason: a state that does not repair
    // itself in 1.6 seconds needs a message that does not vanish either.
    source = src0; ctx = ctx0; fmLines = fm0;
    toast('⚠ ' + t('renderBroken') + ' ' + (e?.message || e), true);
    return;
  }
  // Committed. Only now is it safe to drop the outgoing document's blob URLs:
  // revoking before the render meant a failed one rolled back to a document
  // whose images had already been freed. Browser mode only — the Electron build
  // never makes any (native.pathFor short-circuits load()). The identity test is
  // load-bearing: the three re-render paths (theme switch, history, edit commit)
  // spread ctx into a NEW object while keeping the SAME Map, so revoking on
  // every show() would kill the URLs this document is about to reuse. See CTX_BLOBS.
  if (ctx0.imgs && ctx0.imgs !== opts.imgs) ctx0.imgs.forEach(URL.revokeObjectURL);

  // Relative <img> resolves against index.html, not the document. Repoint it at
  // the file's own directory (Electron) or at the blobs dropped with it (browser).
  const { dir, imgs } = opts;
  // One try around the whole body: a bad src costs that one image, never the
  // document. html:true lets a raw <img> through unnormalized, and both branches
  // throw on one — new URL() on src="//[", decodeURIComponent on a malformed
  // escape (a%zz.png). The throw escaped forEach and show() itself, leaving
  // `restoring` stuck true and the drop overlay over the document.
  if (dir || imgs) write.querySelectorAll('img').forEach(i => {
    try {
      const src = i.getAttribute('src') || '';
      if (/^(https?|data|blob|file):/.test(src)) return;
      // per segment, not encodeURI(dir): encodeURI keeps # and ?, which terminate
      // the base URL's path — a folder named "Sprint #14" resolved every image
      // against its *parent* directory instead.
      if (dir) i.src = new URL(src, 'file://' + dir.split('/').map(encodeURIComponent).join('/') + '/').href;
      else i.src = imgs.get(decodeURIComponent(src).split('/').pop()) || src;
    } catch {}
  });

  // real files (Electron) feed the ⌘P recents list and the ⌘[/⌘] history
  if (native && opts.dir && opts.name) {
    rememberRecent(fileKey());
    trackHist(fileKey());
  }

  try { annos = JSON.parse(localStorage.getItem(annoKey())) || [] } catch { annos = [] }
  paintAnnos();
  paintAdd();   // the "add something here" line, when edit mode is on

  // keepScroll is the same-document re-render (theme, live re-read, commit) the
  // verdict has to survive; anything else is a new document, and the run is over.
  if (!opts.keepScroll) selftestTitle = '';
  document.title = selftestTitle || stem(opts.name || 'MDRead');
  document.body.classList.add('loaded');
  markCurrent();   // follow the open file in the tree
  // reopening a file puts you back where you left off (saved by the scroll listener)
  if (wantPos !== null) scrollTo({ top: wantPos, behavior: 'instant' });
}

async function load(files) {
  const list = [...files];
  const mdFile = list.find(f => /\.(md|markdown|mdown|mkd|txt)$/i.test(f.name));
  if (!mdFile) return;
  // In Electron a dropped file has a real path — route it through the main
  // process open() so images, the file watcher, recents and history all work,
  // exactly as if it had been opened via ⌘O.
  if (native) {
    const p = native.pathFor(mdFile);
    if (p && await native.openPath(p)) return;
  }
  // ponytail: in the browser, images must be dropped alongside the .md —
  // file:// gives no sibling access. The Electron build reads the real directory.
  await show(await mdFile.text(), {
    name: mdFile.name,
    imgs: new Map(list.filter(f => f !== mdFile).map(f => [f.name, URL.createObjectURL(f)])),
  });
}

const input = Object.assign(document.createElement('input'),
  { type: 'file', multiple: true, accept: '.md,.markdown,.mdown,.mkd,.txt,image/*' });
input.onchange = () => load(input.files);

// --- Electron ---------------------------------------------------------------
// The traffic is not all through window.mdread: the main process's AI tools
// (read_document / search_document / read_annotations, plus docContext) read
// the page through the __mdread getters below — rename `source`/`annos`/`ctx`
// and only the getters move; the evaluation strings in main.js keep working.
// The self-check has no such seam: it drives renderer internals BY NAME with
// executeJavaScript strings, and a hand-kept list of those names here had
// drifted by eleven entries when last checked — so no list. Before renaming
// ANY module-level binding in this file, grep selftest-main.js for it.
const native = window.mdread;
// ponytail: getters, not copies — main must read live state, not a snapshot.
window.__mdread = {
  get source() { return source },
  get annos() { return annos },
  get ctx() { return ctx },
};
if (native) {
  document.body.classList.add('electron');
  // The only caller that arrives with external content. A live re-read while the
  // editor is dirty used to discard what was typed, unrecoverably (measured:
  // 900ms after an external write the textarea was gone and the toast said
  // "Unsaved edit discarded"). Hold it instead and apply it when the editor
  // closes — see closeEditor(). `keepScroll` is the discriminator: true is a
  // re-read of the SAME file, false is the user opening a different document,
  // and their own request still wins.
  native.onOpen(d => {
    if (d.keepScroll && editing && editing.ta.value !== editing.before) { held = d; return toast(t('editHeld')) }
    held = null;
    show(d.text, d);
  });
  // One decode path. An unknown word is a bug in main.js's menu, not something
  // to synthesise a keystroke for and hope — see the note on CMD.
  native.onKey(k => CMD[k]?.());
  native.onToast(toast);
}
document.getElementById('drop').onclick = () => native ? native.pick() : input.click();

// --- annotations: highlight + note ---------------------------------------------
// Anchor = exact text + which occurrence, measured against #write's text nodes.
// Painted with the CSS Custom Highlight API — no DOM surgery, so re-renders
// (theme switch, live file reload) just repaint. If an edit removes the text,
// the annotation stops painting but the data stays; it returns with the text.
let annos = [], annoRanges = [], selRange = null;
// the trailing-slash strip is for a document at the filesystem root: dir '/'
// yielded '//a.md', which matches no tree row and poisons the anno/scroll keys
const fileKey = () => ctx.dir ? ctx.dir.replace(/\/+$/, '') + '/' + ctx.name : ctx.name || '';
const annoKey = () => 'mdreadAnno:' + fileKey();
const stem = name => name.replace(/\.\w+$/, '');   // drop the extension
const saveAnnos = () => annos.length
  ? localStorage.setItem(annoKey(), JSON.stringify(annos))
  : localStorage.removeItem(annoKey());

// every text node under #write, with its offset into the concatenated text
function textNodes() {
  const w = document.createTreeWalker(write, NodeFilter.SHOW_TEXT);
  let full = '', nodes = [];
  for (let n; n = w.nextNode();) { nodes.push([n, full.length]); full += n.nodeValue }
  return { full, nodes };
}

function paintAnnos() {
  if (!window.Highlight) return;   // ponytail: engines without the API just don't paint
  annoRanges = [];
  const { full, nodes } = textNodes();
  const plain = new Highlight(), noted = new Highlight();
  for (const a of annos) {
    let idx = -1;
    for (let k = 0; k <= a.occ; k++) { idx = full.indexOf(a.text, idx + 1); if (idx < 0) break }
    if (idx < 0) continue;
    const r = document.createRange(), end = idx + a.text.length;
    for (const [n, at] of nodes) {
      if (at <= idx && idx < at + n.length) r.setStart(n, idx - at);
      if (at < end && end <= at + n.length) r.setEnd(n, end - at);
    }
    (a.note ? noted : plain).add(r);
    annoRanges.push({ r, a, idx });
  }
  CSS.highlights.set('anno', plain);
  CSS.highlights.set('anno-note', noted);
}

// turn the current (or right-click-captured) selection into an annotation
function annotate(note) {
  // An open editor has emptied its block, so textNodes() below is missing that
  // block's text and every occurrence after it counts one too few. The
  // highlight lands on the wrong copy of the phrase — and `occ` goes to
  // localStorage, so it is wrong for good. Select-then-annotate stays reachable
  // in edit mode because the click handler bows out on a non-empty selection.
  if (editing) return;
  const range = selRange || (getSelection().rangeCount ? getSelection().getRangeAt(0) : null);
  selRange = null;
  if (!range) return;
  const { full, nodes } = textNodes();
  let start = -1, end = -1;
  for (const [n, at] of nodes) {
    if (!range.intersectsNode(n)) continue;
    if (start < 0) start = at + (n === range.startContainer ? range.startOffset : 0);
    end = at + (n === range.endContainer ? range.endOffset : n.length);
  }
  if (start < 0 || end <= start) return;
  const text = full.slice(start, end);
  let occ = 0;
  for (let i = full.indexOf(text); i >= 0 && i < start; i = full.indexOf(text, i + 1)) occ++;
  const a = { text, occ, note };
  annos.push(a);
  saveAnnos();
  paintAnnos();
  getSelection().removeAllRanges();
  return a;
}

// show a fixed panel at (x, y), pulled back inside the window if it overflows
function placeAt(el, x, y) {
  Object.assign(el.style, { display: 'block', left: x + 'px', top: y + 'px' });
  const r = el.getBoundingClientRect();
  if (r.right > innerWidth) el.style.left = innerWidth - r.width - 8 + 'px';
  if (r.bottom > innerHeight) el.style.top = innerHeight - r.height - 8 + 'px';
}

// click a highlight → edit its note / remove it
const noteBox = document.getElementById('note');
const noteText = document.getElementById('note-text');
let noteHit = null;

function openNote(hit, x, y) {
  noteHit = hit;
  noteText.value = hit.a.note || '';
  placeAt(noteBox, x, y);
  noteText.focus();
}
function closeNote() {
  if (noteBox.style.display !== 'block') return;
  noteBox.style.display = 'none';
  noteHit = null;
  paintAnnos();   // note added/emptied may move it between the two highlight styles
}
noteText.oninput = () => {
  if (!noteHit) return;
  noteHit.a.note = noteText.value.trim();
  saveAnnos();
};
document.getElementById('note-del').onclick = () => {
  annos = annos.filter(a => a !== noteHit?.a);
  saveAnnos();
  closeNote();
};

// one click listener on #write: an image opens the lightbox, anything
// else may have landed on a highlight
const lightbox = document.getElementById('lightbox');
write.addEventListener('click', e => {
  if (e.target.tagName === 'IMG') {
    e.preventDefault();   // an <a><img></a> must not also open the link
    lightbox.querySelector('img').src = e.target.src;
    return lightbox.style.display = 'grid';
  }
  if (getSelection().toString()) return;   // finishing a selection, not clicking
  const pos = document.caretRangeFromPoint?.(e.clientX, e.clientY);
  if (!pos) return;
  const hit = annoRanges.find(({ r }) => {
    try { return r.comparePoint(pos.startContainer, pos.startOffset) === 0 } catch { return false }
  });
  if (hit) openNote(hit, e.clientX + 6, e.clientY + 6);
});
lightbox.onclick = () => lightbox.style.display = 'none';

// --- in-place editing (⌘E) -----------------------------------------------------
// A block's rendered element carries the source lines it came from (data-ls /
// data-le, stamped in the md core rule above). Clicking it in edit mode swaps
// the element for a textarea holding exactly those lines; committing splices
// them back and writes the file. No HTML→Markdown round trip anywhere.
let editing = null;   // { ta, ls, le, before, append? } while a block is open
// An external reload that arrived while the editor was dirty, parked until it
// closes. See onOpen above and closeEditor below.
let held = null;

// Put the block back — or apply a reload we held while it was open.
// Applying a held reload REPLACES the document, so anything typed into the
// textarea goes with it. That used to happen in total silence: show()'s own
// `editLost` branch is skipped because `editing` is nulled first, so the net
// effect was round 1's instant discard, delayed, with a reassuring message in
// the middle. There is nowhere to put the text — say so instead of pretending.
function closeEditor() {
  const ed = editing;
  editing = null;
  const d = held;
  held = null;
  if (d && ed && ed.ta.value !== ed.before) toast(t('editLost'));
  // Tracked like a commit. This re-render has the same window doCommit's does —
  // `editing` is already null while show() is still working — and Escape is the
  // one caller that does not await it. A click landing in that window opened an
  // editor, and the still-suspended show() then reached paintAdd() with
  // `editing` set and skipped it: the "add something here" line disappeared for
  // the rest of the session. Resolving to a zero delta keeps the joining click
  // able to find the block it aimed at.
  return committing = (d ? show(d.text, d) : show(source, { ...ctx, keepScroll: true }))
    .then(() => ({ ls: Infinity, delta: 0 }))
    .finally(() => { committing = null });
}

// Editing needs a real file behind the document: the main process writes
// whatever it currently has open, and browser mode has no write path at all.
const canEdit = () => !!native && !!ctx.dir;

// The main process answers every write with a verdict token. Each alphabet used
// to be declared only in a comment over there and decoded by a ternary chain
// over here — three chains for two alphabets, each defaulting to the pessimistic
// case, so a token main.js gained tomorrow would surface as a flat "save failed"
// with no diagnostic and nothing red anywhere. One table, one decoder, and an
// unrecognised token is SHOWN rather than laundered.
const VERDICT = {
  save: { conflict: 'saveConflict', encoding: 'saveEncoding', error: 'saveFail' },
  cfg: { badconfig: 'cfgBad', error: 'cfgWriteFail' },
};
const verdict = (r, kind) => {
  const k = VERDICT[kind][r];
  // The suite matches toast text against t(k) exactly, so a known token must
  // render byte-identically; only the unknown case carries the token along.
  return k ? t(k) : t(VERDICT[kind].error) + ' (' + r + ')';
};

// Block ↔ source lines, in one place. Everything that knows how a rendered
// block maps to source lines and back lives in these two functions: the
// fmLines offset, markdown-it's own line splitting (lines/term), the
// list-token overshoot, and per-line ending preservation. Callers never add
// fmLines or touch terminators themselves.
// `src`/`fm` default to the open document; passing them explicitly is what
// makes these testable without a window — every rule below is a pure function
// of a string, and until they took the source as an argument the only way to
// exercise CRLF, lone CR, the list overshoot or the tail rule was to open a
// real file over IPC and write it back to disk.
function blockRange(el, src = source, fm = fmLines) {
  const ls = +el.dataset.ls + fm;
  let le = +el.dataset.le + fm;
  // markdown-it's two list tokens end PAST the blank line that terminates the
  // list: measured, a two-item list on lines 4-5 maps [4,7]. Headings,
  // paragraphs, fences, blockquotes and tables all map exactly — only lists.
  // Slicing that verbatim opened every list with a phantom empty last line and
  // parked the caret on it, and committing anything typed there overwrote the
  // blank separator, so the paragraph below was absorbed into the list.
  const all = lines(src);
  while (le > ls + 1 && !all[le - 1].trim()) le--;
  // terminators off: a textarea cannot hold a CR anyway (Chromium normalizes
  // its value on read), so leaving one in would make `text === ed.before` in
  // commitEdit permanently false and turn a no-op click into a rewrite.
  // ponytail: a block whose *interior* mixes endings collapses to one ending
  // when edited — same reason. A no-op on it still writes nothing.
  return { ls, le, text: all.slice(ls, le)
    .map(l => l.slice(0, l.length - term(l).length)).join('\n') };
}
// Splice edited text back over [ls, le). Interior new lines take the block's
// own ending; the last keeps the original range's tail, which is empty at a
// file with no final newline.
function spliceRange(ls, le, text, src = source) {
  const all = lines(src), old = all.slice(ls, le);
  const nl = term(old[0]) || '\n', tail = term(old.at(-1));
  all.splice(ls, le - ls,
    ...text.split('\n').map((l, i, a) => l + (i < a.length - 1 ? nl : tail)));
  return all.join('');
}

// The editor grows with its text via `field-sizing: content` (see #write .ed)
// — no oninput measuring pass, and no reflow flicker. rows defaults to 2, and
// field-sizing treats that as the MINIMUM, so a one-line heading opened two
// lines tall and pushed the rest of the page down. One line, then grow.
function makeEditor(value) {
  const ta = document.createElement('textarea');
  ta.className = 'ed';
  ta.rows = 1;
  // Every other field in the app sets this in the markup. Red squiggles under
  // ## and ](url) are pure "you are typing into a form".
  ta.spellcheck = false;
  ta.value = value;
  // catch: nothing awaits this one, so a rejection from the re-render it
  // triggers surfaces as an unhandled rejection instead of anything useful.
  ta.onblur = () => commitEdit().catch(() => {});   // click away, ⌘Enter, window blur
  ta.onkeydown = e => {
    if (e.key === 'Escape') {              // discard, and keep the global Esc out of it
      e.stopPropagation();
      // show() and closeEditor() both announce this same loss on their own
      // paths; the one the user triggers deliberately was the silent one.
      if (ta.value !== editing?.before) toast(t('editLost'));
      closeEditor();                       // nulls `editing` before the re-render, so blur finds nothing
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      ta.blur();
    } else if (e.key === 'Tab') {
      // Tab used to move focus out, which fires blur, which commits and writes
      // the file — indenting a fenced block saved it instead. execCommand is
      // deprecated but it is the only insert that keeps the textarea's native
      // undo stack, so ⌘Z still walks back through what you typed.
      e.preventDefault();
      document.execCommand('insertText', false, '  ');
    }
  };
  return ta;
}

// How many characters of RENDERED text sit before the click. The annotation
// code two hundred lines up already leans on caretRangeFromPoint the same way.
function caretAt(el, e) {
  const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
  if (!r || !el.contains(r.startContainer)) return null;
  const pre = document.createRange();
  pre.setStart(el, 0);
  pre.setEnd(r.startContainer, r.startOffset);
  return pre.toString().length;
}

function editBlock(el, at) {
  if (editing) return commitEdit();        // the re-render invalidates `el` anyway
  const { ls, le, text: value } = blockRange(el);
  const ta = makeEditor(value);
  // a fence stamps its <code>; the element that owns the block is the <pre>
  const host = el.tagName === 'CODE' ? el.closest('pre') : el;
  // Emptied and reused rather than replaced: everything the theme gives this
  // element — size, weight, colour, margins, a blockquote's rule, a pre's
  // background — keeps applying, and .ed inherits it. Replacing it was what
  // made the editor a grey monospace box unrelated to the text under it.
  // A <table> is the exception: CSS table fixup wraps a stray textarea child
  // in an anonymous cell and the layout comes apart, so a table still swaps
  // out — and monospace is the right font for pipe-aligned source anyway.
  if (host.tagName === 'PRE') ta.wrap = 'off';   // the <pre> scrolls long lines; match it
  // Hold the block's rendered height as a floor. Source and render disagree by
  // a lot in both directions — measured on a pasted data-URI image, 407px
  // rendered against 2662px of wrapped source; on a plain ![](path) and on a
  // mermaid diagram it collapses the other way, 407px to 26px and 165px to
  // 77px, and everything below jumps a screen. Nothing to clean up: closing
  // re-renders the document and throws this node away.
  // border-box, or the pin backfires: min-height sizes the CONTENT box, so on a
  // theme that pads its headings the block grows by that padding and shifts the
  // page down — the exact thing the pin is here to stop.
  // ...and divide by the zoom. #write carries zoom: var(--z), the font-size
  // control, so getBoundingClientRect returns POST-zoom pixels while a
  // min-height is written in the element's own pre-zoom ones. At the default
  // --z of 1.2 the pin made a 26px heading 37.44px and pushed everything below
  // it down 6px — measured, and the reason this needs its own assertion.
  const z = +getComputedStyle(write).zoom || 1;
  const floor = { boxSizing: 'border-box',   // min-height sizes the CONTENT box
                  minHeight: host.getBoundingClientRect().height / z + 'px' };
  // A table swaps out, so both the floor and the marker go on the textarea —
  // #write .editing matches either. Written on the host they went to a node
  // replaceWith was about to drop, and a 95px table opened as an 86px box:
  // the collapse the floor exists to stop, on the one host it did not cover.
  if (host.tagName === 'TABLE') {
    ta.classList.add('editing');
    // The table's own margins too, not just its height: #write > .ed carries a
    // 1em default that is not what the theme gives a table, so the block below
    // moved even with the floor in place. Same /z as the floor — computed
    // lengths come back post-zoom and go back in pre-zoom.
    const cs = getComputedStyle(host);
    Object.assign(ta.style, floor, {
      marginTop: parseFloat(cs.marginTop) / z + 'px',
      marginBottom: parseFloat(cs.marginBottom) / z + 'px',
    });
    host.replaceWith(ta);
  } else {
    Object.assign(host.style, floor);
    host.textContent = '';
    host.append(ta);
    host.classList.add('editing');
  }
  editing = { ta, ls, le, before: value };
  ta.focus();
  // Land the caret where the click did. The old unconditional end-of-block put
  // it three hundred characters from the word you meant to fix, which is the
  // single loudest "this is a form field, not your document" signal left.
  // `at` counts characters of RENDERED text before the click; source and
  // rendered agree exactly for a marker-free paragraph and drift by the width
  // of whatever markup precedes the click otherwise, so clamp and accept the
  // drift — being near the word beats being at the end of the block.
  // A fence's rendered text starts one line into what the editor shows —
  // whether the click hit the <code> or the <pre>'s padding (both carry the
  // stamp now) — so put the opening fence line back before clamping.
  const off = at == null ? null
            : at + (host.tagName === 'PRE' ? value.indexOf('\n') + 1 : 0);
  const to = off == null ? value.length : Math.min(off, value.length);
  ta.setSelectionRange(to, to);
}

// The "add something here" line at the end of the document — the supplement
// entry point. Range is resolved at commit time, not now, so trailing blank
// lines can't drift the insertion point.
function appendBlock() {
  if (editing) return commitEdit();
  const ta = makeEditor('');
  // A <p> so the new text is typed in the body font at body size, like every
  // other block. The dashed placeholder itself would have lent it opacity .4.
  const host = document.createElement('p');
  host.className = 'editing';
  host.append(ta);
  document.getElementById('add-block').replaceWith(host);
  editing = { ta, before: '', append: true };
  ta.focus();
}

// The in-flight commit, from the moment one starts until the page it triggers
// has finished re-rendering. Module scope, NOT a flag on `editing`: the no-op
// path calls closeEditor() before doCommit's first await, so `editing` is
// already null while show() is still working. A flag living on `editing` is
// unreachable in exactly that window, and a click landing in it falls through
// to "nothing is open" and edits a block the render is about to throw away.
let committing = null;

// Resolves to { ls, delta } once the block is closed and the page re-rendered:
// `delta` is how many lines the document grew or shrank at `ls`, which is all a
// caller needs to find a block that used to sit below the edit. Resolves to null
// when the save was refused and the editor is still open.
// Callers race by construction: clicking block B blurs A's textarea, so the
// blur handler's commit is already running by the time the click arrives. The
// second caller joins the first instead of starting or skipping a commit.
function commitEdit() {
  if (committing) return committing;
  const ed = editing;
  if (!ed) return Promise.resolve(null);
  return committing = doCommit(ed).finally(() => { committing = null });
}

async function doCommit(ed) {
  const text = ed.ta.value;
  // an append lands at the end of the file, so nothing is below it to shift
  const at = ed.append ? Infinity : ed.ls;
  if (text === ed.before) {                       // nothing typed — put the block back
    await closeEditor();   // owns `committing` for its own re-render, see there
    return { ls: at, delta: 0 };
  }
  let next;
  if (ed.append) {
    // trailing blank lines go — but \s*$ also ate a hard break's two spaces
    const body = source.replace(/(\r\n|\r|\n)+$/, '');
    // the ending the document actually uses at its end, not a hardcoded \n
    const nl = lines(source).map(term).filter(Boolean).at(-1) || '\n';
    next = (body ? body + nl + nl : '') + text.split('\n').join(nl) + nl;
  } else {
    next = spliceRange(ed.ls, ed.le, text);
  }
  // dir/name: which document the renderer thinks this is. Main writes `current`
  // either way — this only lets it refuse when that is a different file.
  // catch, because a rejected invoke left the commit flag set and no toast: a
  // textarea that can never be committed and never be discarded.
  let r;
  try { r = await native.saveDoc({ text: next, baseline: source, dir: ctx.dir, name: ctx.name }) }
  catch { r = 'error' }
  if (r !== 'ok') {
    // leave the textarea and its content alone — the user's words are in there
    toast(verdict(r, 'save'));
    return null;
  }
  editing = null;
  // A reload held while this save was in flight is superseded by what we just
  // wrote — applying it later would revert the edit that just succeeded.
  held = null;
  // The whole document re-renders on every commit. Measured before deciding to
  // do anything smarter: 71ms for 147KB / 3601 blocks of prose, code fences and
  // tables. Not worth a partial-render path, which would have to re-stamp every
  // data-ls below the edit. Diagrams are the exception and are already recorded
  // at the mermaid comment in render() — that cost is not this one.
  await show(next, { ...ctx, keepScroll: true });
  return { ls: at, delta: ed.append ? 0 : text.split('\n').length - (ed.le - ed.ls) };
}

// Appended after every render, so it survives re-renders and theme switches.
function paintAdd() {
  document.getElementById('add-block')?.remove();
  if (!document.body.classList.contains('edit') || !canEdit() || editing) return;
  const d = document.createElement('div');
  d.id = 'add-block';
  d.textContent = t('addBlock');
  write.append(d);
}

function setEdit(on) {
  if (on && !canEdit()) return;
  document.body.classList.toggle('edit', on);
  if (!on) commitEdit();
  paintAdd();
}
document.getElementById('edit').onclick = () =>
  setEdit(!document.body.classList.contains('edit'));

// Capture phase: in edit mode a click means "edit this block", so it must beat
// #write's own bubble listener (lightbox, note popup) and must not follow links.
write.addEventListener('click', async e => {
  if (!document.body.classList.contains('edit')) return;
  if (e.target.tagName === 'TEXTAREA') return;
  // The ⧉ button keeps its job. Intercepting here killed its own onclick
  // (stopPropagation in the capture phase stops the target's listeners too)
  // and then toasted "cannot be edited in place" over a failed copy.
  if (e.target.classList.contains('copy')) return;
  if (getSelection().toString()) return;   // finishing a selection, not clicking
  e.stopPropagation();
  e.preventDefault();
  const add = e.target.id === 'add-block';
  const el = add ? null : e.target.closest('[data-ls]');
  // Measured here, before anything can re-render: the element the click landed
  // in is the only place the offset exists.
  const caret = el && caretAt(el, e);
  // `committing` and not just `editing`: see the comment on it — during a
  // no-op close the editor is already gone while the re-render is not.
  // Raw HTML blocks, $$…$$ math and footnote definitions render through rules
  // that drop the token's attributes, so the src_lines stamp never reaches the
  // DOM and closest() finds nothing. Say so instead of eating the click and
  // letting the user conclude edit mode is broken.
  // ponytail: the alternative is wrapping those three renderers, which risks
  // KaTeX and the themes' own selectors for a block type nobody edits often.
  if (!el && !add && e.target !== write) toast(t('notEditable'));
  if (!editing && !committing) return add ? appendBlock() : el && editBlock(el, caret);
  // Something is already open, so this click has to close it first — and that
  // re-renders, which throws `el` away. Its line number is what survives,
  // shifted by whatever the commit did to the line count above it. Without
  // this the click was simply swallowed and moving to the next block took two.
  const ls0 = el && blockRange(el).ls;
  const r = await commitEdit();
  // `editing` too: a fast double-click sends both handler invocations into the
  // same in-flight commit, and the second used to reach editBlock, hit its own
  // "already editing" guard and no-op-close what the first had just opened.
  if (!r || editing) return;               // refused, or someone already reopened
  if (add) return appendBlock();
  if (ls0 == null) return;                 // clicked the margin, not a block
  const tgt = write.querySelector(`[data-ls="${(ls0 > r.ls ? ls0 + r.delta : ls0) - fmLines}"]`);
  if (tgt) editBlock(tgt, caret);
}, true);

// --- history: ⌘[ back / ⌘] forward across opened files --------------------------
// navTo holds the path a ⌘[/⌘] is waiting on — not a bare flag: the open is an
// async round trip, and a second press before it lands must not be mistaken for
// a fresh navigation (that wipes the forward stack).
let histBack = [], histFwd = [], histCur = null, navTo = null;
function trackHist(p) {
  if (navTo) { if (navTo === p) navTo = null; histCur = p; return }
  // Capped like recents two hundred lines down, and for the same reason:
  // this is the only container in the app that grew for the whole session
  // with nothing ever trimming it. Measured at 198 entries after 200 opens.
  // Oldest end, so ⌘[ keeps the depth anyone actually walks back.
  if (histCur && histCur !== p) { histBack = [...histBack, histCur].slice(-30); histFwd = [] }
  histCur = p;
}
async function goHist(back) {
  const from = back ? histBack : histFwd, to = back ? histFwd : histBack;
  if (!from.length || navTo) return;   // one navigation in flight at a time
  const target = from.pop();
  to.push(histCur);
  navTo = target;
  if (!await native.openPath(target)) { to.pop(); navTo = null }   // file gone — stay put
}

// --- toast: one-line feedback, fades out by itself -----------------------------
// `toastT` doubles as the "a fade is still pending" flag — 0 once it has run.
let toastT = 0, toastSticky = false;
// `sticky` skips the fade: for a state that does NOT heal in 1.6 seconds, a
// message that disappears is worse than none (see show()'s render catch).
function toast(msg, sticky) {
  const el = document.getElementById('toast');
  // A second message inside the fade window used to replace the first with no
  // trace: two unopenable files in a row showed only the second, and the first
  // was unrecoverable. Stack instead of clobber — the window bounds the growth.
  el.textContent = toastT && !toastSticky && el.textContent && el.textContent !== msg
    ? el.textContent + ' · ' + msg : msg;
  el.style.opacity = 1;
  clearTimeout(toastT);
  toastSticky = !!sticky;
  toastT = sticky ? 0 : setTimeout(() => { el.style.opacity = 0; toastT = 0 }, 1600);
}

// --- export annotations → xxx.notes.md ----------------------------------------
// Painted ones come out in document order; orphans (text edited away) follow.
function annoMarkdown() {
  const painted = [...annoRanges].sort((x, y) => x.idx - y.idx).map(h => h.a);
  const list = [...painted, ...annos.filter(a => !painted.includes(a))];
  return `# ${stem(ctx.name || 'untitled')} — ${t('annoTitle')}\n\n`
    + list.map(a => `> ${a.text.trim().replace(/\n/g, '\n> ')}\n`
      + (a.note ? `\n${a.note}\n` : '')).join('\n');
}
const exportToast = r => { if (r !== 'cancel') toast(t(r === 'ok' ? 'exported' : 'exportFail')) };

async function doExport() {
  if (!annos.length) return toast(t('noAnnosToast'));
  const name = stem(ctx.name || 'notes') + '.notes.md';
  // .catch: a rejected showSaveDialog was an unhandled rejection with no toast
  exportToast(await native.exportAnnos({ name, content: annoMarkdown() }).catch(() => 'error'));
}

async function doPdf() {
  const name = stem(ctx.name || 'document') + '.pdf';
  exportToast(await native.exportPdf({ name }).catch(() => 'error'));
}

// ⌘J — ask about the whole document, no selection needed; the model gets the
// outline in a fenced user turn (never the system turn — see docContext in
// main.js) and read_document/search_document to dig in.
function openAskDoc() {
  selected = '';
  if (!openPanel(t('askDoc'))) return;
  Object.assign(askInput, { hidden: false, value: '', placeholder: t('askAnything') });
  askInput.focus();
}

// --- find in page (⌘F, Electron only — the plain browser has its own) ----------
const findIn = document.getElementById('find-in');
const findCount = document.getElementById('find-count');

function openFind() {
  document.body.classList.add('find');
  findIn.select();
  findIn.focus();
  if (findIn.value) native.find({ text: findIn.value });
}
function closeFind() {
  if (!document.body.classList.contains('find')) return;
  document.body.classList.remove('find');
  native.stopFind();
  findCount.textContent = '';
}
const findStep = forward => findIn.value && native.find({ text: findIn.value, forward });
findIn.oninput = () => {
  if (findIn.value) native.find({ text: findIn.value });
  else { native.stopFind(); findCount.textContent = '' }
};
findIn.onkeydown = e => { if (e.key === 'Enter') findStep(!e.shiftKey) };
// mousedown would steal focus from the input — keep typing between clicks
for (const [id, fn] of [['find-prev', () => findStep(false)], ['find-next', () => findStep(true)],
                        ['find-x', closeFind]]) {
  const b = document.getElementById(id);
  b.onmousedown = e => e.preventDefault();
  b.onclick = fn;
}
native?.onFindResult(({ active, total }) => findCount.textContent = `${total ? active : 0}/${total}`);

// --- select text, right-click, ask -------------------------------------------
// Add a key here to add an action. The label is that i18n key, the prompt is the
// same key + 'P' (explain/explainP) — both resolved through t() at use time.
const ACTIONS = ['explain', 'translate'];

const menu = document.getElementById('menu');
const askBody = document.getElementById('ask-body');
const askInput = document.getElementById('ask-input');
const askStop = document.getElementById('ask-stop');
// Stop the answer, keep the panel and keep what has arrived. Deliberately does
// NOT bump `run` the way closeAsk() does: main's ask() returns the history on
// the cancel path with the orphan tool_calls already shed, so letting send()
// come home normally is what keeps `convo` valid for the next question. Bumping
// it would drop that history and leave a user turn with no reply behind it.
askStop.onclick = () => native?.askCancel();
let selected = '';

let menuQ;
function buildMenu() {
  // Highlighting needs the Custom Highlight API (all Electron builds, most
  // browsers) — offering it where nothing can paint would pile up invisible,
  // undeletable annotations. The AI actions need the Electron shell (API key).
  menu.innerHTML = (!window.Highlight ? '' : `<button data-a="hl">${t('hl')}</button>`
    + `<button data-a="note">${t('hlNote')}</button>`)
    + (!native ? '' : (window.Highlight ? `<div class="cut"></div>` : '')
      + ACTIONS.map((k, i) => `<button data-i="${i}">${t(k)}</button>`).join('')
      + `<input placeholder="${t('askAnything')}">`);
  menuQ = menu.querySelector('input');
  if (!menuQ) return;
  menuQ.onkeydown = ev => {
    const q = menuQ.value.trim();
    if (ev.key !== 'Enter' || !q) return;
    if (!openPanel(q.length > 14 ? q.slice(0, 14) + '…' : q)) return;
    askInput.hidden = true;
    send(t('freeP')(selected, q), q);
  };
}

write.addEventListener('contextmenu', e => {
  selected = getSelection().toString().trim();
  // nothing to offer (browser with no Highlight API and no shell) — leave the
  // native menu alone rather than covering it with an empty card
  if (!selected || !menu.children.length) return;
  e.preventDefault();
  // buttons may collapse the selection on click — keep the range for annotate()
  selRange = getSelection().getRangeAt(0).cloneRange();
  placeAt(menu, e.clientX, e.clientY);
  if (menuQ) { menuQ.value = ''; menuQ.focus() }   // type a question right away
});
addEventListener('mousedown', e => {
  if (!menu.contains(e.target)) menu.style.display = 'none';
  if (!noteBox.contains(e.target)) closeNote();
});

// convo is the running conversation; the main process prepends the system turn
// and appends the tool turns, then hands the whole thing back.
let convo = [], live = null, liveText = '', run = 0;

const bubble = (cls, html) => {
  const d = document.createElement('div');
  d.className = 'b ' + cls;
  d.innerHTML = html;
  askBody.append(d);
  d.scrollIntoView({ block: 'end' });
  return d;
};

// One render per frame, not per chunk. mdChat.render() re-parses the WHOLE
// answer every time, so per-chunk was cleanly O(n^2): measured on 60-byte
// chunks, a 30KB answer full of tables cost 1564ms in total and a 60KB one
// 6264ms, with the last render alone crossing the frame budget at 20.5ms.
// Coalescing to a frame cuts the 30KB case 7.9x (1564 -> 200ms) and leaves the
// final render identical — nothing between two paints was ever on screen.
// (An earlier comment here said a throttle would buy nothing. That was measured
// on 12KB of prose, which is the one shape where it is true.)
let paintReq = 0;
const paintLive = () => {
  paintReq = 0;
  if (!live) return;
  // Follow the answer down, but only from the bottom: scrolling up to re-read
  // something must not be yanked back by the next chunk. Before this, a long
  // answer streamed off the bottom of the panel and you had to chase it.
  const stick = askBody.scrollHeight - askBody.scrollTop - askBody.clientHeight < 40;
  live.className = 'b bot';        // drop `wait`: it is display:flex, for dots
  live.innerHTML = mdChat.render(liveText);
  if (stick) askBody.scrollTop = askBody.scrollHeight;
};
// Both places that retire `live` must land the last frame's text first, or the
// chunks that arrived since the previous paint are simply never rendered.
const flushLive = () => { if (paintReq) { cancelAnimationFrame(paintReq); paintLive() } };
native?.onChunk(text => {
  // a tool call closes the current bubble; the next chunk starts a fresh one
  if (!live) { liveText = ''; live = bubble('bot', '') }
  liveText += text;
  paintReq ||= requestAnimationFrame(paintLive);
});
// `note` only ever arrives for `remember`, and it is model-chosen text lifted
// out of an untrusted document — esc() it, same as every other model string here.
native?.onTool((name, note) => {
  flushLive();
  // ASCII colon on purpose: the tool name is an English identifier in both languages
  bubble('tool', `⚙ ${esc(name)}${note ? ': ' + esc(note) : ''}`);
  live = null;
});

async function send(text, shown = text) {
  bubble('me', esc(shown));
  convo.push({ role: 'user', content: text });

  liveText = '';
  live = bubble('bot wait', '<i></i><i></i><i></i>');
  // Emptied HERE, not in the tail below. The tail runs after the whole answer
  // has streamed, so the question you just sent sat in the box — greyed out,
  // for as long as the reply took — while an identical copy of it was already
  // painted as a bubble right above.
  askInput.value = '';
  askInput.disabled = true;
  askStop.hidden = false;

  const my = ++run;
  // Sibling of commitEdit's wedge, and the last `native.*` await with durable
  // state and no catch. A rejected invoke (a hand-edited `"baseURL": 123` makes
  // ask() throw on baseURL.includes before any try) left askInput.disabled true
  // forever — and openPanel() returns false while it is, so every later ⌘J and
  // right-click → Explain silently did nothing.
  let r;
  try { r = await native.ask(convo) } catch (e) { r = { error: '' + (e.message || e) } }
  // Closed (or superseded) while we waited: no focus theft into an off-screen
  // panel, no stale re-enable, no clobbering a fresh convo with this one's.
  if (my !== run) return;
  if (r.history) convo = r.history;
  if (r.error) bubble('bot', `<pre style="opacity:.6">${esc(r.error)}</pre>`);

  flushLive();
  live = null;
  askStop.hidden = true;
  Object.assign(askInput, { disabled: false, hidden: false,
                            placeholder: t('followUp') });   // ⌘J's first-ask hint is spent now
  askInput.focus();
}

// Opens the side panel fresh for a new conversation. False while an answer
// is still streaming — don't interleave two conversations.
function openPanel(title) {
  menu.style.display = 'none';
  if (askInput.disabled) return false;
  document.getElementById('ask-title').textContent = title;
  document.getElementById('ask-quote').textContent = selected;
  document.body.classList.add('ask');
  askBody.innerHTML = '';
  askStop.hidden = true;
  convo = [];
  return true;
}

// The panel input is the follow-up line, and nothing else: every action send()s
// its own first message with the selection already folded in, and ⌘J has no
// selection to fold. So whatever is typed here goes through verbatim. Bound once
// at startup — the input is in the HTML and outlives every conversation.
askInput.onkeydown = ev => {
  const q = askInput.value.trim();
  if (ev.key === 'Enter' && q) send(q);
};

menu.onclick = e => {
  const act = e.target.dataset?.a;
  if (act) {
    menu.style.display = 'none';
    const x = parseFloat(menu.style.left), y = parseFloat(menu.style.top);
    const a = annotate('');
    if (act === 'note' && a) {
      const hit = annoRanges.find(h => h.a === a);
      if (hit) openNote(hit, x, y);
    }
    return;
  }
  const i = e.target.dataset?.i;
  if (i === undefined) return;

  const key = ACTIONS[i];
  if (!openPanel(t(key))) return;
  // hidden until the answer lands: send() unhides it as the follow-up line
  askInput.hidden = true;
  send(`${t(key + 'P')}\n\n${selected}`, t(key));
};

// Closing the panel means "I'm done" — so it must also stop the answer. Two doors
// lead here (the ✕ and Esc via closeAll), hence one shared closer.
function closeAsk() {
  if (!document.body.classList.contains('ask')) return;   // idempotent: the ✕ takes a second click
  document.body.classList.remove('ask');
  askStop.hidden = true;
  run++;                       // the in-flight reply must not come home
  native?.askCancel();
  askInput.disabled = false;   // openPanel()'s gate — a new conversation, now
  live = null;
}
document.getElementById('ask-close').onclick = closeAsk;

// --- quick open (⌘P): recent files + md files beside the current one ---------
// Recents live in localStorage as full paths; the main process only opens what
// the panel picks (and validates extension + existence on its side).
const recents = () => { try { return JSON.parse(localStorage.mdreadRecents) || [] } catch { return [] } };
const rememberRecent = p =>
  localStorage.mdreadRecents = JSON.stringify([p, ...recents().filter(x => x !== p)].slice(0, 30));

const quickIn = document.getElementById('quick-in');
const quickList = document.getElementById('quick-list');
const base = p => p.split(/[\\/]/).pop();
let qItems = [], qShown = [], qSel = 0, qCapped = '';   // '' or the notice line

// The workspace folder (⇧⌘O), if one is set: every md under it feeds ⌘P.
// Persisted, so the folder you work in survives a restart.
const folder = () => localStorage.mdreadFolder || '';
// Picking a folder shows its tree — ⌘P still searches it, but seeing what you
// just opened beats being dropped into a search box.
native?.onFolder(d => {
  localStorage.mdreadFolder = d;
  buildTree();
  setSide(true);
  document.body.classList.add('outline');
});

async function openQuick() {
  // normalize like fileKey(): at the filesystem root ctx.dir is '/', and the
  // naive join emits '//a.md', which no longer matches the tree's '/a.md' —
  // the Set stops deduping and ⌘P lists the open file twice
  const dir = ctx.dir?.replace(/\/+$/, '');
  const here = fileKey();
  const sibs = ctx.dir ? (await native.listDir(ctx.dir)).map(n => dir + '/' + n) : [];
  // the truncation matters most here: a search box is where you go *because*
  // you cannot find a file, and a short list reads as "it isn't there"
  const tree = folder() ? await native.listTree(folder()) : { files: [], capped: false };
  // Same reasoning for `unreadable`: a folder the walk was refused is missing
  // rows the user can see in Finder, and silence reads as "it isn't there".
  qCapped = [tree.capped && t('treeCapped'), tree.unreadable && t('treeUnreadable')]
    .filter(Boolean).join(' · ');
  qItems = [...new Set([...recents(), ...tree.files, ...sibs])].filter(p => p !== here);
  quickIn.value = '';
  qFilter();
  document.body.classList.add('quick');
  quickIn.focus();
}

// subsequence match ("rdm" hits README.md); file-name hits rank above path hits
const fuzzy = (q, s) => { let i = 0; for (const c of s) if (c === q[i]) i++; return i === q.length };
function qFilter() {
  const q = quickIn.value.trim().toLowerCase();
  qShown = qItems.filter(p => fuzzy(q, p.toLowerCase()))
    .sort((a, b) => fuzzy(q, base(b).toLowerCase()) - fuzzy(q, base(a).toLowerCase()));
  qSel = 0;
  // the notice carries no data-i, which is what keeps it out of both the click
  // handler and the arrow-key selection below
  quickList.innerHTML = (qCapped ? `<div class="note">${esc(qCapped)}</div>` : '')
    + qShown.slice(0, 50).map((p, i) =>
    `<div data-i="${i}"${i ? '' : ' class="on"'}>${esc(base(p))}<small>${esc(p.slice(0, -base(p).length - 1))}</small></div>`
  ).join('');
}

async function qOpen(p) {
  document.body.classList.remove('quick');
  if (!await native.openPath(p))   // file is gone — forget it
    localStorage.mdreadRecents = JSON.stringify(recents().filter(x => x !== p));
}

quickIn.oninput = qFilter;
quickIn.onkeydown = e => {
  const rows = quickList.querySelectorAll('[data-i]');   // skips the truncation notice
  const n = rows.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!n) return;
    qSel = (qSel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
    rows.forEach((d, i) => d.classList.toggle('on', i === qSel));
    rows[qSel].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && qShown[qSel]) qOpen(qShown[qSel]);
};
quickList.onclick = e => {
  const d = e.target.closest('[data-i]');
  if (d) qOpen(qShown[+d.dataset.i]);
};

// --- file tree (sidebar, second tab) -----------------------------------------
// listTree hands back flat absolute paths, so the nesting is derived here — no
// second IPC, and <details> supplies the collapsing without a line of JS.
const sideNav = document.getElementById('outline');
const filesBox = document.getElementById('side-files');

// paths → { dirs: {name: node}, files: [[name, path]] }, sorted, relative to dir
function groupTree(paths, dir) {
  const mk = () => ({ dirs: {}, files: [] });
  const root = mk();
  // a workspace at '/' already ends in the separator — +1 would eat the label's
  // first character (and for '/' itself, the whole name)
  const cut = dir.replace(/\/+$/, '').length + 1;
  for (const p of [...paths].sort()) {
    const parts = p.slice(cut).split('/');
    let n = root;
    for (const d of parts.slice(0, -1)) n = n.dirs[d] ||= mk();
    n.files.push([parts.at(-1), p]);
  }
  return root;
}
// Which directories are folded shut. buildTree() re-renders the whole pane —
// on every Files-tab click, every language toggle, every folder pick — so with
// `<details open>` hard-coded, any fold was thrown away on the next render.
// Session-only on purpose: a stale fold for a folder you no longer use is worse
// than starting open, so this never reaches localStorage.
const folded = new Set();

// Directories first, then files — the usual reading order for a tree.
// `at` is the directory's absolute path, which is what `folded` is keyed by.
const treeHtml = (n, at = '') =>
  Object.entries(n.dirs).map(([name, sub]) => {
    const p = at + '/' + name;
    return `<details data-d="${esc(p)}"${folded.has(p) ? '' : ' open'}><summary>${esc(name)}</summary>`
      + `<div class="kids">${treeHtml(sub, p)}</div></details>`;
  }).join('')
  + n.files.map(([name, p]) => `<a data-p="${esc(p)}">${esc(stem(name))}</a>`).join('');

// Which entry is the open document. Cheap enough to redo on every show(), so
// the tree itself is only rebuilt when the workspace (or the language) changes.
function markCurrent() {
  filesBox.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.p === fileKey()));
}

async function buildTree() {
  if (!native) return;                    // no shell, nothing to list
  const dir = folder();
  if (!dir) { filesBox.innerHTML = `<a>${esc(t('pickFolder'))}</a>`; return treeMark(treeCur) }
  // say so when the walk hit its budget — a silently short tree reads as
  // "that file doesn't exist"
  const { files, capped, unreadable } = await native.listTree(dir);
  // `unreadable` is the other way rows go missing: a subdirectory the walk was
  // refused was omitted with capped:false, and an unreadable ROOT gave a blank
  // panel with nothing at all to explain it.
  const note = [capped && t('treeCapped'), unreadable && t('treeUnreadable')].filter(Boolean);
  filesBox.innerHTML = `<div class="meta">${esc([base(dir), ...note].join(' · '))}</div>`
    + treeHtml(groupTree(files, dir), dir.replace(/\/+$/, ''));
  markCurrent();
  // innerHTML threw the painted cursor away with the old rows: the Files tab,
  // the language toggle, ⇧⌘O and startup all ended with no `.cur` at all until
  // the next keystroke. Repaint here and ⌘B needs no call of its own.
  treeMark(treeCur);
}

// `toggle` does not bubble, so one delegated listener needs the capture phase —
// which is the point: the rows are replaced wholesale on every buildTree().
filesBox.addEventListener('toggle', e => {
  const d = e.target.dataset.d;
  if (d) e.target.open ? folded.delete(d) : folded.add(d);
}, true);

// --- keyboard: NERDTree keys over the same <details> ---------------------------
// The visible rows, recomputed on every keystroke rather than cached — a cached
// list is stale the moment you fold something.
// The honest per-keystroke number, at the 2000-file cap: ~4ms on a flat tree,
// ~9ms on a deep one. Not the 0.91ms a tight loop reports — a real keydown runs
// treeRows() TWICE (the handler's own call plus treeMark's), repaints .cur
// across the pane and pays a style recalc a loop never does. And folding makes
// it worse, not better: walking content-visibility:hidden rows costs 2.2ms
// against 1.1ms for the same tree unfolded, and deleting those subtrees instead
// of folding them drops it to 0.0ms — the cost IS the hidden rows.
// Still no cache, and now for a measured reason rather than a guessed one:
// holding j for 3s showed 10 long frames out of 166, against 25 of 179 for a
// key the tree ignores. It is under the noise. A cache would buy 2ms and owe a
// staleness bug on every fold.
// checkVisibility(), not offsetParent: this Chromium hides a closed <details>'
// content with content-visibility on ::details-content, so a folded row keeps
// both its offsetParent and display:inline. Measured — `h` folded the branch and
// the rows inside it stayed in the cursor's list.
const treeRows = () => [...filesBox.querySelectorAll('summary, a')].filter(el => el.checkVisibility());
let treeCur = 0;
function treeMark(i) {
  const rows = treeRows();
  if (!rows.length) return;
  treeCur = Math.min(Math.max(i, 0), rows.length - 1);   // the list shrinks on a fold
  // across the whole pane, not just the visible rows: a row folded away keeps
  // its `.cur` otherwise — an invisible cursor now, two painted ones on unfold
  filesBox.querySelectorAll('.cur').forEach(r => r.classList.remove('cur'));
  rows.forEach((r, k) => r.classList.toggle('cur', k === treeCur));
  rows[treeCur].scrollIntoView({ block: 'nearest' });    // the rail must not hide the cursor
}

// A real mouse click focuses the <summary>, not the pane, so filesBox.blur() is
// a no-op there — measured: after clicking a folder, Escape / `t` / ⌘B all left
// focus (and the live keys) inside a rail that was already off-screen.
const treeBlur = () => filesBox.contains(document.activeElement) && document.activeElement.blur();

// Bound on #side-files, not globally: `h` means "fold" only in here, and the
// reader's own single-letter shortcuts (t, h, +, -, 0) must survive everywhere
// else. Focus lives on the container (tabindex="-1" in the HTML) and the cursor
// is a class — roving tabindex across a tree that re-renders wholesale is more
// machinery than this needs.
filesBox.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') return treeBlur();   // out of the tree, back to the document
  // `t` keeps its global meaning, but it hides the rail by transform — the rows
  // stay visible to checkVisibility(), so a pane that keeps focus goes on eating
  // keys for a tree that is off-screen. Let go, then fall through to the global.
  if (e.key === 't') treeBlur();
  const rows = treeRows();
  if (!rows.length) return;
  treeCur = Math.min(treeCur, rows.length - 1);   // a rebuild can shrink the list under a resting cursor
  const row = rows[treeCur];
  const det = row.tagName === 'SUMMARY' ? row.parentElement : null;   // null on a file
  switch (e.key) {
    case 'j': case 'ArrowDown': treeCur++; break;
    case 'k': case 'ArrowUp': treeCur--; break;
    case 'g': treeCur = 0; break;
    case 'G': treeCur = rows.length - 1; break;
    case 'Enter': row.click(); break;
    case 'l': case 'ArrowRight':
      if (!det) row.click();                 // a file: open it
      else if (!det.open) det.open = true;   // shut folder: unfold in place
      else treeCur++;                        // already open: step into it
      break;
    case 'h': case 'ArrowLeft':
      // Folding keeps the cursor on the folder you folded; when it is already
      // shut, climb to the parent — without that you get stuck at the bottom of
      // a deep branch with nowhere to go.
      if (det?.open) det.open = false;
      else {
        const up = row.closest('.kids')?.parentElement?.querySelector(':scope > summary');
        if (up) treeCur = rows.indexOf(up);
      }
      break;
    default: return;
  }
  e.preventDefault();
  e.stopPropagation();   // `h` must not also reach the global idle-off shortcut
  treeMark(treeCur);     // a fold changed the row list — reclamp and repaint
});

// ⌘B — the whole path from nothing to a tree: open the rail on the Files tab
// and focus it. With no workspace set the empty state's "open a folder" row is
// the only row, and Enter on it opens the picker. Pressing it again closes the
// rail and hands focus back to the document.
async function toggleTree() {
  if (document.body.classList.contains('outline') && sideNav.classList.contains('files')) {
    document.body.classList.remove('outline');
    return treeBlur();
  }
  setSide(true);
  document.body.classList.add('outline');
  await buildTree();       // doubles as the refresh, same as clicking the tab
  // a second ⌘B during that await takes the close branch above; focusing now
  // would leave focus — and the live keys — in a rail that is already shut
  if (!document.body.classList.contains('outline')) return;
  filesBox.focus();     // buildTree() above already repainted the cursor
}

function setSide(files) {
  sideNav.classList.toggle('files', files);
  document.getElementById('tab-toc').classList.toggle('on', !files);
  document.getElementById('tab-files').classList.toggle('on', files);
  // only the app remembers: browser mode shares this localStorage (same file://
  // origin) and its forced 'toc' would overwrite the app's choice on every visit
  if (native) localStorage.mdreadSide = files ? 'files' : 'toc';
}
document.getElementById('tab-toc').onclick = () => setSide(false);
// re-listing on every visit doubles as the refresh button for files added since
document.getElementById('tab-files').onclick = () => { setSide(true); buildTree() };
// browser mode shares this localStorage with the app (same file:// origin) but
// hides both the file pane and the tabs — 'files' there is a blank, permanently
// stuck gutter
setSide(!!native && localStorage.mdreadSide === 'files');

filesBox.onclick = e => {
  const row = e.target.closest('summary, a');
  if (!row) return;
  // a click is another way to move the cursor — without this the next `j` jumps
  // back to wherever the keyboard left it, and mouse and keys are two interfaces.
  // The row list here is still the pre-toggle one, but a folded summary keeps its
  // index (only its descendants go), so the lookup holds either way.
  // treeMark, not a bare assignment: setting treeCur repainted nothing, so the
  // `.cur` sat on the previously selected row — and after a mouse fold, on a row
  // the fold had just hidden, i.e. no visible cursor at all until the next key.
  const i = treeRows().indexOf(row);
  if (i >= 0) treeMark(i);
  if (row.tagName === 'A') row.dataset.p ? qOpen(row.dataset.p) : native.pick();   // no path = the empty state
};

// --- settings card (⌘, or MDRead → 设置…) ------------------------------------
// baseURL/model show their stored values; the key field is write-only —
// blank means "keep what's there". Emptying baseURL/model restores defaults.
const cfgBox = document.getElementById('cfg');
const cfgModel = document.getElementById('cfg-model');
const cfgKey = document.getElementById('cfg-key');
const cfgBase = document.getElementById('cfg-baseurl');
const cfgHint = document.getElementById('cfg-hint');

document.getElementById('gear').onclick = () => native && openSettings();

async function openSettings() {
  const info = await native.configInfo();
  cfgModel.value = info.model;
  cfgModel.placeholder = info.defaultModel + t('defaultSuffix');
  cfgBase.value = info.baseURL;
  cfgBase.placeholder = info.defaultBaseURL + t('defaultSuffix');
  cfgKey.value = '';
  cfgKey.placeholder = info.hasKey ? t('keyKept') : 'sk-or-…';
  // Lead with the truth about the file. The card used to open BLANK over a
  // corrupt config — no model, no baseURL, "sk-or-…" over a key that was right
  // there — and then refuse the save as malformed one keystroke later.
  cfgHint.textContent = t(info.bad ? 'cfgBadOpen' : 'cfgHint');
  document.body.classList.add('cfg');
  (info.hasKey ? cfgModel : cfgKey).focus();
}

cfgBox.onkeydown = async ev => {
  if (ev.key !== 'Enter') return;
  const patch = { model: cfgModel.value.trim(), baseURL: cfgBase.value.trim() };
  if (cfgKey.value.trim()) patch.apiKey = cfgKey.value.trim();
  // The verdict goes in the hint, and the card stays open unless it is 'ok'.
  // "Saved ✓" over a config that refused the write — or over one whose key we
  // would have destroyed — is the worst of the three outcomes.
  const r = await native.saveConfig(patch).catch(() => 'error');
  cfgHint.textContent = r === 'ok' ? t('saved') : verdict(r, 'cfg');
  if (r !== 'ok') return;
  cfgKey.value = '';
  setTimeout(() => document.body.classList.remove('cfg'), 700);
};

// What Esc dismisses: the TOP layer, and only that one. Closing the lot meant an
// Esc aimed at ⌘F / ⌘P / ⌘, / ⌘/ also tore down the ask panel behind them — and
// since closeAsk() cancels, that silently destroyed a running answer.
// "Top" is just the z-index index.html already assigns, read top-down:
// lightbox 80 > cfg/keys/quick 60 > menu/note 55 > find 50 > ask 44. Still
// hand-enumerated rather than a registry: the closers carry side effects
// (stopFind, repainting annotations, cancelling the generation). Outline, edit
// mode and idle-off are deliberately absent — Esc has never closed them, and
// edit mode has its own Esc inside the textarea.
function closeAll() {
  const cls = c => document.body.classList.contains(c);
  const drop = c => () => document.body.classList.remove(c);
  const el = id => document.getElementById(id);
  // Sorted by the z-index the stylesheet actually assigns, not by a hand-kept
  // transcription of it. The old array carried the order in its own sequence
  // and a comment explaining that the sequence came from index.html — two
  // copies of one rule, and they had already drifted: #menu and #note are both
  // z-index 55, ties break on DOM order, #note comes second and therefore
  // paints ON TOP, and the array closed #menu first. Unobservable only because
  // the mousedown listener above closes the note before a right-click can raise
  // the menu. Array.sort is stable, so equal z-indexes keep the order below,
  // which is DOM order — the browser's own tie-break.
  // Still hand-enumerated rather than a registry: the closers carry side
  // effects (stopFind, repainting annotations, cancelling the generation).
  // Outline, edit mode and idle-off are deliberately absent — Esc has never
  // closed them, and edit mode has its own Esc inside the textarea.
  [[lightbox, lightbox.style.display === 'grid', () => lightbox.style.display = 'none'],
   [el('cfg'), cls('cfg'), drop('cfg')],
   [el('keys'), cls('keys'), drop('keys')],
   [el('quick'), cls('quick'), drop('quick')],
   [menu, menu.style.display === 'block', () => menu.style.display = 'none'],
   [noteBox, noteBox.style.display === 'block', closeNote],
   [el('find'), cls('find'), closeFind],
   [el('ask'), cls('ask'), closeAsk],
  ].filter(([, open]) => open)
   .sort((a, b) => (+getComputedStyle(b[0]).zIndex || 0) - (+getComputedStyle(a[0]).zIndex || 0))[0]?.[2]();
}

// --- the cheat sheet (?) ------------------------------------------------------
// Rendered from I18N `keys`, which is the single list — the app menu, the README
// tables and this panel drifted apart twice already, and the shell self-check
// now asserts every menu accelerator appears here.
function openKeys() {
  document.querySelector('#keys h4').textContent = t('keysTitle');
  document.querySelector('#keys p').textContent = t('keysHint');
  document.querySelector('#keys .cols').innerHTML = t('keys').map(([group, rows]) =>
    `<section><h5>${esc(group)}</h5>`
    + rows.map(([k, d]) => `<div><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join('')
    + '</section>').join('');
  document.body.classList.add('keys');
}

// --- language ----------------------------------------------------------------
function applyLang() {
  if (document.body.classList.contains('keys')) openKeys();   // redraw in the new language
  const set = (id, k) => document.getElementById(id).title = t(k);
  set('toc', 'toc'); set('fs-minus', 'smaller'); set('fs-plus', 'larger');
  set('pick', 'themeT'); set('gear', 'gearT'); set('lang', 'langT'); set('edit', 'editT');
  document.getElementById('lang').textContent = LANG === 'zh' ? 'EN' : '中';
  document.getElementById('drop').innerHTML = t('dropHint');
  document.querySelector('#cfg h4').textContent = t('cfgTitle');
  document.querySelector('#cfg label').textContent = t('model');   // 2nd label is "API Key" — universal
  askInput.placeholder = t('followUp');
  askStop.textContent = t('stop');
  quickIn.placeholder = t('quickPh');
  noteText.placeholder = t('notePh');
  document.getElementById('note-del').textContent = t('delAnno');
  findIn.placeholder = t('findPh');
  document.getElementById('tab-toc').textContent = t('tabToc');
  document.getElementById('tab-files').textContent = t('tabFiles');
  buildMenu();
  // Main keeps its own dictionary and used to pick it from cfg.lang alone, so a
  // corrupt config gave an English menu bar over a Chinese UI — on exactly the
  // path where the messages matter most. Announced here, at boot and on every
  // toggle, over a channel that cannot be refused by a bad config.
  native?.setLang(LANG);
  if (source) buildOutline();   // the word-count line follows the language
  buildTree();   // also the startup build: its empty state carries a label too
}
document.getElementById('lang').onclick = async () => {
  LANG = LANG === 'zh' ? 'en' : 'zh';
  localStorage.mdreadLang = LANG;
  applyLang();                          // ...which tells main, so the menu flips regardless
  // Persisting it can fail (corrupt or unwritable config), and this used to
  // ignore the verdict entirely: the UI flipped, nothing was said, and the
  // choice was gone at the next launch.
  const r = await native?.saveConfig({ lang: LANG }).catch(() => 'error');
  if (r && r !== 'ok') toast(verdict(r, 'cfg'));
};
applyLang();

addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging') });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dragging') });
addEventListener('drop', e => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  load(e.dataTransfer.files);
});

// --- chrome -----------------------------------------------------------------
// Yes, a synchronous localStorage write per scroll event. Measured before
// anyone debounces it: 7.6us for the whole handler, of which setItem is 7us —
// 0.09% of a 120Hz frame budget. Debouncing it would cost the scroll position
// on a hard quit, which is the one thing this line exists to prevent.
addEventListener('scroll', () => {
  const max = document.body.scrollHeight - innerHeight;
  document.getElementById('bar').style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
  if (!restoring && fileKey()) localStorage.setItem('mdreadPos:' + fileKey(), scrollY);
});

function copyAll() {
  if (!source) return;
  navigator.clipboard.writeText(source);
  toast(t('copied'));
}

// App-menu commands. The shell sends the name (see onKey); nothing here is a
// real keystroke, so these must never depend on where focus is. Nothing here is
// reachable without the shell either — hence no `native` guards inside them.
// Every word main.js sends over the `key` channel must have an entry here.
// Four of them (t, =, -, 0) used to fall through to a SYNTHETIC KeyboardEvent
// decoded by the global handler below — a second decode path for the same menu,
// and one where a typo on either side did nothing at all, silently. One path
// now; selftest() asserts main's whole vocabulary is covered.
const CMD = {
  settings: openSettings, quickopen: openQuick, find: openFind, askdoc: openAskDoc,
  tree: toggleTree, keys: openKeys,
  export: doExport, pdf: doPdf, copyall: copyAll,
  back: () => goHist(true), forward: () => goHist(false),
  outline: () => document.body.classList.toggle('outline'),
  zoomin: () => setZoom(zoom + .1), zoomout: () => setZoom(zoom - .1),
  zoomreset: () => setZoom(1),
};

addEventListener('keydown', e => {
  if (e.metaKey && e.key === 'o') { e.preventDefault(); input.click(); return }
  // browser mode only — in Electron the menu accelerator gets there first
  if (e.metaKey && e.shiftKey && e.key.toLowerCase() === 'c') { e.preventDefault(); return copyAll() }
  if (e.metaKey && e.key.toLowerCase() === 'e') {
    e.preventDefault();
    return setEdit(!document.body.classList.contains('edit'));
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') { closeAll(); return }
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;   // typing, not a shortcut
  if (e.key === 't') document.body.classList.toggle('outline');
  else if (e.key === '=' || e.key === '+') setZoom(zoom + .1);
  else if (e.key === '-') setZoom(zoom - .1);
  else if (e.key === '0') setZoom(1);
  else if (e.key === 'h') document.body.classList.toggle('idle-off');
  // '?' is Shift+/ — the browser-mode path; in Electron the Help accelerator wins
  else if (e.key === '?') openKeys();
});

// --- self check: open index.html#selftest, or call selftest() in the console --
async function selftest() {
  // A diagram-free document first — mermaid is global and stays loaded once the
  // document below pulls it in, so this is the only moment the lazy load is
  // observable. (Same reason a rerun from the console reports noMermaid: 0.)
  // The <span> is the control: it proves html: true still passes raw HTML
  // through, so a missing <meta> means stripped, not merely escaped to text.
  await load([new File(['# A\n\n<meta http-equiv="refresh" content="0;url=https://example.com">\n\n'
    + '<span id="raw"></span>\n'], 'a.md')]);
  const lazy = {
    noMermaid: +(typeof mermaid === 'undefined' || !!mermaidP),   // rerunnable: once loaded, the promise is the proof
    metaStripped: +(!!write.querySelector('#raw') && !write.querySelector('meta')),
  };

  const md = `---\r\ntitle: Demo\r\ntags: a, b\r\n---\r\n` +   // CRLF on purpose — the fm regex must cope
             `# T\n\n$x^2$\n\n\`\`\`mermaid\ngraph LR\nA-->B\n\`\`\`\n\n` +
             `\`\`\`python\nx = 1\n\`\`\`\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n` +
             `- [x] done\n\n![p](pic.png)\n\nnote[^1]\n\n[^1]: hi\n`;
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADU' +
    'lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
  await load([new File([md], 't.md'), new File([png], 'pic.png', { type: 'image/png' })]);
  const q = s => write.querySelectorAll(s).length;
  const checks = {
    ...lazy,
    katex: q('.katex'), mermaid: q('.mermaid svg'), hljs: q('.hljs-keyword,.hljs-number'),
    table: q('table'), task: q('input[type=checkbox]'), footnote: q('.footnotes'),
    outline: document.querySelectorAll('#side-toc a').length,
    imgBlob: +write.querySelector('img')?.src.startsWith('blob:'),
    // R1-R3 additions
    fm: write.querySelectorAll('.fm span').length,            // frontmatter block, not a stray ---
    fmStripped: +!write.textContent.includes('title: Demo\n'),
    copyBtn: write.querySelectorAll('pre .copy').length,
    meta: +!!document.querySelector('#side-toc .meta')?.textContent,
    // Path list → nested tree. Pure, so it runs in the browser too: two nested
    // <details> for d/ and d/e/, and the deepest file keeps its absolute path.
    tree: (() => {
      const h = treeHtml(groupTree(['/w/a.md', '/w/d/b.md', '/w/d/e/c.md'], '/w'));
      return +(h.includes('data-p="/w/d/e/c.md"') && h.match(/<details/g).length === 2
        && h.indexOf('<details') < h.indexOf('data-p="/w/a.md"'));   // dirs before files
    })(),
    autoTheme: (() => {   // 'auto' resolves to a real stylesheet, then restore
      const prev = localStorage.mdreadTheme;
      setTheme('auto');
      const ok = +/(paper|notion-dark)\.css$/.test(themeLink.href);
      setTheme(prev);
      return ok;
    })(),
    lightbox: (() => {                                        // click img → overlay, Esc → gone
      write.querySelector('img').click();
      const on = getComputedStyle(lightbox).display !== 'none';
      dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      return +(on && getComputedStyle(lightbox).display === 'none');
    })(),
    // Source mapping — the frontmatter above is CRLF and 4 lines, so an
    // off-by-anything in fmLines shows up here as the wrong slice.
    srcMap: (() => {
      // Through blockRange, not a hand-rolled copy of its arithmetic. The old
      // version re-implemented the offset here, so it agreed with itself no
      // matter what blockRange did — it could not detect a regression in the
      // one function it looks like it is guarding.
      const at = el => el ? blockRange(el).text : '';
      const fence = [...write.querySelectorAll('code[data-ls]')].pop();
      return +(at(write.querySelector('h1[data-ls]')).trim() === '# T'
        && at(fence).startsWith('```python')
        && at(write.querySelector('table[data-ls]')).startsWith('| a | b |')
        && !!write.querySelector('.mermaid[data-ls]'));   // diagrams stay editable too
    })(),
    // The line rules as pure functions, which is all they ever were — every one
    // of these used to need a temp dir, an IPC open and a real disk write to
    // exercise. `el` is a stand-in for a stamped element: blockRange only reads
    // dataset, so an object literal is a legal one.
    // Every word main.js's menu sends over the `key` channel resolves to a CMD
    // entry. Nothing used to check the payload side at all — KEYS_PANEL checks
    // the accelerator labels — so a typo on either end was silent. The list is
    // the menu's vocabulary; the shell suite asserts it matches main.js.
    cmdWords: +['settings', 'quickopen', 'find', 'askdoc', 'tree', 'keys',
      'export', 'pdf', 'copyall', 'back', 'forward',
      'outline', 'zoomin', 'zoomout', 'zoomreset'].every(k => typeof CMD[k] === 'function'),
    lineRules: (() => {
      const el = (ls, le) => ({ dataset: { ls: String(ls), le: String(le) } });
      const cases = [
        // [src, ls, le, fm, expected slice, replacement, expected file after]
        ['- one\n- two\n\nafter\n', 0, 3, 0, '- one\n- two',        // list token overshoots
         '- one\n- two\n- three', '- one\n- two\n- three\n\nafter\n'],
        ['# H\r\n\r\npara\r\n', 2, 3, 0, 'para',                    // CRLF survives a rewrite
         'edited', '# H\r\n\r\nedited\r\n'],
        ['a\rb\rc\n', 1, 2, 0, 'b', 'B', 'a\rB\rc\n'],               // lone CR is a line
        ['# H\n\nlast', 2, 3, 0, 'last', 'end', '# H\n\nend'],        // no final newline
        ['---\nt: 1\n---\n# H\n\nbody\n', 5, 6, 3, 'body',           // fmLines offset
         'BODY', '---\nt: 1\n---\n# H\n\nBODY\n'],
      ];
      return +cases.every(([src, ls, le, fm, want, typed, after]) => {
        const r = blockRange(el(ls - fm, le - fm), src, fm);
        return r.text === want && spliceRange(r.ls, r.le, typed, src) === after;
      });
    })(),
  };
  // annotation round-trip: select the H1, highlight with a note, expect one
  // painted range in the noted style — then clean up so reruns start fresh.
  getSelection().selectAllChildren(write.querySelector('h1'));
  annotate('memo');
  checks.anno = window.Highlight ? (CSS.highlights.get('anno-note')?.size || 0) : 1;
  checks.annoMd = +(annoMarkdown().includes('> T') && annoMarkdown().includes('memo'));
  annos = []; saveAnnos(); paintAnnos();
  const bad = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  console[bad.length ? 'error' : 'log'](bad.length ? 'FAIL: ' + bad : 'PASS', checks);
  document.title = selftestTitle = bad.length ? 'FAIL ' + bad : 'PASS';
  return bad.length ? 'FAIL: ' + bad : 'PASS';
}
if (location.hash === '#selftest') addEventListener('load', selftest);
