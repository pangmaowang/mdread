// Regenerate docs/*.png:  electron tools/shot.js
// Not part of the app — package.json `files` is an allowlist, so nothing under
// tools/ reaches the asar. Browser mode can't stand in for this: `body:not(.electron)`
// hides the ⚙ and ✎, which is exactly what these shots have to show.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), path = require('node:path');

const root = path.join(__dirname, '..');
// demo.md, not test.md: the screenshots are the repo's shop window and its
// readers are English-speaking, while test.md is a CJK typography fixture the
// self-check also depends on. Same block types, so every shot still shows what
// it is meant to show.
const src = JSON.stringify(fs.readFileSync(path.join(__dirname, 'demo.md'), 'utf8'));

// A make-believe workspace for the Files shot. The repo itself will not do — its
// md files all sit at top level, so nothing would nest.
// Nothing is written to disk and buildTree() is not called: `electron tools/shot.js`
// makes THIS file the main process, so none of main.js's ipcMain handlers exist
// and native.listTree() would never resolve. The paths go straight into the same
// groupTree/treeHtml pair buildTree() renders, so the DOM is the real one.
const ws = '/Users/reader/notebook';
const tree = JSON.stringify([
  'the-shape-of-a-reader.md', 'drafts/on-reading-tools.md',
  'notes/2026/february.md', 'notes/2026/january.md', 'notes/scratch.md',
  'reading/books.md', 'reading/log.md',
].map(p => ws + '/' + p));
// name → JS run in the page after the document renders. `idle-off` is the `h`
// pin: the HUD is hover-only, so without it every shot loses the top-right rail.
const SHOTS = {
  '01-reading': `document.body.classList.add('idle-off')`,
  '03-ask-menu': `document.body.classList.add('idle-off');
    const p = write.querySelectorAll('p')[1], sel = getSelection();
    const r = document.createRange(); r.selectNodeContents(p);
    sel.removeAllRanges(); sel.addRange(r);
    p.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 420, clientY: 380 }))`,
  // the diagram is the point of this one — its colors come from the theme CSS
  // The outline rail, on the Outline tab. scrollIntoView on a mid-document
  // heading so the spy has something to mark as current.
  '02-outline': `document.body.classList.add('idle-off', 'outline');
    setSide(false);
    write.querySelectorAll('h3')[1].scrollIntoView({ block: 'start' });
    await new Promise(r => setTimeout(r, 400))`,
  // The ask rail. The bubble TEXT is sample content, not a recorded model
  // reply — shot.js is its own main process, so none of main.js's ask handlers
  // exist and no request can be made from here. Everything else is real: the
  // same class names the CSS keys off, and mdChat.render(), the restricted
  // markdown-it instance a live answer actually goes through.
  // Built with innerHTML rather than the bubble() helper on purpose: bubble()
  // ends with scrollIntoView, and `html { scroll-behavior: smooth }` leaves an
  // animation running that capturePage waits on forever.
  '04-ask-panel': `document.body.classList.add('idle-off');
    selected = write.querySelectorAll('p')[1].textContent;
    openPanel('Explain');
    askBody.innerHTML =
      '<div class="b me">Explain</div>'
      + '<div class="b tool">⚙ read_document</div>'
      + '<div class="b bot">' + mdChat.render(
        'The paragraph draws a line between two kinds of tool:\\n\\n' +
        '- an **editor that renders** — the source is the primary view and the\\n' +
        '  preview is a secondary pane\\n' +
        '- a **reader that edits** — the rendered page is the primary view, and\\n' +
        '  the source appears only in the block you are changing\\n\\n' +
        'The remark about *measure* is typographic: line length is capped so the\\n' +
        'eye can return to the left margin without losing its row.') + '</div>';
    askInput.hidden = false;
    askInput.placeholder = 'Follow up, Enter to send'`,
  '05-dark': `document.body.classList.add('idle-off'); setTheme('notion-dark');
    await new Promise(r => setTimeout(r, 1200));
    write.querySelector('.mermaid').scrollIntoView({ block: 'center' })`,
  // the second tab on the same rail. ctx carries the workspace dir, which is all
  // markCurrent() reads — no need to open the file off disk.
  '08-files': `document.body.classList.add('idle-off', 'outline');
    setSide(true);
    const ws = ${JSON.stringify(ws)};
    folded.add(ws + '/reading');          // one folded branch, so both folder glyphs show
    filesBox.innerHTML = '<div class="meta">notebook</div>'
      + treeHtml(groupTree(${tree}, ws), ws);
    await show(${src}, { dir: ws, name: 'the-shape-of-a-reader.md' });
    markCurrent(); treeMark(0);
    write.querySelector('h3').scrollIntoView({ block: 'start' })`,
  // Edit mode, with an editor actually OPEN on a heading. The whole point of
  // the current editor is that it wears the block instead of replacing it, so
  // a shot of an idle edit-mode page would show nothing worth showing — and
  // the previous 07-edit predated the change, so the README advertised the
  // grey monospace box this replaced. The h2 makes it obvious: the textarea is
  // 30px serif bold because the theme says headings are.
  // The hover affordance is neutralised for this shot only: wherever the real
  // mouse happens to rest, that block picks up the edit-mode hover fill, and a
  // random grey rectangle in a published screenshot reads as a selection.
  '07-edit': `document.body.classList.add('idle-off');
    document.head.appendChild(document.createElement('style')).textContent =
      'body.edit #write [data-ls]:hover:not(.editing){background:none}';
    await show(${src}, { dir: ${JSON.stringify(ws)}, name: 'the-shape-of-a-reader.md' });
    setEdit(true);
    editBlock(write.querySelector('h2'));
    write.querySelector('h1').scrollIntoView({ block: 'start' })`,
  '09-keys': `openKeys()`,
};

app.whenReady().then(async () => {
  // 900 tall so the shortcut panel (max-height: 82vh) fits without a scrollbar
  const win = new BrowserWindow({ width: 1200, height: 900,
    webPreferences: { preload: path.join(root, 'preload.js'), contextIsolation: true, sandbox: true } });
  await win.loadFile(path.join(root, 'index.html'));
  for (const [name, setup] of Object.entries(SHOTS)) {
    // reset first: an open menu, a leftover body class or the remembered reading
    // position all survive into the next shot, and a stale card in the corner of
    // an unrelated screenshot is a lie
    await win.webContents.executeJavaScript(`(async () => {
      menu.style.display = 'none'; document.body.className = 'electron loaded';
      LANG = 'en'; applyLang();          // English chrome for the published shots
      setTheme('paper'); await show(${src}, { name: 'test.md' }); scrollTo(0, 0);
      try { ${setup} } catch (e) { return 'SETUP_ERR ' + (e && e.stack || e) } })()`)
      .then(v => { if (typeof v === 'string' && v.startsWith('SETUP_ERR')) console.error(name, v) })
      // A setup that fails to PARSE rejects here, and an unhandled rejection in
      // this loop leaves the app running with no app.quit() — the run hangs
      // instead of failing. Report and carry on.
      .catch(e => console.error(name, 'INJECT_FAILED', e.message));
    await new Promise(r => setTimeout(r, 1500));   // mermaid arrives lazily
    // applyLang() calls buildTree(), and THIS process is the main process — it
    // registers none of main.js's ipcMain handlers, so list-tree rejects and
    // the app dutifully toasts about it. Clear after the wait, not before: the
    // rejection lands asynchronously.
    await win.webContents.executeJavaScript(
      `(t => { t.style.transition = 'none'; t.textContent = ''; t.style.opacity = 0 })
         (document.getElementById('toast'))`);
    fs.writeFileSync(path.join(root, 'docs', name + '.png'), (await win.capturePage()).toPNG());
    console.log('wrote docs/' + name + '.png');
  }
  // setSide() persists the tab — put the rail back the way it was found
  await win.webContents.executeJavaScript(`localStorage.removeItem('mdreadSide')`);
  app.quit();
});
