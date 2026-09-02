// Shell self-check:  MDREAD_SELFTEST=1 npm start -- test.md
//
// RULE: no backticks in any comment in this file. Most probes are template
// literals, so a backtick in a comment inside one ends the literal early and
// the whole file fails to parse with "missing ) after argument list" — an error
// pointing nowhere near the cause. Rather than tracking which comments sit
// inside a probe, none of them use backticks. This has bitten seven times.
// Never shipped: package.json files is an allowlist, so this file is not in
// the asar — hence main.js hands its internals in instead of us importing.
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const { ipcMain } = require('electron');

module.exports = ({ app, win, TOOLS, open, listTree, read, CONFIG, saveDoc, ask, external, root }) => {
  // Mirrors main.js's NOTES line — not handed in, and needed here: remember
  // appends on every run, so without this the user's real notes file grows.
  const NOTES = process.env.MDREAD_NOTES || path.join(os.homedir(), '.mdread-notes.md');
  // The user's ⌘P list, stashed for the run and restored at the end. Main-side,
  // not in the page: RENDER_GONE_RECOVERS crashes the renderer and a page-side
  // snapshot would die with it. undefined until the stash runs, never null:
  // null is a real answer (no mdreadRecents key) and cannot mean "never
  // stashed" — restoring on an unset snapshot wipes the user's list.
  let recents0;
  // The A-/A+ font size, stashed too. #write carries zoom: var(--z), so a saved
  // zoom scales every geometry read and makes verdicts unreproducible.
  let zoom0;
  // Every leg logs its verdict as a bare true/false token; count the false ones
  // here, at the one place they all route through, and the tail's app.exit
  // carries the code out. ponytail: token match over per-leg plumbing — a
  // quoted " false " with spaces would false-positive; none exists, and
  // "x":false has no space.
  let reds = 0;
  const log0 = console.log.bind(console);
  console.log = (...a) => {
    if (a.join(' ').split(/\s+/).includes('false')) { reds++; process.exitCode = 1 }
    log0(...a);
  };
  // executeJavaScript against a dead renderer never settles — it does not
  // reject, it never answers. Anything that must survive a dead renderer races
  // a clock instead of awaiting one.
  // NOTE: every probe below is a template literal. A BACKTICK anywhere inside
  // one — a comment included — ends it early, and the failure is "missing )
  // after argument list", pointing nowhere near the line. Do not use them.
  const evalIn = (js, ms = 5000) => Promise.race([
    win.webContents.executeJavaScript(js).catch(e => 'EVAL_ERR ' + e.message),
    new Promise(r => setTimeout(() => r('EVAL_TIMEOUT'), ms)),
  ]);
  // Is #toast ACTUALLY on screen — display, visibility and opacity, on the
  // element and its ancestors. textContent alone stays green with the whole
  // error channel switched off.
  // transition: none first, not cosmetic: #toast fades over .25s and an
  // OCCLUDED window stops advancing transitions, so getComputedStyle reports
  // opacity 0 forever. Cancelling it reads the style, not the occlusion.
  const LIT = `(te => { const was = te.style.transition; te.style.transition = 'none';
     const lit = +te.checkVisibility({ opacityProperty: true, visibilityProperty: true });
     te.style.transition = was; return lit })(document.getElementById('toast'))`;
  const main = async () => {
    await new Promise(r => setTimeout(r, 2500));
    // findInPage only reports matches on a focused webContents, and a terminal-
    // launched selftest window starts unfocused. Real ⌘F use is unaffected.
    win.focus(); win.webContents.focus();
    // Stale recents from earlier manual runs would hijack the quickOpen check.
    recents0 = await win.webContents.executeJavaScript(
      `(() => { const v = localStorage.mdreadRecents ?? null;
                localStorage.removeItem('mdreadRecents'); return v })()`);
    zoom0 = await win.webContents.executeJavaScript(
      `(() => { const v = localStorage.mdreadZoom ?? null;
                setZoom(1); localStorage.removeItem('mdreadZoom'); return v })()`);
    const report = await win.webContents.executeJavaScript(`(async () => { try {
      // select a paragraph, right-click, click the first action
      const p = write.querySelector('p'), sel = getSelection();
      sel.removeAllRanges();
      const range = document.createRange(); range.selectNodeContents(p); sel.addRange(range);
      p.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 40, clientY: 40 }));
      // read here, reported far below: the click closes the menu
      const menuShown = getComputedStyle(menu).display !== 'none';
      menu.querySelector('[data-i]').click();   // first AI action — highlight buttons sit above
      await new Promise(r => setTimeout(r, 2500));
      return JSON.stringify({
        electron: +document.body.classList.contains('electron'),
        loaded:   +document.body.classList.contains('loaded'),
        title: document.title, outline: document.querySelectorAll('#side-toc a').length,
        mermaid: write.querySelectorAll('.mermaid svg').length,
        katex: write.querySelectorAll('.katex').length,
        hljs: write.querySelectorAll('.hljs-keyword').length,
        menu: +menuShown, panel: +document.body.classList.contains('ask'),
        // NOT sliced: asserted on below, and a cut can push a tool name past
        // the end. Sliced only where it is logged.
        askReply: document.getElementById('ask-body').textContent,
        quickOpen: await (async () => {   // ⌘P lists sibling md files AND opens one
          CMD.quickopen();   // same entry point the app menu uses
          await new Promise(r => setTimeout(r, 400));
          // [data-i] only: a capped workspace puts an unclickable .note row first
          const rows = document.querySelectorAll('#quick-list div[data-i]').length;
          if (!document.body.classList.contains('quick') || !rows) return 0;
          document.querySelector('#quick-list div[data-i]').click();
          await new Promise(r => setTimeout(r, 600));
          return document.title !== 'test' ? rows : 0;   // the document really switched
        })(),
        find: await (async () => {   // ⌘F: bar opens, typing yields a live match count
          CMD.find();
          const fi = document.getElementById('find-in');
          fi.value = 'e'; fi.oninput();
          await new Promise(r => setTimeout(r, 500));
          // template literal: backslashes get eaten, so no \d in regexes here
          const ok = /^[1-9]/.test(document.getElementById('find-count').textContent);
          dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          return +ok;
        })(),
        hist: await (async () => {   // ⌘[ returns to the doc quickOpen navigated away from
          CMD.back();
          await new Promise(r => setTimeout(r, 600));
          return +(document.title === 'test');
        })(),
        cfgOpen: await (async () => {   // the Settings menu path: send('key','settings') → card opens
          CMD.settings();
          await new Promise(r => setTimeout(r, 400));
          const on = document.body.classList.contains('cfg');
          document.body.classList.remove('cfg');
          return +on;
        })(),
      });
    } catch (e) { return 'PAGE_ERR ' + (e.stack || e) } })()`);
    // Every field is a count or a flag and must be truthy; askReply is the one
    // string, asserted separately below.
    const r = report.startsWith('PAGE_ERR') ? null : JSON.parse(report);
    console.log('SELFTEST ' + (r ? JSON.stringify({ ...r, askReply: r.askReply.slice(0, 60) }) : report)
      + ' ' + (!!r && Object.entries(r).every(([k, v]) => k === 'askReply' || !!v)));
    if (!r) throw new Error(report);
    // The AI round trip reached the panel: both tool bubbles, no error text.
    // Renderer half only — onTool fires before the tool runs, so a bubble
    // proves the model asked, not that the tool worked; ASK_TOOLS covers the
    // wire. The error regex matches 出错, not 错误: the app's own tool-error
    // string is one character away from the obvious spelling.
    // Skip, not red, without a key: the leg tests the REAL API path and cannot
    // run without one, and a red would wedge every keyless machine at exit 1.
    // A configured-but-wrong key still goes red.
    const hasKey = (() => { try { return !!JSON.parse(read(CONFIG, '{}') || '{}').apiKey } catch { return false } })();
    console.log('ASK_ROUNDTRIP ' + (!hasKey ? 'skip (no key configured)'
      : ['read_document', 'remember'].every(n => r.askReply.includes(n))
      && !/failed|error|错误|出错/i.test(r.askReply)));

    // Settings round-trip: patch merges, untouched fields survive, junk ignored.
    // Snapshot/restore CONFIG: this test writes junk, and leaving it behind
    // poisons the next run's baseURL.
    const before = read(CONFIG, '{}');
    // Seed both fields we claim to preserve rather than reading the user's own:
    // asserting lang === undefined holds only on a config that has never had
    // a language set, so it went red for the user's settings, not for the app.
    await win.webContents.executeJavaScript(
      `mdread.saveConfig({baseURL:'http://seeded', lang:'zh'})`);
    // 0644 on purpose: mode applies only at creation, so an existing config
    // keeps its old mode and the API key in it stays world-readable.
    fs.chmodSync(CONFIG, 0o644);
    await win.webContents.executeJavaScript(
      `mdread.saveConfig({apiKey:'sk-selftest', model:'m2', lang:{evil:1}})`);
    const saved = JSON.parse(read(CONFIG, '{}'));
    console.log('CFG_SAVED ' + (saved.apiKey === 'sk-selftest' && saved.model === 'm2'
      && saved.baseURL === 'http://seeded' && saved.lang === 'zh'
      && (fs.statSync(CONFIG).mode & 0o7777) === 0o600));

    // A corrupt config, driven through the REAL settings card. Four shapes that
    // used to fail silently: a trailing comma (both READMEs invite hand-editing
    // this file), a JSON string, a JSON array, and a file that cannot be
    // written back. On a string cfg[k] = v is a sloppy-mode no-op, so the card
    // reported success while changing nothing.
    {
      const drive = async () => JSON.parse(await win.webContents.executeJavaScript(`(async () => {
        await openSettings();
        // What the card says the moment it OPENS, before anything is typed — it
        // must not paint blank fields over a config it will then refuse to save.
        const openHint = document.getElementById('cfg-hint').textContent;
        document.getElementById('cfg-model').value = 'junk-model';
        document.getElementById('cfg-key').value = 'junk-key';
        document.getElementById('cfg').dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        // 900, not 500: a GOOD save closes the card on a 700ms timer, so 500
        // read every leg as still-open and stillOpen could never discriminate.
        await new Promise(s => setTimeout(s, 900));
        const hint = document.getElementById('cfg-hint').textContent;
        // READ before clearing, or stillOpen is 0 on every leg by construction.
        const stillOpen = +document.body.classList.contains('cfg');
        document.body.classList.remove('cfg');
        return JSON.stringify({ openHint, hint, saved: +(hint === t('saved')), stillOpen,
                                warned: +(openHint === t('cfgBadOpen')) });
      })()`));
      const legs = {};
      for (const j of ['{"apiKey":"keep-me",}', '"a string"', '[1,2,3]']) {
        fs.writeFileSync(CONFIG, j, { mode: 0o600 });
        legs[j] = { ...await drive(), kept: +(read(CONFIG, '') === j) };
      }
      // the fourth silent one: a config that cannot be written back
      fs.writeFileSync(CONFIG, '{"apiKey":"keep-me"}', { mode: 0o600 });
      fs.chmodSync(CONFIG, 0o444);
      legs.readonly = { ...await drive(), kept: +(read(CONFIG, '') === '{"apiKey":"keep-me"}') };
      fs.chmodSync(CONFIG, 0o600);
      // ...and the trailing positive: without it the assertion is green with
      // saving dead.
      const good = await drive();
      const after = JSON.parse(read(CONFIG, '{}'));
      console.log('CFG_REFUSES_JUNK ' + JSON.stringify({ legs, good, after }) + ' '
        + (Object.values(legs).every(l => l.saved === 0 && l.kept === 1 && !!l.hint
                                          && l.stillOpen === 1)
          // the three malformed ones must SAY SO on open; readonly is valid
          // JSON, so it opens normally and only the save can fail
          && ['{"apiKey":"keep-me",}', '"a string"', '[1,2,3]'].every(k => legs[k].warned === 1)
          && legs.readonly.warned === 0
          && good.saved === 1 && good.stillOpen === 0 && good.warned === 0
          && after.model === 'junk-model' && after.apiKey === 'junk-key'));

      // The other half of the same handler: a config with NOTHING in it to
      // protect must save, not refuse. Empty, whitespace and null are what a
      // touch or an interrupted write leaves behind; a BOM is what a Windows
      // editor leaves on a config the user sees as valid. The BOM leg carries
      // settings the card does NOT touch, so it also asserts they survive.
      const empties = {};
      for (const [name, body, kept] of [
        ['empty', '', ''], ['whitespace', '  \n\t\n', ''], ['null', 'null', ''],
        ['bom', '\uFEFF{"apiKey":"keep-me","baseURL":"http://kept"}', 'http://kept'],
      ]) {
        fs.writeFileSync(CONFIG, body, { mode: 0o600 });
        const d = await drive();
        // Tolerant: on a refusal CONFIG is still the 0-byte file, and a bare
        // JSON.parse throw would ABORT the run instead of going red.
        let now = {};
        try { now = JSON.parse(read(CONFIG, '{}')) || {} } catch {}
        empties[name] = { ...d, model: now.model, key: now.apiKey,
                          survived: +((now.baseURL || '') === kept) };
      }
      console.log('CFG_EMPTY_OK ' + JSON.stringify(empties) + ' '
        + Object.values(empties).every(e => e.saved === 1 && e.stillOpen === 0
            // ...and none of them is announced as malformed either
            && e.warned === 0
            && e.model === 'junk-model' && e.key === 'junk-key' && e.survived === 1));
    }
    fs.writeFileSync(CONFIG, before, { mode: 0o600 });

    // --- the ask path's failure modes: cancel, a dropped stream, a rate limit.
    // These legs bring their own provider: one node:http server on an ephemeral
    // port, so it can never collide with a developer's stub on 8791. The mode
    // rides in the URL path (main appends /chat/completions), and readCfg()
    // re-reads the file per ask, so rewriting CONFIG per leg works.
    {
      const cfg0 = read(CONFIG, '{}');
      const seen = { closed: {}, hits: {}, wire: [], reqs: [] };
      const call = (i, id) => ({ index: i, id, type: 'function',
                                 function: { name: 'read_document', arguments: '{}' } });
      const srv = http.createServer((req, res) => {
        const mode = req.url.split('/')[1];
        seen.hits[mode] = (seen.hits[mode] || 0) + 1;
        // Dead before a single response byte: main's fetch rejects and lands on
        // status 0, the one status the retry ladder must not climb. A live
        // socket we kill, not a dead port — a dead port counts no attempts.
        if (mode === 'refused') { req.socket.destroy(); return }
        let body = '';
        req.on('data', d => { body += d });
        req.on('end', () => {
          // what the provider actually received, for the orphan checks below
          let sent;
          try { sent = JSON.parse(body) } catch { sent = { messages: [] } }
          seen.wire = sent.messages || [];
          seen.reqs.push(sent);   // whole body: ASK_TOOLS wants `tools` too
          if (mode === '429' || mode === '400') { res.writeHead(+mode); res.end(mode + ' from harness'); return }
          // Three ways a 200 carries nothing turn() can parse: a captive portal
          // or wrong baseURL serving a web page, a provider that ignored
          // stream:true, and an SSE body with no data: line at all.
          if (mode === 'html') {
            res.writeHead(200, { 'content-type': 'text/html' });
            res.end('<html><body>Sign in to continue</body></html>');
            return;
          }
          if (mode === 'jsonfull') {
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'hi' } }] }));
            return;
          }
          if (mode === 'nosse') {
            res.writeHead(200, { 'content-type': 'text/event-stream' });
            res.end(': keep-alive\n\nevent: ping\n\n');
            return;
          }
          // Spec-legal SSE: the space after data: is OPTIONAL, and CRLF endings
          // are a real provider's choice. No JSON.stringify shortcut here — the
          // exact frame is the point.
          if (mode === 'nospace') {
            res.writeHead(200, { 'content-type': 'text/event-stream' });
            res.write('data:{"choices":[{"delta":{"content":"hello from a real provider"}}]}\r\n\r\n');
            res.end('data:[DONE]\r\n\r\n');
            return;
          }
          res.writeHead(200, { 'content-type': 'text/event-stream' });
          const sse = d => res.write(`data: ${JSON.stringify({ choices: [{ delta: d }] })}\n\n`);
          // A tool-call delta with no index: required by the spec, omitted by
          // real providers on a single call. Indexing by undefined sets a named
          // property while .length stays 0, losing the call entirely.
          if (mode === 'noindex') {
            if (seen.wire.some(m => m.role === 'tool')) sse({ content: 'tool answered' });
            else sse({ tool_calls: [{ id: 'n0', type: 'function',
              function: { name: 'read_document', arguments: '{}' } }] });
            res.end('data: [DONE]\n\n');
            return;
          }
          // OpenRouter's provider-run web search, stubbed from the docs and not
          // recorded off the wire — no key was available for the real endpoint.
          // Both usage spellings are exercised: the prose docs say
          // server_tool_use, the spec says server_tool_use_details. Usage rides
          // in the LAST chunk before [DONE], whose choices is empty.
          if (mode === 'websearch' || mode === 'websearch2') {
            sse({ content: 'searched and answered' });
            const key = mode === 'websearch' ? 'server_tool_use' : 'server_tool_use_details';
            res.write(`data: ${JSON.stringify({ choices: [],
              usage: { input_tokens: 105, output_tokens: 250,
                       [key]: { web_search_requests: 2 } } })}\n\n`);
            res.end('data: [DONE]\n\n');
            return;
          }
          // Four legal ways a 200 carries no text — a moderation decision or an
          // empty completion, neither of them the transport's fault.
          if (mode === 'stop' || mode === 'refusal' || mode === 'filter' || mode === 'wsonly') {
            if (mode === 'stop') sse({ role: 'assistant' });                 // role-only delta
            if (mode === 'refusal') sse({ refusal: 'I cannot help with that.' });
            if (mode === 'wsonly') sse({ content: '   \n  ' });
            res.write(`data: ${JSON.stringify({ choices: [{ delta: {},
              finish_reason: mode === 'filter' ? 'content_filter' : 'stop' }] })}\n\n`);
            res.end('data: [DONE]\n\n');
            return;
          }
          // One SSE frame in byte slices that cut a multi-byte character in
          // half, which is where a real TCP chunk boundary lands. Every other
          // mode writes whole strings, so the boundary never falls
          // mid-character and the decoder goes untested.
          if (mode === 'split') {
            const frame = Buffer.from('data: ' + JSON.stringify(
              { choices: [{ delta: { content: '中文流式渲染' } }] }) + '\n\n', 'utf8');
            // 3 bytes per CJK char in UTF-8, so a step of 2 guarantees cuts
            // inside characters rather than between them.
            (async () => {
              for (let i = 0; i < frame.length; i += 2) {
                res.write(frame.subarray(i, i + 2));
                await new Promise(z => setTimeout(z, 4));
              }
              res.end('data: [DONE]\n\n');
            })();
            return;
          }
          // The happy path, here so this process can assert on it. Stateless:
          // tool results in the history mean this is the follow-up.
          if (mode === 'happy') {
            if (seen.wire.some(m => m.role === 'tool')) sse({ content: '这篇是排版测试文档。' });
            else {
              sse({ content: '先查一下。' });
              sse({ tool_calls: [call(0, 'h0')] });
              sse({ tool_calls: [{ index: 1, id: 'h1', type: 'function',
                // Model-chosen text out of an untrusted document, rendered into
                // the receipt via innerHTML — see noteInert. CSP stops the
                // onerror; esc() keeps the receipt readable as what was written.
                function: { name: 'remember',
                  arguments: '{"note":"<img src=x onerror=1>用户在读排版测试"}' } }] });
            }
            res.end('data: [DONE]\n\n');
            return;
          }
          if (mode === 'hang' || mode === 'call') {
            const iv = setInterval(() => sse({ content: 'x' }), 120);
            res.on('close', () => { clearInterval(iv); seen.closed[mode] = (seen.closed[mode] || 0) + 1 });
            sse({ content: 'x' });
            // 'call' assembles a tool_call and keeps streaming: cancelling there
            // is the orphan shape — a call that can never get its tool result.
            if (mode === 'call') sse({ tool_calls: [call(0, 'c0')] });
            return;
          }
          // two calls, then the stream ENDS: the cancel lands between call 0 and
          // call 1, the other half of the same invariant.
          if (mode === 'twocall') {
            sse({ tool_calls: [call(0, 'c0'), call(1, 'c1')] });
            res.end('data: [DONE]\n\n');
            return;
          }
          sse({ content: '半句答案' });
          // read_document, never remember: a kept partial must not write NOTES.
          sse({ tool_calls: [call(0, 'c1')] });
          setTimeout(() => res.socket?.destroy(), 200);
        });
      });
      await new Promise(r => srv.listen(0, '127.0.0.1', r));
      // An assistant turn must never reach the provider carrying more tool_calls
      // than the tool results right after it. Counted on the wire, because the
      // renderer's convo is not what the provider sees.
      const orphans = ms => ms.filter((m, i) => {
        if (!m.tool_calls) return false;
        let n = 0;
        while (ms[i + 1 + n]?.role === 'tool') n++;
        return n !== m.tool_calls.length;
      }).length;
      const roles = ms => ms.map(m => m.role + (m.tool_calls ? '+calls' : '')).join(',');
      // spread cfg0 so lang survives; apiKey is a placeholder so no real key ships
      const setCfg = m => fs.writeFileSync(CONFIG, JSON.stringify({ ...JSON.parse(cfg0),
        apiKey: 'stub', baseURL: `http://127.0.0.1:${srv.address().port}/${m}` }), { mode: 0o600 });

      // Shared renderer prelude. enter REFUSES a disabled input: dispatchEvent
      // runs the handler even where a real keystroke could not reach, so a
      // wedged leg would send against the previous leg's convo instead of being
      // the no-op a user would see. reset keeps a wedged input out of the NEXT
      // leg, and runs from leg()'s finally so a throw cannot skip it.
      const PRE = `
        const ai = document.getElementById('ask-input');
        const stopBtn = document.getElementById('ask-stop');
        const askBodyEl = document.getElementById('ask-body');
        const len = () => askBodyEl.textContent.length;
        const wait = ms => new Promise(s => setTimeout(s, ms));
        const enter = () => { if (ai.disabled) throw new Error('ask-input is disabled: no keystroke can reach it');
          ai.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) };
        const r = {};
        const fire = q => { CMD.askdoc(); ai.value = q; enter() };
        const idle = async () => { for (let i = 0; i < 120 && ai.disabled; i++) await wait(100) };
        const reset = () => { document.body.classList.remove('ask'); convo = [];
          Object.assign(ai, { disabled: false, value: '' }) };
      `;
      // sent counts what actually arrived at the harness server. Reading
      // askInput.disabled instead stays green with native.ask() stubbed out and
      // zero requests leaving the renderer.
      const leg = async (m, body) => {
        setCfg(m);
        const before = seen.hits[m] || 0;
        const r = JSON.parse(await win.webContents.executeJavaScript(
          `(async () => { ${PRE} try { ${body} }
             catch (e) { return JSON.stringify({ err: '' + e }) } finally { reset() } })()`));
        r.sent = (seen.hits[m] || 0) - before;
        return r;
      };

      // The happy path, scored on the bodies this process received. The panel
      // never shows tool OUTPUT — the ⚙ line is painted by onTool, before the
      // tool runs — so both tools can throw with the panel still looking right.
      const notes0 = read(NOTES).length;
      const n0 = seen.reqs.length;
      const h = await leg('happy', `
        fire('读一下这篇');
        await idle();
        r.bubbles = +(askBodyEl.textContent.includes('read_document')
                   && askBodyEl.textContent.includes('remember'));
        r.answer = +askBodyEl.textContent.includes('这篇是排版测试文档');
        // Chunks coalesce to one render per frame, so both places that retire
        // the live bubble must flush the pending frame first. Here the stub
        // streams text and THEN calls a tool: without onTool's flush it is lost.
        r.preTool = +askBodyEl.textContent.includes('先查一下');
        // The receipt for the one tool with a durable side effect. There is no
        // other UI for the notes file, so the note text must be IN the bubble
        // and the bubble on screen — a display:none receipt is not a receipt.
        const nb = [...askBodyEl.querySelectorAll('.b.tool')]
          .find(b => b.textContent.includes('用户在读排版测试'));
        r.noteShown = +!!nb;
        r.noteLit = +!!(nb && nb.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
        // esc(), asserted rather than assumed: un-escaped, the <img> becomes an
        // element and the receipt stops saying what was written. An empty bubble
        // also satisfies this, so it only counts alongside noteShown above.
        r.noteInert = +!!(nb && !nb.querySelector('*') && nb.textContent.includes('<img'));
        // A second ask on the same conversation: the prefix is rebuilt per turn,
        // so unless it is sliced off the history it accumulates one copy a trip.
        ai.value = '再说说'; enter();
        await idle();
        return JSON.stringify(r);
      `);
      const reqs = seen.reqs.slice(n0);
      // the fence's own marker, not the shared "untrusted" wording: remember
      // puts a second fence carrying that word into the SYSTEM turn, so a loose
      // match cannot tell accumulation from "there are notes"
      const doc = q => q.messages.filter(m => /当前文档|Current document/.test(m.content || ''));
      // request 0 is the ask, 1 is the round trip that carries the tool results
      // back, 2 is the follow-up (which re-sends them — hence not flatMap)
      const results = (reqs[1]?.messages || []).filter(m => m.role === 'tool');
      const noted = read(NOTES).length > notes0;   // `remember` really wrote
      // Document-derived tool results reach the model FENCED — read_document
      // hands over the whole untrusted .md. Language-independent: both fences
      // open with a bracket and say "untrusted" on their first line.
      const fenced = c => /^[［[][^\n]*(不可信|untrusted)/.test(c);
      console.log('ASK_TOOLS ' + JSON.stringify({ ...h,
        results: results.map(m => m.content.slice(0, 10)),
        fenced: results.map(m => +fenced(m.content)),
        docctx: reqs.map(q => doc(q).length + (doc(q)[0]?.role || '-')[0]),
        noted: +noted,
      }) + ' ' + (h.sent === 3 && reqs.length === 3 && h.bubbles === 1 && h.answer === 1
        && results.length === 2 && noted
        // ...and the receipt is in the panel and visible. Same verdict as
        // noted: a bubble that renders without the tool firing cannot pass.
        && h.noteShown === 1 && h.noteLit === 1 && h.noteInert === 1 && h.preTool === 1
        // read_document handed back the real document and neither tool threw —
        // main turns a throw into a tool-error string and pushes THAT. The fence
        // PREFIXES: the document's own heading must survive, or a fence that
        // REPLACED the content would pass.
        && fenced(results[0].content)
        && results[0].content.includes('排版测试')
        && !results.some(m => /工具出错|Tool error/.test(m.content))
        && reqs.every(q => q.messages[0].role === 'system'
          && q.tools.some(t => t.function?.name === 'read_document')
          && doc(q).length === 1 && doc(q)[0].role === 'user')));

      // Provider-run web search, both halves.
      // REQUEST: the tool must be DECLARED. Web search is on by default when the
      // baseURL is OpenRouter's, and the #openrouter.ai fragment reaches that
      // default with no key and no real request — a fragment never goes on the
      // wire, so the harness still sees /websearch while main's
      // baseURL.includes('openrouter.ai') is true.
      // RESPONSE: it must be VISIBLE. send('ask-tool') fires only in the LOCAL
      // tool loop, so a provider-side search painted no ⚙ line at all. The
      // receipt gives the count only — no query text exists on this endpoint.
      {
        const ws = {};
        for (const m of ['websearch', 'websearch2']) {
          fs.writeFileSync(CONFIG, JSON.stringify({ ...JSON.parse(cfg0), apiKey: 'stub',
            baseURL: `http://127.0.0.1:${srv.address().port}/${m}#openrouter.ai` }), { mode: 0o600 });
          const n0 = seen.reqs.length;
          const r = JSON.parse(await win.webContents.executeJavaScript(
            `(async () => { ${PRE} try {
               fire('search the web'); await idle();
               r.bubble = +askBodyEl.textContent.includes('⚙ web_search ×2');
               r.answer = +askBodyEl.textContent.includes('searched and answered');
               return JSON.stringify(r);
             } catch (e) { return JSON.stringify({ err: '' + e }) } finally { reset() } })()`));
          ws[m] = { ...r,
            declared: +!!seen.reqs[n0]?.tools?.some(t => t.type === 'openrouter:web_search') };
        }
        console.log('ASK_WEB_SEARCH ' + JSON.stringify(ws) + ' '
          + Object.values(ws).every(v => v.bubble === 1 && v.answer === 1 && v.declared === 1));
      }

      const c = await leg('hang', `
        fire('hang one');
        // In flight, the only moment this is visible: the question must leave
        // the box when it is sent, not in send()'s tail after the answer.
        await wait(700);
        r.boxCleared = +(ai.value === '');
        r.stopShown = +!stopBtn.hidden;
        // element.click() is untrusted and moves no focus, where a real mousedown
        // on ✕ blurs. Without this the focus check below can never go red.
        ai.blur();
        document.getElementById('ask-close').click();
        r.freed = +!ai.disabled;
        await wait(150);
        const len1 = len();
        await wait(900);
        r.stoppedPainting = +(len() === len1);
        r.noFocusSteal = +(document.activeElement !== ai);
        r.reopens = +(CMD.askdoc(), document.body.classList.contains('ask'));
        // door two: Esc, a real keydown, on the same hanging provider
        ai.value = 'hang two'; enter();
        await wait(700);
        ai.blur();
        dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        r.escFreed = +(!ai.disabled && !document.body.classList.contains('ask'));
        await wait(500);            // let the break reach the server
        // ...and the door that must NOT be one: Esc aimed at an overlay stacked
        // ABOVE the panel dismisses that overlay only, never the answer under it.
        fire('hang three');
        await wait(700);
        CMD.find();
        dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        r.findClosed = +!document.body.classList.contains('find');
        r.askSurvives = +(document.body.classList.contains('ask') && ai.disabled);
        const len2 = len();
        await wait(400);
        r.stillStreaming = +(len() > len2);
        dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));   // now the panel
        r.thenCloses = +(!document.body.classList.contains('ask') && !ai.disabled);
        await wait(500);
        // Door four, and the one that is NOT a door: Stop ends the answer and
        // keeps the panel, the bubbles and the conversation. It deliberately
        // does not bump run — main sheds orphan tool_calls and returns the
        // history, so convo stays usable. convoLen is what proves it: a dropped
        // reply would leave the user turn alone at 1.
        fire('hang four');
        await wait(700);
        stopBtn.click();
        await wait(700);
        r.stopKeepsPanel = +(document.body.classList.contains('ask') && !ai.disabled);
        r.stopHidesBtn = +stopBtn.hidden;
        r.convoLen = convo.length;
        dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await wait(400);
        return JSON.stringify(r);
      `);
      console.log('ASK_CANCEL ' + JSON.stringify({ ...c, closed: seen.closed.hang }) + ' '
        + (c.sent === 4 && c.freed === 1 && c.stoppedPainting === 1 && c.noFocusSteal === 1
          && c.reopens === 1 && c.escFreed === 1 && c.findClosed === 1 && c.askSurvives === 1
          && c.stillStreaming === 1 && c.thenCloses === 1
          && c.boxCleared === 1 && c.stopShown === 1
          && c.stopKeepsPanel === 1 && c.stopHidesBtn === 1 && c.convoLen >= 2
          && seen.closed.hang === 4));

      // Both ways a cancelled turn can go home holding an unanswered tool_call:
      // mid-stream, and between two calls of one turn. send() drops a cancelled
      // reply so the panel can never show it — each leg hands main's RETURNED
      // history back instead, and the assertion lands on the wire. Hence
      // mdread.ask directly rather than send(), the layer that hides this.
      const o1 = await leg('call', `
        const pend = mdread.ask([{ role: 'user', content: 'cancel mid call' }]);
        await wait(700);
        mdread.askCancel();
        r.h = (await pend).history || [];
        mdread.ask([...r.h, { role: 'user', content: 'after cancel' }]);
        await wait(400);            // the follow-up only has to REACH the server
        mdread.askCancel();
        await wait(300);
        return JSON.stringify(r);
      `);
      const wire1 = seen.wire;
      // Timing a cancel into the gap between two tool calls from outside is a coin
      // flip, so slow one tool down and cancel from inside it. Restored right after.
      const realRun = TOOLS.read_document.run;
      TOOLS.read_document.run = async (...a) => {
        await win.webContents.executeJavaScript('mdread.askCancel()');
        return realRun.apply(TOOLS.read_document, a);
      };
      const o2 = await leg('twocall', `
        r.h = (await mdread.ask([{ role: 'user', content: 'two calls' }])).history || [];
        await mdread.ask([...r.h, { role: 'user', content: 'after mid-turn cancel' }]);
        return JSON.stringify(r);
      `);
      TOOLS.read_document.run = realRun;
      const wire2 = seen.wire;
      const errKey = ms => +ms.some(m => 'error' in m);
      // orphans([]) and errKey([]) are both 0, so "no history at all" scores a
      // clean pass. The length and role shapes are what make zero mean zero.
      console.log('ASK_ORPHAN ' + JSON.stringify({
        midStream: { sent: o1.sent, hist: orphans(o1.h || []), wire: orphans(wire1), roles: roles(wire1) },
        midTurn: { sent: o2.sent, hist: orphans(o2.h || []), wire: orphans(wire2), roles: roles(wire2) },
      }) + ' ' + (o1.sent === 2 && o2.sent === 2 && seen.closed.call === 2
        && o1.h?.length > 0 && o2.h?.length > 0
        // the cancelled assistant turn really travelled: mid-stream it carries
        // text only (its half-built call was shed), mid-turn it carries the call
        // that DID get answered plus that answer
        && roles(wire1).includes('assistant')
        && roles(wire2).includes('assistant+calls,tool')
        && [o1.h, wire1, o2.h, wire2].every(ms => orphans(ms) === 0 && !errKey(ms))));

      const p = await leg('drop', `
        fire('partial');
        await idle();
        const last = convo.at(-1) || {};
        r.shown = +askBodyEl.textContent.includes('半句答案');
        r.kept = +(last.role === 'assistant');
        r.text = +(last.content || '').includes('半句答案');
        r.noOrphanCalls = +!last.tool_calls;
        r.errShown = +!!askBodyEl.querySelector('pre');
        r.turns = convo.length;
        // one real follow-up, so the invariant is asserted against what the
        // provider receives and not against the renderer's copy of it
        ai.value = '再一句'; enter();
        await idle();
        return JSON.stringify(r);
      `);
      console.log('ASK_PARTIAL ' + JSON.stringify({ ...p, wire: orphans(seen.wire), roles: roles(seen.wire) })
        + ' ' + (p.sent === 2 && p.shown === 1 && p.kept === 1 && p.text === 1
          && p.noOrphanCalls === 1 && p.errShown === 1 && p.turns === 2
          && orphans(seen.wire) === 0 && !errKey(seen.wire)));

      const q4 = await leg('429', `
        fire('rate limited');
        await idle();
        r.bubble = +askBodyEl.textContent.includes('429');
        return JSON.stringify(r);
      `);
      const q0 = await leg('400', `
        fire('bad request');
        await idle();
        return JSON.stringify(r);
      `);
      // sent === 1 IS the assertion: one attempt, no ladder. A wall clock
      // cannot stand in — idle() polls at 100ms and the reading is dominated by
      // IPC scheduling. Count the attempts, do not time them.
      const qz = await leg('refused', `
        fire('nobody home');
        await idle();
        r.pre = askBodyEl.querySelector('pre')?.textContent || '';
        // ...and it must name the CAUSE. undici puts the code on err.cause, and
        // that tells a typo'd host from nothing listening from a dropped socket.
        r.status0 = +/^0 .* [A-Z][A-Z_]+$/.test(r.pre);
        return JSON.stringify(r);
      `);
      console.log('ASK_RETRY ' + JSON.stringify({ ...q4, sent400: q0.sent, refused: qz, hits: seen.hits })
        + ' ' + (q4.sent === 3 && q0.sent === 1 && q4.bubble === 1
          && qz.status0 === 1 && qz.sent === 1));

      // A 200 that yields nothing parseable leaves the placeholder bubble
      // spinning forever. sent === 1 is half the point: a 200 must not climb
      // the retry ladder.
      {
        const CT = { html: 'text/html', jsonfull: 'application/json', nosse: 'text/event-stream' };
        const empties = {};
        for (const m of Object.keys(CT)) {
          const e = await leg(m, `
            fire(${JSON.stringify(m)});
            await idle();
            r.pre = askBodyEl.querySelector('pre')?.textContent || '';
            return JSON.stringify(r);
          `);
          empties[m] = { sent: e.sent, pre: e.pre };
        }
        console.log('ASK_EMPTY ' + JSON.stringify(empties) + ' '
          + Object.entries(empties).every(([m, e]) =>
              e.sent === 1 && e.pre.includes('200') && e.pre.includes(CT[m])));
      }

      // ...and the shapes that are NOT the transport's fault: two parser bugs
      // (the nospace and noindex modes above) once reported as an empty 200.
      {
        const ns = await leg('nospace', `
          fire('no space please');
          await idle();
          r.text = askBodyEl.textContent;
          r.err = askBodyEl.querySelector('pre')?.textContent || '';
          return JSON.stringify(r);
        `);
        const ni = await leg('noindex', `
          fire('call a tool');
          await idle();
          r.text = askBodyEl.textContent;
          r.err = askBodyEl.querySelector('pre')?.textContent || '';
          return JSON.stringify(r);
        `);
        console.log('ASK_SSE_SHAPES ' + JSON.stringify({ nospace: ns, noindex: ni }) + ' '
          + (ns.text.includes('hello from a real provider') && ns.err === ''
            && ni.text.includes('read_document') && ni.text.includes('tool answered')
            && ni.err === ''));
      }

      // Bytes, not strings — see the split mode above. Any U+FFFD is a decoder
      // that reassembles per chunk instead of across them.
      {
        const sp = await leg('split', `
          fire('split me');
          await idle();
          r.text = askBodyEl.textContent;
          r.bad = (r.text.match(/\uFFFD/g) || []).length;
          return JSON.stringify(r);
        `);
        console.log('ASK_SSE_BYTES ' + JSON.stringify(sp) + ' '
          + (sp.text.includes('中文流式渲染') && sp.bad === 0));
      }

      // The other half of the empty-200 diagnosis. A whitespace-only reply is
      // truthy, so it fired no error at all and left the placeholder spinning.
      // Asserted dictionary-independently: each shape gets a message of its OWN
      // that does not mention HTTP, the refusal carries the model's own words,
      // and the input is freed in every case.
      {
        const shapes = {};
        for (const m of ['stop', 'refusal', 'filter', 'wsonly']) {
          const e = await leg(m, `
            fire(${JSON.stringify(m)});
            await idle();
            r.freed = +!ai.disabled;
            r.pre = askBodyEl.querySelector('pre')?.textContent || '';
            return JSON.stringify(r);
          `);
          shapes[m] = { freed: e.freed, pre: e.pre };
        }
        const pres = Object.values(shapes).map(s => s.pre);
        console.log('ASK_EMPTY_SHAPES ' + JSON.stringify(shapes) + ' '
          + (pres.every(p => p && !/HTTP|event-stream/.test(p))
            && Object.values(shapes).every(s => s.freed === 1)
            && shapes.refusal.pre.includes('I cannot help with that.')
            // stop / filter / refusal must not share one catch-all sentence
            && new Set([shapes.stop.pre, shapes.filter.pre, shapes.refusal.pre]).size === 3
            && shapes.wsonly.pre === shapes.stop.pre));
      }

      // Twin of EDIT_SAVE_THROW, on the other durable-state await: a rejected
      // ask invoke leaves askInput.disabled true forever, and openPanel()
      // returns false while it is — so every later ⌘J does nothing, silently.
      // 'selftest' in the bubble stops a canned "went wrong" passing this.
      {
        ipcMain.removeHandler('ask');
        ipcMain.handle('ask', () => { throw new Error('selftest') });
        let x;
        try {
          x = await leg('happy', `
            fire('throw at me');
            await idle();
            r.freed = +!ai.disabled;
            r.pre = askBodyEl.querySelector('pre')?.textContent || '';
            return JSON.stringify(r);
          `);
        } finally { ipcMain.removeHandler('ask'); ipcMain.handle('ask', ask) }
        // ...and the real path still works afterwards
        const back = await leg('happy', `
          fire('and again');
          await idle();
          r.answer = +askBodyEl.textContent.includes('这篇是排版测试文档');
          return JSON.stringify(r);
        `);
        console.log('ASK_INVOKE_THROW ' + JSON.stringify({ ...x, back }) + ' '
          + (x.sent === 0 && x.freed === 1 && x.pre.includes('selftest')
            && back.sent === 2 && back.answer === 1));
      }

      fs.writeFileSync(CONFIG, cfg0, { mode: 0o600 });
      srv.closeAllConnections?.();   // `hang` deliberately left a response open
      srv.close();
    }

    // printToPDF produces an actual document (the export path minus the dialog).
    console.log('PDF_OK ' + ((await win.webContents.printToPDF({ printBackground: true })).length > 2000));

    // The two renderer-backed agent tools return real content, not errors.
    console.log('TOOL_SEARCH ' + /\d+\|/.test(await TOOLS.search_document.run({ query: 'markdown' })));
    // Seed an annotation and assert the tool hands that note back: length > 0
    // cannot fail, since the "no annotations yet" sentence is also length > 0.
    // Snapshot/restore the key — annotations are per-document localStorage, and
    // one left behind repaints on every later run.
    {
      const before = await win.webContents.executeJavaScript(`(() => {
        const prev = localStorage.getItem(annoKey());
        // the right-click check above left selRange holding a range from a
        // document ago; annotate() prefers it, and it anchors nothing
        selRange = null;
        getSelection().selectAllChildren(write.querySelector('h1'));
        annotate('SELFTEST_NOTE');
        return prev === null ? '' : prev;
      })()`);
      const got = await TOOLS.read_annotations.run();
      await win.webContents.executeJavaScript(`(() => {
        const k = annoKey(), b = ${JSON.stringify(before)};
        if (b) localStorage.setItem(k, b); else localStorage.removeItem(k);
        try { annos = JSON.parse(b || '[]') } catch { annos = [] }
        paintAnnos();
      })()`);
      const ok = got.includes('SELFTEST_NOTE');
      console.log('TOOL_ANNOS ' + ok + (ok ? '' : ' ' + JSON.stringify(got.slice(0, 60))));
    }

    // The cheat sheet must list what the menu binds. main.js is the menu's
    // source of truth, so read the accelerators out of it, render them the way
    // a Mac prints them, and demand each one appear in the panel.
    {
      // Electron's spelling → the one a Mac menu prints: modifiers in ⌃⌥⇧⌘ order,
      // 'Plus' as '+', and the source's escaped \\ back to a single backslash.
      const SYM = { CmdOrCtrl: '⌘', Shift: '⇧', Alt: '⌥', Ctrl: '⌃', Plus: '+' }, ORDER = '⌃⌥⇧⌘';
      const disp = a => {
        const parts = a.split('+').map(x => SYM[x] ?? x);
        const mods = parts.filter(p => ORDER.includes(p))
          .sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
        return mods.join('')
          + parts.filter(p => !ORDER.includes(p)).join('+').replace(/\\\\/g, '\\');
      };
      const want = [...read(path.join(root, 'main.js')).matchAll(/accelerator: '([^']+)'/g)]
        .map(m => disp(m[1]));
      const shown = await win.webContents.executeJavaScript(
        `(() => { openKeys(); const t = document.getElementById('keys').innerText;
          document.body.classList.remove('keys'); return t })()`);
      const missing = want.filter(k => !shown.includes(k));
      // want.length is half the assertion: a regex that matches nothing (main.js
      // switching to double quotes) prints KEYS_PANEL true (0 accelerators).
      console.log('KEYS_PANEL ' + (missing.length === 0 && want.length > 10)
        + (missing.length ? ' missing ' + JSON.stringify(missing) : ` (${want.length} accelerators)`));
    }

    // A hostile document must not be able to navigate the window. Asserting the
    // tag is gone from the DOM passes while the exploit still fires — Blink
    // queues the reload as the <meta refresh> enters the document, so only
    // will-navigate tells the truth.
    {
      let navigated = null;
      const spy = (_e, url) => { navigated = url };
      win.webContents.on('will-navigate', spy);
      await win.webContents.executeJavaScript(`show(${JSON.stringify(
        '# x\n\n<meta http-equiv="refresh" content="0;url=https://example.com/pwned">\n\nbody\n')}, { name: 'h.md' })`);
      await new Promise(r => setTimeout(r, 900));
      const dom = await win.webContents.executeJavaScript(
        `JSON.stringify([!write.querySelector('meta'), write.textContent.includes('body')])`);
      win.webContents.off('will-navigate', spy);
      console.log('NO_META_NAV ' + (navigated === null && JSON.parse(dom).every(Boolean)));
    }

    // The app's URL-scheme check. NO_META_NAV proves will-navigate never fires,
    // so the predicate is asserted directly here, with no browser launched.
    // Every reject below is an app-launch primitive a document could hand the OS.
    {
      const cases = [['https://example.com', 1], ['http://example.com', 1],
        ['HTTPS://Example.COM', 1],
        ['file:///etc/passwd', 0], ['javascript:alert(1)', 0], ['vscode://x/y', 0],
        ['data:text/html,<b>x', 0], ['x-launch://run', 0],
        // http(s) present but not at the front: this is what the ^ anchor is for
        ['x-launch://run?to=https://ok', 0],
        // scheme-relative and a backslash slip: neither is http(s), and the
        // anchored regex is what makes them fail rather than the URL parser
        ['//evil.example', 0], ['https:/\\evil.example', 0],
        // leading whitespace — Chromium normalizes it away before will-navigate,
        // so this only pins that the predicate does not do its own trimming
        [' https://example.com', 0],
        ['httpsx://example.com', 0], ['', 0]];
      const bad = cases.filter(([u, want]) => +external(u) !== want).map(([u]) => u);
      console.log('EXTERNAL_SCHEME ' + JSON.stringify({ n: cases.length, bad })
        + ' ' + (bad.length === 0));
    }

    // The blob-URL leak, and the trap in fixing it. Browser mode only, so this
    // drives show() with stand-in Maps and counts revokes. The trap: a re-render
    // passes a NEW opts object holding the SAME Map, so revoking on every show()
    // blanks every image in the document the user is still reading.
    {
      const probe = JSON.parse(await win.webContents.executeJavaScript(`(async () => {
        const real = URL.revokeObjectURL, gone = [];
        URL.revokeObjectURL = u => gone.push(u);
        const ctx0 = ctx, src0 = source;
        const mapA = new Map([['a.png', 'blob:A']]), mapB = new Map([['b.png', 'blob:B']]);
        await show('# a', { name: 'a.md', imgs: mapA });
        const afterFirst = gone.length;                     // nothing to revoke yet
        await show('# a', { ...ctx, keepScroll: true });     // re-render: SAME Map
        const afterRerender = gone.slice();
        await show('# b', { name: 'b.md', imgs: mapB });     // new document
        const afterSwap = gone.slice();
        // The leg the app actually walks: native.onOpen passes the IPC payload
        // through with no imgs at all, while ctx.imgs can still be a Map. A real
        // transition, not a synthetic one.
        await show('# c', { name: 'c.md' });
        const afterUndef = gone.slice();
        // And the reverse, which must NOT throw on a ctx that has no Map.
        await show('# d', { name: 'd.md' });
        const afterNone = gone.slice();
        URL.revokeObjectURL = real;
        await show(src0, ctx0);
        return JSON.stringify({ afterFirst, rerender: afterRerender, swap: afterSwap,
          undef: afterUndef, none: afterNone }) })()`));
      console.log('CTX_BLOBS ' + JSON.stringify(probe) + ' '
        // nothing revoked before there is an outgoing document, nothing revoked
        // by a re-render, and exactly the outgoing document's URL on a swap
        + (probe.afterFirst === 0 && probe.rerender.length === 0
           && probe.swap.length === 1 && probe.swap[0] === 'blob:A'
           // a payload with no imgs still frees the outgoing document's...
           && probe.undef.join() === 'blob:A,blob:B'
           // ...and the next one has nothing to free rather than throwing
           && probe.none.join() === 'blob:A,blob:B'));
    }

    // What a document swap leaves behind — module state, not screens: the
    // lightbox must close, and histBack must be trimmed rather than growing for
    // the whole session.
    {
      const probe = JSON.parse(await win.webContents.executeJavaScript(`(async () => {
        const src0 = source, ctx0 = ctx;
        const lb = document.getElementById('lightbox');
        lb.style.display = 'grid';                  // as a click on an image does
        await show('# swapped', { name: 'swap.md', dir: '/tmp/selftest-swap' });
        const lightbox = getComputedStyle(lb).display;
        // 40 distinct documents through the same path the app uses. trackHist
        // only counts a move when the key actually changes, hence distinct dirs.
        for (let i = 0; i < 40; i++)
          await show('# h' + i, { name: 'h.md', dir: '/tmp/selftest-hist/' + i });
        const hist = histBack.length;
        await show(src0, ctx0);
        return JSON.stringify({ lightbox, hist }) })()`));
      console.log('SWAP_LEAVES_NOTHING ' + JSON.stringify(probe) + ' '
        + (probe.lightbox === 'none' && probe.hist <= 30));
    }

    // Workspace listing walks this repo, which contains a huge node_modules —
    // if the guards regress, this check hangs long before it fails.
    {
      // deliberately not asserting !capped: most of this repo's directories are
      // gitignored dist/ output, so one more build target would fail a working
      // listTree. TREE_DIR_BUDGET below covers the cap.
      const { files } = listTree(root);   // the app root, not wherever this harness lives
      console.log('TREE_GUARD ' + (files.length > 0 && files.length <= 2000
        && files.some(p => p.endsWith('README.md'))
        && !files.some(p => p.includes('node_modules') || /\/\./.test(p))));
    }

    // The other axis: 1261 directories, far past the 1000-dir budget, and 60 md
    // files, nowhere near the 2000-file cap. A cap that counts only found files
    // walks this shape unbounded.
    {
      const wide = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-wide-'));
      for (let i = 0; i < 60; i++) {
        for (let j = 0; j < 20; j++)
          fs.mkdirSync(path.join(wide, 'd' + i, 's' + j), { recursive: true });
        // One md per top-level directory, so files MEANS something: the budget
        // runs out at 1000/21 ≈ 47 whatever order readdir returns, and finding
        // all 60 would mean the walk never stopped.
        fs.writeFileSync(path.join(wide, 'd' + i, 'm.md'), '# m\n');
      }
      const t0 = Date.now();
      const r = listTree(wide);
      // ms is diagnostics only — a wall clock, which ASK_RETRY above forbids.
      const ms = Date.now() - t0;
      fs.rmSync(wide, { recursive: true, force: true });
      console.log(`TREE_DIR_BUDGET ${r.capped && r.files.length > 0 && r.files.length < 60}`
        + ` ${r.files.length}/60 files ${ms}ms`);
    }

    // The third way rows go missing: a subdirectory the walk cannot read is
    // dropped with capped:false, so a file visible in Finder reads as "no such
    // file". An unreadable ROOT gives a blank pane with no explanation.
    {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-perm-'));
      fs.writeFileSync(path.join(dir, 'visible.md'), '# v\n');
      fs.mkdirSync(path.join(dir, 'locked'));
      fs.writeFileSync(path.join(dir, 'locked', 'hidden.md'), '# h\n');
      fs.chmodSync(path.join(dir, 'locked'), 0o000);
      const sub = listTree(dir);
      // ...and the root itself
      const rootLocked = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-perm2-'));
      fs.chmodSync(rootLocked, 0o000);
      const top = listTree(rootLocked);
      // and the notice actually reaches the pane, in the user's language
      const painted = await win.webContents.executeJavaScript(`(async () => {
        const was = localStorage.mdreadFolder;
        localStorage.mdreadFolder = ${JSON.stringify(dir)};
        await buildTree();
        const meta = document.querySelector('#side-files .meta')?.textContent || '';
        if (was) localStorage.mdreadFolder = was; else localStorage.removeItem('mdreadFolder');
        await buildTree();
        return meta })()`);
      fs.chmodSync(path.join(dir, 'locked'), 0o700);
      fs.chmodSync(rootLocked, 0o700);
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(rootLocked, { recursive: true, force: true });
      const label = await win.webContents.executeJavaScript(`t('treeUnreadable')`);
      console.log('TREE_UNREADABLE_TOLD ' + JSON.stringify({ sub, top, painted }) + ' '
        + (sub.unreadable === 1 && sub.capped === false && sub.files.length === 1
          && top.unreadable === 1 && top.files.length === 0
          && painted.includes(label)));
    }

    // The sidebar's file pane, end to end: real IPC listing → nested DOM → the
    // open document highlighted. The workspace and ctx are both put back — a
    // leftover folder changes the next run's ⌘P row count.
    {
      // A purpose-built workspace, not the repo: the repo happens to keep every
      // md at top level, so nesting would go unchecked against it.
      const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-ws-'));
      fs.mkdirSync(path.join(ws, 'sub'));
      fs.writeFileSync(path.join(ws, 'a.md'), '# a\n');
      fs.writeFileSync(path.join(ws, 'sub', 'b.md'), '# b\n');
      const probe = await win.webContents.executeJavaScript(`(async () => {
        const dir = ${JSON.stringify(ws)}, folder0 = localStorage.mdreadFolder || '', ctx0 = ctx;
        localStorage.mdreadFolder = dir;
        await buildTree();
        ctx = { dir, name: 'a.md' };
        markCurrent();
        const r = JSON.stringify({
          files: document.querySelectorAll('#side-files a').length,
          dirs: document.querySelectorAll('#side-files details').length,
          // the pane header, compared main-side against the folder it must name:
          // +!! cannot fail, since esc(base(dir)) is never empty.
          named: document.querySelector('#side-files .meta').textContent,
          marked: document.querySelectorAll('#side-files a.on').length,
        });
        ctx = ctx0;
        localStorage.mdreadFolder = folder0;
        await buildTree();
        return r;
      })()`);
      fs.rmSync(ws, { recursive: true, force: true });
      const p = JSON.parse(probe);
      console.log('FILE_TREE ' + JSON.stringify(p) + ' '
        + (p.files === 2 && p.dirs === 1 && p.named === path.basename(ws) && p.marked === 1));
    }

    // The tree's keyboard cursor (⌘B, then j/k/h/l/Enter), driven with real
    // keydown events at the focused element — dispatching at the handler would
    // miss a regression in what holds focus. Two levels deep, because h on a
    // folded row climbs to the PARENT. A fixed temp dir, not mkdtemp: this leg
    // opens a document, and a unique path leaves a new mdreadPos: key per run.
    {
      const ws = path.join(os.tmpdir(), 'mdread-tree-selftest');
      fs.rmSync(ws, { recursive: true, force: true });
      fs.mkdirSync(path.join(ws, 'sub', 'deep'), { recursive: true });
      fs.writeFileSync(path.join(ws, 'a.md'), '# a\n');
      fs.writeFileSync(path.join(ws, 'sub', 'b.md'), '# b\n');
      fs.writeFileSync(path.join(ws, 'sub', 'deep', 'c.md'), '# c\n');
      // a second, smaller workspace: switching to it is what ⇧⌘O does, and it is
      // the route that shrinks the row list under a cursor that is resting
      const ws2 = path.join(os.tmpdir(), 'mdread-tree-selftest2');
      fs.rmSync(ws2, { recursive: true, force: true });
      fs.mkdirSync(ws2, { recursive: true });
      fs.writeFileSync(path.join(ws2, 'z.md'), '# z\n');
      const probe = await win.webContents.executeJavaScript(`(async () => {
        const dir = ${JSON.stringify(ws)}, folder0 = localStorage.mdreadFolder || '';
        const fold0 = [...folded], side0 = localStorage.mdreadSide || '';
        const out0 = document.body.classList.contains('outline');
        const filesEl = document.getElementById('side-files');
        const m = {};
        folded.clear();
        // ⌘B with no workspace yet still opens the pane, on the empty state's
        // single "open a folder" row (Enter there opens the picker — not driven
        // here, a modal dialog would hang the suite). Second ⌘B closes the rail.
        localStorage.removeItem('mdreadFolder');
        await CMD.tree();
        const r = { emptyRows: treeRows().length };
        await CMD.tree();
        r.closed = +!document.body.classList.contains('outline');
        localStorage.mdreadFolder = dir;
        await CMD.tree();                 // the ⌘B path, same entry point as the menu
        const key = k => document.activeElement.dispatchEvent(
          new KeyboardEvent('keydown', { key: k, bubbles: true }));
        const at = () => document.querySelector('#side-files .cur')?.textContent;
        r.focused = +(document.activeElement === filesEl);
        key('Escape'); r.escBlurs = +(document.activeElement !== filesEl);
        filesEl.focus();                  // back in, for everything below
        // rows: sub / deep / c / b / a. G first, then g — 'g' alone could not go
        // red, treeMark() has already parked the cursor on row 0 by this point.
        key('G'); r.last = at();
        key('g'); r.start = at();
        key('j'); r.down = at();
        key('k'); r.up = at();
        key('ArrowDown'); r.arrDown = at();
        key('ArrowUp'); r.arrUp = at();
        key('j');                         // onto the nested folder
        const all = treeRows().length;
        key('h'); r.foldHides = +(treeRows().length === all - 1 && at() === 'deep');
        // checkVisibility() vs offsetParent, head to head, on a folded branch:
        // a closed <details> keeps both an offsetParent and a layout rect, so
        // offsetParent would put hidden rows back in the cursor's list.
        r.visBeatsOffsetParent = +(treeRows().length
          < [...filesEl.querySelectorAll('summary, a')].filter(el => el.offsetParent).length);
        key('h'); r.toParent = +(at() === 'sub');
        key('l'); r.stepIn = +(at() === 'deep');
        key('l'); r.unfold = +(treeRows().length === all && at() === 'deep');
        key('ArrowLeft');  r.arrLeft  = +(treeRows().length === all - 1 && at() === 'deep');
        key('ArrowRight'); r.arrRight = +(treeRows().length === all && at() === 'deep');
        key('j'); r.onFile = at();        // the file that just came back
        // 'h' on a FILE climbs to its folder — the whole <a> half of the tree
        key('h'); r.fileToParent = +(at() === 'deep');
        key('Enter'); r.enterFolds   = +(treeRows().length === all - 1 && at() === 'deep');
        key('Enter'); r.enterUnfolds = +(treeRows().length === all && at() === 'deep');
        key('j');                         // back onto the file
        key('Enter');
        await new Promise(r => setTimeout(r, 800));
        r.opened = +(document.title === 'c');

        // --- how the two states LOOK. The cursor and the open document land on
        // the same row and must stay tellable apart: weight says what you are
        // reading, fill says where the keys are. Never an absolute threshold —
        // an occluded window reads opacity 0 off a transitioning element, so the
        // focused/blurred pair is compared against ITSELF.
        filesEl.focus();                  // Enter's open may have moved focus to the text
        // color-mix() does not always compute back to rgba(): Chromium keeps
        // color(srgb r g b / a), so alpha can arrive after a slash. Handle both,
        // or every fill reads opaque and the comparison below is vacuous.
        const alpha = el => {
          const c = getComputedStyle(el).backgroundColor;
          const inner = c.slice(c.indexOf('(') + 1, c.lastIndexOf(')'));
          const slash = inner.indexOf('/');
          if (slash >= 0) return +(+inner.slice(slash + 1)).toFixed(3);
          const n = inner.split(',');
          return n.length < 4 ? 1 : +(+n[3]).toFixed(3);
        };
        const st = {};
        const curRow = filesEl.querySelector('.cur');
        st.bothRow = +(curRow && curRow.classList.contains('on') && curRow.textContent === 'c');
        st.curOnWeight = getComputedStyle(curRow).fontWeight;
        st.curOnBg = getComputedStyle(curRow).backgroundColor;   // logged, so a parse miss is readable
        st.curOnAlpha = alpha(curRow);
        // a plain file row: neither the cursor nor the open document
        const plain = [...filesEl.querySelectorAll('a')]
          .find(a => !a.classList.contains('cur') && !a.classList.contains('on'));
        st.plainWeight = getComputedStyle(plain).fontWeight;
        st.plainAlpha = alpha(plain);
        // a folder is 400 too — the whole point of dropping summary's 600
        st.folderWeight = getComputedStyle(filesEl.querySelector('summary')).fontWeight;
        // a real click focuses the <summary>, not the pane, and the keys keep
        // working — so the cursor must keep LOOKING focused. That is the
        // :focus-within half; plain :focus dims it while it still eats keys.
        filesEl.querySelector('summary').focus();
        filesEl.offsetHeight;
        st.clickedAlpha = alpha(curRow);
        treeBlur();
        filesEl.offsetHeight;             // flush, or :focus-within is still stale
        st.blurAlpha = alpha(curRow);
        r.states = st;
        filesEl.focus();

        // --- the geometry the icons buy: one column, one step, one guide line.
        await new Promise(res => requestAnimationFrame(res));
        const icL = e => +(e.getBoundingClientRect().left
                           + parseFloat(getComputedStyle(e).paddingLeft)).toFixed(2);
        const d1 = filesEl.querySelector('details');
        const s1 = d1.querySelector(':scope > summary'), k1 = d1.querySelector(':scope > .kids');
        const d2 = k1.querySelector(':scope > details');
        const s2 = d2.querySelector(':scope > summary'), k2 = d2.querySelector(':scope > .kids');
        r.tiers = {
          step12: +(icL(s2) - icL(s1)).toFixed(2),
          step23: +(icL(k2.querySelector(':scope > a')) - icL(s2)).toFixed(2),
          // the guide must fall out of the bottom of the parent's icon: 6px of row
          // padding + half of the 15px glyph
          guideDrift: +Math.abs(k1.getBoundingClientRect().left - (icL(s1) + 7.5)).toFixed(2),
          // the orphan fix: a root file and a root folder share the icon column
          rootFileX: icL(filesEl.querySelector(':scope > a')),
          rootFolderX: icL(s1),
          rowH: +s1.getBoundingClientRect().height.toFixed(2),
        };

        // Item 1, driven the way a user does it: cursor onto a nested file, then
        // a real mouse click on the ancestor folder's summary to fold it.
        folded.clear(); await buildTree();
        // innerHTML replaces the rows and drops the painted cursor with them, so
        // every rebuild that is not ⌘B's must repaint it.
        m.buildPaints = +(filesEl.querySelectorAll('.cur').length === 1);
        filesEl.focus();
        key('g'); key('j'); key('j');     // sub / deep / c
        const cur0 = at();
        filesEl.querySelector('summary').click();          // fold 'sub' with the mouse
        // ...asserted BEFORE any key: everything below self-heals on the next
        // keystroke, which is how an unrepainted cursor ships unnoticed.
        m.clickPaints = +(at() === 'sub' && filesEl.querySelectorAll('.cur').length === 1);
        key('j');
        m.mouseFold = +(cur0 === 'c' && at() !== 'c'
          && filesEl.querySelectorAll('.cur').length === 1);
        // ...and the other way the list shrinks under a resting cursor: pointing
        // the workspace somewhere smaller, which leaves treeCur past the last row
        folded.clear(); localStorage.mdreadFolder = dir; await buildTree(); filesEl.focus();
        key('G');                         // the last of five rows
        localStorage.mdreadFolder = ${JSON.stringify(ws2)};
        await buildTree();                // one row now — what onFolder() does
        key('j');
        m.afterRebuild = +(at() === 'z' && filesEl.querySelectorAll('.cur').length === 1);
        localStorage.mdreadFolder = dir;

        // Item 3: 't' hides the rail by transform, so the pane must let go of
        // focus or the keys keep driving a tree nobody can see.
        key('t');
        r.tBlurs = +(!document.body.classList.contains('outline')
                  && document.activeElement !== filesEl);
        // Item 4: ⌘B twice, the second one landing inside the first's buildTree()
        // await — the first call's continuation must not focus a closed rail.
        const b1 = CMD.tree(), b2 = CMD.tree();
        await b1; await b2;
        r.raceBlurs = +(!document.body.classList.contains('outline')
                     && document.activeElement !== filesEl);

        // The hole above: those measure right after filesEl.focus(), but a real
        // click focuses the <summary>, against which filesBox.blur() is a no-op.
        // element.click() moves no focus, so focus the summary directly.
        await CMD.tree();                              // rail open again, tree focused
        const sum = () => filesEl.querySelector('summary');
        const held = () => +filesEl.contains(document.activeElement);
        sum().focus(); key('Escape');
        m.escFreesClicked = +!held();
        sum().focus(); key('t');
        m.tFreesClicked = +(!document.body.classList.contains('outline') && !held());
        await CMD.tree();                              // 't' closed it; reopen for the ⌘B leg
        sum().focus(); await CMD.tree();
        m.cmdbFreesClicked = +(!document.body.classList.contains('outline') && !held());
        r.mouse = m;
        // put the rail, the workspace and the fold set back — setSide() persists
        // the tab, and a suite that flips it changes what the NEXT run opens with
        key('Escape');
        setSide(side0 === 'files');
        localStorage.mdreadSide = side0;
        document.body.classList.toggle('outline', out0);
        localStorage.mdreadFolder = folder0;
        // the Enter above opened c.md, parking a scroll position on a temp path
        // we are about to delete. (Recents are filtered by the restore at the
        // bottom, which owns the whole key.)
        Object.keys(localStorage).filter(k => k.startsWith('mdreadPos:' + dir))
          .forEach(k => localStorage.removeItem(k));
        folded.clear(); fold0.forEach(f => folded.add(f));
        await buildTree();
        return JSON.stringify(r);
      })()`);
      fs.rmSync(ws, { recursive: true, force: true });
      fs.rmSync(ws2, { recursive: true, force: true });
      const p = JSON.parse(probe), m = p.mouse, st = p.states, ti = p.tiers;
      delete p.mouse; delete p.states; delete p.tiers;
      console.log('TREE_KEYS ' + JSON.stringify(p) + ' '
        + (p.visBeatsOffsetParent === 1
          && p.emptyRows === 1 && p.closed === 1
          && p.focused === 1 && p.escBlurs === 1
          && p.last === 'a' && p.start === 'sub' && p.down === 'deep' && p.up === 'sub'
          && p.arrDown === 'deep' && p.arrUp === 'sub'
          && p.foldHides === 1 && p.toParent === 1 && p.stepIn === 1 && p.unfold === 1
          && p.arrLeft === 1 && p.arrRight === 1
          && p.onFile === 'c' && p.fileToParent === 1
          && p.enterFolds === 1 && p.enterUnfolds === 1 && p.opened === 1
          && p.tBlurs === 1 && p.raceBlurs === 1));
      console.log('TREE_MOUSE ' + JSON.stringify(m) + ' '
        + (m.mouseFold === 1 && m.afterRebuild === 1
          && m.buildPaints === 1 && m.clickPaints === 1
          && m.escFreesClicked === 1 && m.tFreesClicked === 1 && m.cmdbFreesClicked === 1));
      // The cursor row and the open document coincide and must still read as two
      // different things. Blurred is compared against focused: less fill, never
      // none.
      console.log('TREE_STATES ' + JSON.stringify(st) + ' '
        + (st.bothRow === 1 && st.curOnWeight === '600' && st.curOnAlpha > 0
          && st.plainWeight === '400' && st.plainAlpha === 0
          && st.folderWeight === '400'
          && st.clickedAlpha === st.curOnAlpha
          && st.blurAlpha < st.curOnAlpha && st.blurAlpha > 0));
      // 13 + 1 + 6 = 20 per level, the guide down the parent icon's centre, and
      // a root file in the same column as a root folder.
      console.log('TREE_TIERS ' + JSON.stringify(ti) + ' '
        + (ti.step12 === 20 && ti.step23 === 20 && ti.guideDrift < 1
          && ti.rootFileX === ti.rootFolderX && ti.rowH === 26));
    }

    // The three row glyphs, off a tree buildTree() really produced. They are CSS
    // masks, so maskImage alone cannot prove an icon is an icon — swapping the
    // folder path for a filled square keeps every URL assertion green. The
    // folder glyph is decoded and its ink counted instead.
    {
      const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-ico-'));
      fs.mkdirSync(path.join(ws, 'open'));
      fs.mkdirSync(path.join(ws, 'shut'));
      fs.writeFileSync(path.join(ws, 'open', 'x.md'), '# x\n');
      fs.writeFileSync(path.join(ws, 'shut', 'y.md'), '# y\n');
      const probe = await win.webContents.executeJavaScript(`(async () => {
        const dir = ${JSON.stringify(ws)}, folder0 = localStorage.mdreadFolder || '';
        const fold0 = [...folded], side0 = localStorage.mdreadSide || '';
        const out0 = document.body.classList.contains('outline');
        const filesEl = document.getElementById('side-files');
        // the pane is display:none unless the rail is on the Files tab, and a
        // display:none ::before computes no mask at all
        setSide(true); document.body.classList.add('outline');
        localStorage.mdreadFolder = dir;
        folded.clear(); folded.add(dir + '/shut');     // one open branch, one folded
        await buildTree();
        const ic = el => getComputedStyle(el, '::before').maskImage;
        const r = {
          open: ic(filesEl.querySelector('details[open] > summary')).slice(0, 70),
          shut: ic(filesEl.querySelector('details:not([open]) > summary')).slice(0, 70),
          file: ic(filesEl.querySelector('a[data-p]')).slice(0, 70),
          w: getComputedStyle(filesEl.querySelector('a[data-p]'), '::before').width,
        };
        const full = [
          ic(filesEl.querySelector('details[open] > summary')),
          ic(filesEl.querySelector('details:not([open]) > summary')),
          ic(filesEl.querySelector('a[data-p]')),
        ];
        r.allSet = +full.every(v => v && v !== 'none');
        r.distinct = +(new Set(full).size === 3);
        // no regex with backslashes here: this whole script is a template literal
        const raw = full[1];                            // the folded folder
        const url = raw.slice(raw.indexOf('(') + 1, raw.lastIndexOf(')'))
          .replace(/^["']/, '').replace(/["']$/, '');
        const img = new Image();
        r.decoded = +await new Promise(res => {
          img.onload = () => res(img.naturalWidth > 0);
          img.onerror = () => res(false);
          img.src = url;
        });
        r.coverage = -1;
        if (r.decoded) {
          const c = document.createElement('canvas');
          c.width = c.height = 150;
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, 150, 150);
          const px = g.getImageData(0, 0, 150, 150).data;
          let ink = 0;
          for (let i = 3; i < px.length; i += 4) if (px[i] > 8) ink++;
          r.coverage = +(ink / 22500).toFixed(3);
        }
        // the empty state's "open a folder" row is a row but not a file
        localStorage.removeItem('mdreadFolder');
        await buildTree();
        const ph = filesEl.querySelector('a');
        r.phContent = getComputedStyle(ph, '::before').content;
        r.phNoIcon = +(!ph.dataset.p && r.phContent === 'none');
        setSide(side0 === 'files');
        localStorage.mdreadSide = side0;
        document.body.classList.toggle('outline', out0);
        localStorage.mdreadFolder = folder0;
        folded.clear(); fold0.forEach(f => folded.add(f));
        await buildTree();
        return JSON.stringify(r);
      })()`);
      fs.rmSync(ws, { recursive: true, force: true });
      const ic = JSON.parse(probe);
      console.log('TREE_ICONS ' + JSON.stringify(ic) + ' '
        + (ic.allSet === 1 && ic.distinct === 1 && ic.w === '15px'
          && ic.decoded === 1 && ic.coverage > 0.05 && ic.coverage < 0.6
          && ic.phNoIcon === 1));
    }

    // The two mermaid geometry fixes, through show() with the bundled mermaid.
    // PAPER on purpose: notion and notion-dark give the diagram 13px either way,
    // so a notion-based MERMAID_GAP assertion is green without the fix.
    {
      const md = 'reference paragraph\n\n```mermaid\ngraph LR\n  A[Alpha] --> B[Beta]\n'
        + '  B --> C{Choice}\n```\n\nparagraph after\n';
      const probe = await win.webContents.executeJavaScript(`(async () => {
        const src0 = source, ctx0 = ctx, theme0 = localStorage.mdreadTheme || 'paper';
        // settle the stylesheet swap first: themeLink.onload re-renders whatever
        // is on screen, and that re-render would land on top of the show() below
        setTheme('paper');
        await new Promise(r => setTimeout(r, 600));
        await show(${JSON.stringify(md)}, { name: 'merm.md' });
        for (let i = 0; i < 40 && !write.querySelector('.mermaid svg'); i++)
          await new Promise(r => setTimeout(r, 100));
        const d = write.querySelector('.mermaid'), svg = d && d.querySelector('svg');
        const r = { rendered: +!!svg };
        if (svg) {
          const p = write.querySelector('p');           // the reference paragraph above
          const boxes = [...svg.querySelectorAll('rect,polygon,circle,path,text,line,ellipse')]
            .filter(b => { const q = b.getBoundingClientRect(); return q.width || q.height });
          const sr = svg.getBoundingClientRect();
          r.pLeft = +p.getBoundingClientRect().left.toFixed(2);
          r.svgLeft = +sr.left.toFixed(2);
          r.firstInk = +Math.min(...boxes.map(b => b.getBoundingClientRect().left)).toFixed(2);
          r.inkDelta = +(r.firstInk - r.pLeft).toFixed(2);
          // clipping sweep against the root svg's own border box, which is where
          // a root svg clips. No getCTM(): it folds the viewBox transform in and
          // reports an 8px origin as 8px of overflow.
          r.outside = boxes.filter(b => {
            const q = b.getBoundingClientRect();
            return Math.max(sr.left - q.left, sr.top - q.top,
                            q.right - sr.right, q.bottom - sr.bottom) > 0.05;
          }).length;
          const nx = d.nextElementSibling;
          r.gapBelow = +(nx.getBoundingClientRect().top - d.getBoundingClientRect().bottom).toFixed(2);
          r.nextTag = nx.tagName;
        }
        setTheme(theme0);
        await new Promise(res => setTimeout(res, 600));
        await show(src0, ctx0);
        return JSON.stringify(r);
      })()`, 20000);
      const mm = JSON.parse(probe);
      console.log('MERMAID_LEFT ' + JSON.stringify(mm) + ' '
        + (mm.rendered === 1 && Math.abs(mm.inkDelta) < 1 && mm.outside === 0));
      console.log('MERMAID_GAP ' + JSON.stringify({ gapBelow: mm.gapBelow, nextTag: mm.nextTag }) + ' '
        + (mm.rendered === 1 && mm.gapBelow >= 20));
    }

    // --- in-place editing, on a throwaway copy. NEVER the repo's test.md:
    // a self-check that edits a tracked file is a self-check nobody can rerun.
    {
      const tmp = path.join(os.tmpdir(), 'mdread-edit-selftest.md');
      // CRLF frontmatter on purpose — the fmLines offset is the easiest thing
      // to get wrong, and a wrong offset silently edits the neighbouring block.
      const before = '---\r\ntitle: T\r\n---\r\n\n# Head\n\nfirst para\n\n```python\nx = 1\n```\n\nlast para\n';
      fs.writeFileSync(tmp, before);
      open(tmp);
      await new Promise(r => setTimeout(r, 1200));

      // edit the middle paragraph through the real UI path
      await win.webContents.executeJavaScript(`(async () => {
        setEdit(true);
        editBlock([...write.querySelectorAll('p[data-ls]')].find(p => p.textContent === 'first para'));
        editing.ta.value = 'EDITED para';
        await commitEdit();
      })()`);
      await new Promise(r => setTimeout(r, 400));
      const after = fs.readFileSync(tmp, 'utf8');
      console.log('EDIT_ROUNDTRIP ' + (after === before.replace('first para', 'EDITED para')));

      // appending is the "supplement" path: it must land at the end, intact
      await win.webContents.executeJavaScript(`(async () => {
        appendBlock();
        editing.ta.value = '## 补充\\n\\nmy own note';
        await commitEdit();
      })()`);
      await new Promise(r => setTimeout(r, 400));
      console.log('EDIT_APPEND ' + fs.readFileSync(tmp, 'utf8').endsWith('## 补充\n\nmy own note\n'));

      // Our own write must not bounce back through the watcher and blow away an
      // open editor: wait past the 120ms debounce and the textarea is still there.
      await win.webContents.executeJavaScript(
        `editBlock(write.querySelector('h1[data-ls]')); 'ok'`);
      await new Promise(r => setTimeout(r, 600));
      console.log('EDIT_NO_RELOAD ' + await win.webContents.executeJavaScript(
        `!!document.querySelector('#write textarea.ed') && !!editing`));

      // An external change re-renders and detaches that textarea, with no blur
      // in Chromium, so nothing commits it. The next click must open a fresh
      // editor, NOT flush the stale range into what the watcher just loaded.
      const external = '# Head\n\nreplaced by another tool\n';
      await win.webContents.executeJavaScript(`editing.ta.value = 'STALE EDIT'; 'ok'`);
      fs.writeFileSync(tmp, external);
      await new Promise(r => setTimeout(r, 900));   // past the 120ms debounce
      await win.webContents.executeJavaScript(
        `editBlock(write.querySelector('p[data-ls]')); 'ok'`);
      await new Promise(r => setTimeout(r, 500));
      console.log('EDIT_NO_ORPHAN ' + (fs.readFileSync(tmp, 'utf8') === external));

      // an external change since load must be refused, not clobbered
      fs.writeFileSync(tmp, 'CHANGED BEHIND OUR BACK\n');
      const verdict = await win.webContents.executeJavaScript(
        `mdread.saveDoc({ text: 'clobber\\n', baseline: source, dir: ctx.dir, name: ctx.name })`);
      console.log('EDIT_CONFLICT ' + (verdict === 'conflict'
        && fs.readFileSync(tmp, 'utf8') === 'CHANGED BEHIND OUR BACK\n'));
      fs.unlinkSync(tmp);
    }

    // --- the same editing path against what breaks it: a non-UTF-8 file, CRLF,
    // a lone CR, a symlink, a group-writable mode, the watcher's stale-view
    // latch. Own directory — the symlink leg needs two paths side by side.
    {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-edit2-'));
      const F = n => path.join(dir, n);
      const settle = () => new Promise(r => setTimeout(r, 1200));
      const load = async (f, bytes) => { fs.writeFileSync(f, bytes); open(f); await settle() };

      // One edit the way a user makes it: edit mode, click the block, type,
      // click away. found is load-bearing — on drifted fixture text
      // editBlock(undefined) throws, the file is untouched, and half the
      // assertions below read that as a pass. typed === null = no typing.
      const uiEdit = async (match, typed) =>
        JSON.parse(await win.webContents.executeJavaScript(`(async () => {
          // no "editing = null" reset: every leg loads a document first and
          // show() drops the editor. A leg that skips that should fail loudly.
          const toastEl = document.getElementById('toast');
          toastEl.textContent = '';   // ...and its toast must not be read as ours
          setEdit(true);
          const el = [...write.querySelectorAll('p[data-ls]')]
            .find(e => e.textContent === ${JSON.stringify(match)});
          if (!el) return JSON.stringify({ found: false });
          editBlock(el);
          const opened = editing.ta.value;   // read BEFORE typing, or it is just the input
          ${typed === null ? '' : `editing.ta.value = ${JSON.stringify(typed)};`}
          await commitEdit();
          return JSON.stringify({
            found: true,
            opened,   // what the textarea showed — a desynced range opens it empty
            // which of the save verdicts the renderer surfaced, '' for none
            toast: ['saveEncoding', 'saveConflict', 'saveFail']
              .find(k => t(k) === toastEl.textContent) ?? '',
            kept: editing?.ta.value ?? null,   // null once a good save cleared the editor
            // module-scope commit flag; the assertion is wedged-or-not, so bool
            busy: editing ? !!committing : null,     // still true = wedged, uncommittable
          });
        })()`));

      // A Latin-1 file: editing any block rewrites the whole document as UTF-8
      // and turns every non-ASCII byte into U+FFFD. The baseline check cannot
      // see it — both sides are decoded strings carrying the same U+FFFD.
      {
        const f = F('latin1.md');
        const raw = Buffer.from('# Head\n\ncafé naïve\n\ntouch me\n', 'latin1');
        await load(f, raw);
        const r = await uiEdit('touch me', 'X');
        // the bytes, not just the verdict: a guard placed after the write would
        // still answer 'encoding' while the file was already destroyed
        console.log('EDIT_UTF8_REFUSED ' + (r.found && r.toast === 'saveEncoding'
          && fs.readFileSync(f).equals(raw) && r.kept === 'X'));
      }

      // CRLF in the *body*. EDIT_ROUNDTRIP's fixture has CRLF only in
      // frontmatter, whose lines are never editable.
      const crlf = '---\r\ntitle: T\r\n---\r\n\r\n# Head\r\n\r\nfirst para\r\n\r\nlast para\r\n';
      {
        // Chromium normalizes a textarea's value on read, so a CRLF block never
        // compares equal to what was put in it and commitEdit's "nothing typed"
        // return never fired: opening a block and clicking away wrote the file.
        const f = F('crlf.md');
        await load(f, crlf);
        const r = await uiEdit('first para', null);
        const unchanged = fs.readFileSync(f, 'utf8') === crlf;
        // toast/kept as well as the bytes, then a real edit on the same file:
        // "unchanged" is equally true when the save path is dead, so a bare
        // negative assertion proves nothing on its own.
        const r2 = await uiEdit('last para', 'LIVE');
        console.log('EDIT_CRLF_NOOP ' + (r.found && unchanged && r.toast === '' && r.kept === null
          && r2.found && fs.readFileSync(f, 'utf8') === crlf.replace('last para', 'LIVE')));
      }
      {
        const f = F('crlf2.md');
        await load(f, crlf);
        const r = await uiEdit('first para', 'EDITED para');
        console.log('EDIT_CRLF_EXACT ' + (r.found
          && fs.readFileSync(f, 'utf8') === crlf.replace('first para', 'EDITED para')));
      }

      // markdown-it splits lines on \r\n?|\n, split('\n') does not — two lone
      // CRs put token.map two lines ahead of the line array, so the paragraph
      // opens as an EMPTY textarea and the typing lands past the end of the file.
      {
        const f = F('cr.md');
        await load(f, '# Head\n\na\rb\rc\n\ntarget para\n');
        const r = await uiEdit('target para', 'REPLACED');
        console.log('EDIT_LONE_CR ' + (r.found && r.opened === 'target para'
          && fs.readFileSync(f, 'utf8') === '# Head\n\na\rb\rc\n\nREPLACED\n'));
        // the numbers the model is handed have to be the same numbers: on this
        // document split('\n') calls b part of line 3 while data-ls counts 4
        console.log('TOOL_SEARCH_CR '
          + (await TOOLS.search_document.run({ query: 'b' })).includes('4| b'));
      }

      // What search_document's numbers MEAN, on the one document shape that
      // tells the candidates apart: they are 1-based over the whole file, while
      // data-ls is 0-based over the frontmatter-stripped body.
      {
        const f = F('fmsearch.md');
        await load(f, '---\ntitle: T\ntags: a\n---\n# H\n\nneedle here\n');
        const hit = await TOOLS.search_document.run({ query: 'needle' });
        const ls = await evalIn(`(() => { const p = [...write.querySelectorAll('p[data-ls]')]
          .find(e => e.textContent.includes('needle')); return p ? p.dataset.ls : 'none' })()`);
        // 1-based whole-file = 7; data-ls (0-based, body) = 2; gap = fmLines + 1
        console.log('TOOL_SEARCH_FM ' + JSON.stringify({ ls, gap: 7 - +ls })
          + ' ' + (hit.includes('7| needle here') && ls === '2'));
      }

      // A symlinked note is edited *through*, not replaced: renameSync used to
      // drop a regular file on the link's path and orphan the real note.
      {
        const real = F('real.md'), link = F('link.md');
        fs.writeFileSync(real, '# Head\n\nvia the link\n');
        fs.symlinkSync('real.md', link);   // relative — the shape a notes vault uses
        open(link); await settle();
        const r = await uiEdit('via the link', 'EDITED');
        // the target's content too: isSymbolicLink() alone would pass a
        // copy-the-content-back "fix" that left the real note stale
        console.log('EDIT_SYMLINK ' + (r.found && fs.lstatSync(link).isSymbolicLink()
          && fs.readFileSync(real, 'utf8') === '# Head\n\nEDITED\n'
          && !fs.existsSync(real + '.mdread-tmp') && !fs.existsSync(link + '.mdread-tmp')));
      }

      // writeFileSync's mode applies only at creation and is umask-masked, so
      // 0664 landed as 0644. Carry our own umask: under umask 0 this leg
      // would pass on the unfixed code and prove nothing.
      {
        const um = process.umask(0o022);
        try {
          const f = F('mode.md');
          fs.writeFileSync(f, '# Head\n\ngroup writable\n');
          fs.chmodSync(f, 0o664);   // chmod is not masked — the fixture is 0664 either way
          open(f); await settle();
          const r = await uiEdit('group writable', 'EDITED');
          // the content too: the fixture is already 0664, so the mode half of
          // this alone is green with the whole save path dead
          console.log('EDIT_MODE_KEPT ' + (r.found && (fs.statSync(f).mode & 0o7777) === 0o664
            && fs.readFileSync(f, 'utf8') === '# Head\n\nEDITED\n'));

          // The other half of "both, not either": chmod alone lands the same
          // final 0664, so only the mode the temp is *created* with shows it.
          // Sampled at the chmod call, the one moment between the two.
          const g = F('mode600.md');
          fs.writeFileSync(g, '# Head\n\nprivate\n');
          fs.chmodSync(g, 0o600);
          open(g); await settle();
          const realChmod = fs.chmodSync;
          let atCreate = null;
          fs.chmodSync = (p, m) => {
            if (String(p).endsWith('.mdread-tmp')) atCreate ??= fs.statSync(p).mode & 0o7777;
            return realChmod(p, m);
          };
          let r2;
          try { r2 = await uiEdit('private', 'EDITED') } finally { fs.chmodSync = realChmod }
          console.log('EDIT_MODE_CREATE ' + (r2.found && atCreate === 0o600
            && (fs.statSync(g).mode & 0o7777) === 0o600
            && fs.readFileSync(g, 'utf8') === '# Head\n\nEDITED\n'));
        } finally { process.umask(um) }   // or a rejection above leaves teardown at 022
      }

      // lastWritten is what WE wrote. A later change back to exactly that
      // content — git checkout, a sync rollback — must not be skipped as "our
      // own save", or the window shows text that is not on disk.
      {
        const f = F('watch.md'), T = '# Head\n\nT\n';
        await load(f, '# Head\n\nalpha\n');
        const OTHER = '# Head\n\nOTHER\n';
        const r = await uiEdit('alpha', 'T');              // lastSeen === T
        // the whole leg's premise is that WE wrote T; without this it runs
        // fine on external writes alone and stays green with saving dead
        const saved = fs.readFileSync(f, 'utf8') === T;
        fs.writeFileSync(f, OTHER);                        // external — must reload
        await new Promise(z => setTimeout(z, 900));
        // the midpoint, or the leg is green with the save path dead: its final
        // expectation is also exactly what our own save would have produced
        const mid = await win.webContents.executeJavaScript('source');
        fs.writeFileSync(f, T);                            // back to exactly what we wrote
        await new Promise(z => setTimeout(z, 900));
        const shown = await win.webContents.executeJavaScript('source');
        // and the other half of the same latch: an event that changed nothing —
        // an identical-bytes atomic save, an mtime re-stamp — must not reload,
        // because a reload throws away whatever is in the textarea.
        await win.webContents.executeJavaScript(
          `editBlock(write.querySelector('p[data-ls]')); editing.ta.value = 'MID EDIT'; 'ok'`);
        fs.writeFileSync(f, T);                            // same bytes again
        await new Promise(z => setTimeout(z, 900));
        const survived = await win.webContents.executeJavaScript(
          `const ok = !!document.querySelector('#write textarea.ed') && !!editing;
           editing = null; ok`);
        console.log('WATCH_STALE_VIEW ' + (r.found && saved && mid === OTHER && shown === T
          && survived && fs.readFileSync(f, 'utf8') === T));
      }

      // A symlink already sitting on the temp path: a plain 'w' writes straight
      // through it, overwriting an arbitrary file and then renaming it over the
      // note. rm clears the link, 'wx' refuses to follow one that comes back,
      // and the save still succeeds.
      {
        const f = F('planted.md'), victim = F('victim.txt');
        fs.writeFileSync(victim, 'SECRET\n');
        await load(f, '# Head\n\nplant me\n');
        fs.symlinkSync(victim, f + '.mdread-tmp');
        const r = await uiEdit('plant me', 'EDITED');
        console.log('EDIT_TMP_SYMLINK ' + (r.found && r.toast === ''
          && fs.readFileSync(victim, 'utf8') === 'SECRET\n'
          && !fs.lstatSync(f).isSymbolicLink()
          && fs.readFileSync(f, 'utf8') === '# Head\n\nEDITED\n'));
      }

      // baseline identifies content, not the file. Two notes holding the same
      // bytes are indistinguishable to it, so main must also refuse when the
      // renderer names a document other than the one main has open.
      {
        const f = F('mismatch.md'), src = '# Head\n\nsame bytes\n';
        await load(f, src);
        const verdict = await win.webContents.executeJavaScript(
          `mdread.saveDoc({ text: 'clobber\\n', baseline: source, dir: ctx.dir, name: 'elsewhere.md' })`);
        console.log('EDIT_PATH_MISMATCH ' + (verdict === 'conflict'
          && fs.readFileSync(f, 'utf8') === src));
      }

      // A BOM before the opening --- (every Windows editor) misses the
      // frontmatter regex and renders the YAML as a setext h2. The lone CR
      // inside it is the only reachable difference lines() makes to fmLines,
      // and a wrong fmLines types past the end of the file.
      {
        const f = F('bomfm.md');
        const src = '﻿---\ntitle: T\rextra: 1\n---\n\n# Head\n\ntarget para\n';
        await load(f, src);
        const spans = await win.webContents.executeJavaScript(
          `document.querySelectorAll('#write .fm span').length`);   // 2 keys × 2 cells
        const r = await uiEdit('target para', 'REPLACED');
        console.log('EDIT_FM_OFFSET ' + (r.found && spans === 4 && r.opened === 'target para'
          && fs.readFileSync(f, 'utf8') === src.replace('target para', 'REPLACED')));
      }

      // The append path against what EDIT_APPEND's fixture cannot model: CRLF,
      // and a hard break's two spaces on the last line. The blank-line strip
      // must not eat those spaces, and both separators follow the document.
      {
        const f = F('append.md');
        await load(f, '# Head\r\n\r\nlast para  \r\n');
        await win.webContents.executeJavaScript(`(async () => {
          setEdit(true); appendBlock(); editing.ta.value = 'A\\nB'; await commitEdit();
        })()`);
        await settle();
        console.log('EDIT_APPEND_EOL ' + (fs.readFileSync(f, 'utf8')
          === '# Head\r\n\r\nlast para  \r\n\r\nA\r\nB\r\n'));
      }

      // Why the encoding guard round-trips instead of scanning for U+FFFD: a
      // valid UTF-8 file may contain one, and includes() refuses it forever.
      {
        const f = F('fffd.md');
        const src = '# Head\n\nreplacement � inside valid UTF-8\n\ntarget para\n';
        await load(f, src);
        const r = await uiEdit('target para', 'REPLACED');
        console.log('EDIT_UTF8_OK ' + (r.found && r.toast === ''
          && fs.readFileSync(f, 'utf8') === src.replace('target para', 'REPLACED')));
      }

      // The documented ceiling, pinned so it cannot quietly get worse: a block
      // whose *interior* mixes endings collapses to the first line's ending when
      // edited, and a no-op on that same block still writes nothing.
      {
        const f = F('mixed.md'), src = '# Head\n\nA\r\nB\rC\n';
        await load(f, src);
        const noop = await uiEdit('A\nB\nC', null);
        const untouched = fs.readFileSync(f, 'utf8') === src;
        const r = await uiEdit('A\nB\nC', 'A\nB2\nC');
        console.log('EDIT_MIXED_EOL ' + (noop.found && untouched && r.found
          && fs.readFileSync(f, 'utf8') === '# Head\n\nA\r\nB2\r\nC\n'));
      }

      // An external write while the editor is dirty must not discard the typing.
      // The reload is held instead and applied when the editor closes. (A
      // clipboard stash was rejected: the clipboard is user state too.)
      {
        const f = F('held.md'), src = '# Head\n\nhold me\n';
        const external = '# Head\n\nfrom another tool\n';
        await load(f, src);
        // lit separately from the text: a message written into an off-screen
        // element is not a message, and a red line must say which half broke.
        const state = () => win.webContents.executeJavaScript(`JSON.stringify({
          ta: document.querySelector('#write textarea.ed')?.value ?? null,
          toast: document.getElementById('toast').textContent,
          lit: ${LIT},
          src: source, held: +!!held,
        })`);
        // IIFE, not a top-level const: executeJavaScript evaluates in the page's
        // global scope, so a second call would redeclare it and throw.
        const clearToast = () => win.webContents.executeJavaScript(`(() => {
          const te = document.getElementById('toast');
          te.textContent = ''; te.style.opacity = 0; return 'ok' })()`);
        await clearToast();
        await win.webContents.executeJavaScript(`(() => {
          setEdit(true);
          editBlock([...write.querySelectorAll('p[data-ls]')].find(e => e.textContent === 'hold me'));
          editing.ta.value = 'KEEP ME'; 'ok'
        })()`);
        fs.writeFileSync(f, external);
        await new Promise(z => setTimeout(z, 900));   // past the 120ms debounce
        const during = JSON.parse(await state());
        const msgs = JSON.parse(await win.webContents.executeJavaScript(
          `JSON.stringify({ held: t('editHeld'), conflict: t('saveConflict'), lost: t('editLost') })`));

        // Then try to SAVE. source is stale the moment a reload is held, so
        // saveDoc compares the wrong baseline and answers 'conflict' every time.
        // The toast must not promise "your edit is still here" when the only
        // remaining exit destroys it.
        await clearToast();
        // commitEdit(), the same entry point uiEdit uses. NOT a synthesized
        // ⌘Enter: that binding is ta.blur(), and blur() without focus is a
        // silent no-op. The held-reload interaction is what is under test.
        await win.webContents.executeJavaScript(`commitEdit()`);
        await new Promise(z => setTimeout(z, 900));
        const afterCommit = JSON.parse(await state());

        // Esc inside the textarea applies what was held and therefore throws the
        // typed text away. show()'s own editLost branch cannot fire (closeEditor
        // nulls editing first), so this path must say so itself.
        await clearToast();
        await win.webContents.executeJavaScript(
          `editing?.ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 'ok'`);
        await new Promise(z => setTimeout(z, 900));
        const afterEsc = JSON.parse(await state());
        await win.webContents.executeJavaScript(`editing = null; setEdit(false); 'ok'`);
        console.log('EDIT_HELD ' + JSON.stringify({ during, afterCommit, afterEsc }) + ' '
          + (during.ta === 'KEEP ME' && during.toast === msgs.held && during.src === src
            // the promise the message makes must be one the app can keep
            && !/still here|还在/.test(msgs.held)
            && afterCommit.ta === 'KEEP ME' && afterCommit.toast === msgs.conflict
            && afterEsc.ta === null && afterEsc.src === external
            && afterEsc.toast === msgs.lost && afterEsc.held === 0
            && [during, afterCommit, afterEsc].every(s => s.lit === 1)));
      }

      // held must not outlive a save that succeeded. The way in: the file
      // changes while you type and then changes BACK, so the baseline matches
      // again and the same commit goes through. A stale reload surviving that
      // save reverts the view on the next editor close.
      {
        const f = F('heldclear.md'), src = '# Head\n\nround trip\n';
        await load(f, src);
        await win.webContents.executeJavaScript(`(() => {
          setEdit(true);
          editBlock([...write.querySelectorAll('p[data-ls]')].find(e => e.textContent === 'round trip'));
          editing.ta.value = 'SAVED TEXT'; 'ok'
        })()`);
        fs.writeFileSync(f, '# Head\n\nsomeone else\n');
        await new Promise(z => setTimeout(z, 900));
        fs.writeFileSync(f, src);                     // ...and back again
        await new Promise(z => setTimeout(z, 900));
        // commitEdit(), not a synthesized ⌘Enter — see EDIT_HELD above.
        await win.webContents.executeJavaScript(`commitEdit()`);
        await new Promise(z => setTimeout(z, 900));
        const wrote = fs.readFileSync(f, 'utf8');
        const cleared = await win.webContents.executeJavaScript(`+!held`);
        // ...and the observable consequence: opening and closing an editor after
        // a good save must not walk the document back to what was held.
        await win.webContents.executeJavaScript(`(() => {
          editBlock([...write.querySelectorAll('p[data-ls]')].find(e => e.dataset.ls));
          editing.ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 'ok'
        })()`);
        await new Promise(z => setTimeout(z, 900));
        const after = await win.webContents.executeJavaScript(`source`);
        await win.webContents.executeJavaScript(`editing = null; setEdit(false); 'ok'`);
        console.log('EDIT_HELD_CLEARED ' + JSON.stringify({ wrote, cleared, after }) + ' '
          + (wrote.includes('SAVED TEXT') && cleared === 1 && after.includes('SAVED TEXT')));
      }

      // A rejected invoke leaves the commit flag set with no toast: a textarea
      // that can be neither committed nor discarded. Handler restored in a
      // finally. Reading the flag cannot fail — commitEdit attaches its finally
      // at creation, so it is always clear by the time a caller resumes — so the
      // assertion is retryability: the words survive AND the retry reaches disk.
      {
        const f = F('wedge.md');
        await load(f, '# Head\n\nwedge me\n');
        ipcMain.removeHandler('save-doc');
        ipcMain.handle('save-doc', () => { throw new Error('selftest') });
        let r;
        try { r = await uiEdit('wedge me', 'X') }
        finally { ipcMain.removeHandler('save-doc'); ipcMain.handle('save-doc', saveDoc) }
        const retry = JSON.parse(await win.webContents.executeJavaScript(`(async () => {
          const had = !!editing;
          await commitEdit();
          return JSON.stringify({ had, gone: editing ? 0 : 1 });
        })()`));
        await new Promise(z => setTimeout(z, 400));
        const disk = fs.readFileSync(f, 'utf8');
        console.log('EDIT_SAVE_THROW ' + JSON.stringify({ ...r, ...retry, disk }) + ' '
          + (r.found && r.toast === 'saveFail' && r.kept === 'X' && r.busy === false
             && retry.had === true && retry.gone === 1 && disk === '# Head\n\nX\n'));
      }

      // The editor is hosted INSIDE the block, so it inherits the theme rather
      // than copying it. Nothing here hardcodes a theme value, so a theme the
      // app has never seen still dresses its own editor.
      {
        const f = F('wear.md');
        await load(f, '# Big Head\n\nalpha para\n\nbeta para\n\ngamma para\n');
        const r = JSON.parse(await win.webContents.executeJavaScript(`(async () => {
          setEdit(true);
          const px = e => getComputedStyle(e);
          const h1 = write.querySelector('h1[data-ls]');
          const was = px(h1);
          const before = { size: was.fontSize, fam: was.fontFamily, weight: was.fontWeight };
          // Opening an editor must not move the page. #write is zoomed, blocks
          // carry padding, and the height floor is written in different units
          // than it is measured in — each of those shifts the document.
          const wasH = +h1.getBoundingClientRect().height.toFixed(1);
          const wasNext = +h1.nextElementSibling.getBoundingClientRect().top.toFixed(1);
          editBlock(h1);
          const stable = {
            h: +h1.getBoundingClientRect().height.toFixed(1) === wasH ? 1 : 0,
            next: +h1.nextElementSibling.getBoundingClientRect().top.toFixed(1) === wasNext ? 1 : 0,
          };
          const ta = px(editing.ta), host = editing.ta.parentElement;
          const worn = {
            size: ta.fontSize, fam: ta.fontFamily, weight: ta.fontWeight,
            border: ta.borderTopWidth, bg: ta.backgroundColor,
            hosted: host.tagName, marked: host.classList.contains('editing') ? 1 : 0,
            rows: editing.ta.rows,
          };
          // A real click on another block: blur fires FIRST and starts the
          // commit, so the click lands while the save is in flight. Both close
          // paths, because they differ where it matters — with nothing typed the
          // commit closes the editor SYNCHRONOUSLY and only the re-render is
          // still in flight.
          const jump = async text => {
            const target = [...write.querySelectorAll('p[data-ls]')]
              .find(e => e.textContent === text);
            const want = +target.dataset.ls;
            const box = target.getBoundingClientRect();
            const x = box.left + box.width / 2, y = box.top + box.height / 2;
            editing.ta.blur();                     // real order: blur, then click
            // Hit-test at dispatch time, as a real click does: the node captured
            // above may already be detached by the re-render, and an event on a
            // detached node reaches no listener at all.
            document.elementFromPoint(x, y)
              .dispatchEvent(new MouseEvent('click', { bubbles: true }));
            await new Promise(z => setTimeout(z, 500));
            // isConnected and activeElement, not just the line number: an editor
            // on a node the re-render detached keeps a perfectly correct ls
            // while being invisible and un-typeable.
            // (No backticks in here. They end the template literal.)
            return editing && editing.ls - fmLines === want
              && editing.ta.isConnected && document.activeElement === editing.ta ? 1 : 0;
          };
          const moved = await jump('beta para');       // h1 closed untouched
          const opened = editing ? editing.ta.value : null;
          if (editing) editing.ta.value = 'beta para edited';
          const movedTyped = editing ? await jump('gamma para') : 0;   // closed with a save
          // Tab used to move focus out, which blurs, which writes the file.
          let tabbed = null;
          if (editing) {
            editing.ta.focus();
            editing.ta.setSelectionRange(0, 0);
            editing.ta.dispatchEvent(new KeyboardEvent('keydown',
              { key: 'Tab', bubbles: true, cancelable: true }));
            tabbed = editing.ta.value;
            editing = null;                 // discard, do not write the indent
          }
          setEdit(false);
          return JSON.stringify({ before, worn, stable, moved, opened, movedTyped, tabbed });
        })()`));
        const same = r.before.size === r.worn.size && r.before.fam === r.worn.fam
          && r.before.weight === r.worn.weight;
        console.log('EDIT_WEARS_THE_BLOCK ' + JSON.stringify(r) + ' '
          + (same && parseFloat(r.before.size) > 20   // the h1 really is oversized here
             && r.worn.border === '0px' && r.worn.bg === 'rgba(0, 0, 0, 0)'
             && r.worn.hosted === 'H1' && r.worn.marked === 1 && r.worn.rows === 1
             && r.stable.h === 1 && r.stable.next === 1
             && r.moved === 1 && r.opened === 'beta para' && r.movedTyped === 1
             && r.tabbed === '  gamma para'));
        await win.webContents.executeJavaScript(`editing = null; setEdit(false); 'ok'`);
      }

      // markdown-it's list tokens end past the blank line that terminates the
      // list, so the editor opens every list with a phantom empty last line and
      // committing there eats the separator, absorbing the paragraph below.
      // It rewrites the user's file silently, so it gets a disk assertion.
      {
        const f = F('shapes.md');
        const src = '- one\n- two\n\nA following paragraph.\n\n---\n\n'
                  + 'A paragraph long enough that clicking near its start is nowhere near its end.\n';
        await load(f, src);
        const r = JSON.parse(await win.webContents.executeJavaScript(`(async () => {
          setEdit(true);
          const ul = write.querySelector('ul[data-ls]');
          editBlock(ul);
          const listValue = editing.ta.value;
          const spell = editing.ta.spellcheck;
          editing.ta.value = '- one\\n- two\\n- three';
          await commitEdit();

          // An hr is 1.5px tall with overflow hidden from the UA sheet, so an
          // editor hosted in one used to be invisible while still writing to
          // disk on blur. Height, not just presence.
          const hr = write.querySelector('hr[data-ls]');
          editBlock(hr);
          const hrH = Math.round(editing.ta.getBoundingClientRect().height);
          editing = null; await show(source, { ...ctx, keepScroll: true });

          // Click near the START of a long paragraph. The old editor always
          // parked the caret at value.length regardless of where you clicked.
          const p = [...write.querySelectorAll('p[data-ls]')]
            .find(e => e.textContent.startsWith('A paragraph long enough'));
          const box = p.getBoundingClientRect();
          const x = box.left + 30, y = box.top + 8;
          document.elementFromPoint(x, y).dispatchEvent(
            new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
          await new Promise(z => setTimeout(z, 300));
          const caret = editing ? editing.ta.selectionStart : -1;
          const len = editing ? editing.ta.value.length : -1;
          editing = null; setEdit(false);
          await show(source, { ...ctx, keepScroll: true });
          return JSON.stringify({ listValue, spell, hrH, caret, len });
        })()`));
        await new Promise(z => setTimeout(z, 400));
        const disk = fs.readFileSync(f, 'utf8');
        console.log('EDIT_BLOCK_SHAPES ' + JSON.stringify({ ...r, merged: !disk.includes('three\n\nA following') })
          + ' ' + (r.listValue === '- one\n- two'          // no phantom trailing line
                   && disk === src.replace('- two\n', '- two\n- three\n')
                   && r.spell === false && r.hrH > 10
                   && r.caret >= 0 && r.caret < 12 && r.len > 60));
        await win.webContents.executeJavaScript(`editing = null; setEdit(false); 'ok'`);
      }

      // Four ways an open editor lied about the document around it.
      {
        const f = F('lies.md');
        await load(f, '# H\n\nAAA target\n\nBBB target here\n\n'
                    + '```js\nconst x = 1;\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n');
        const r = JSON.parse(await win.webContents.executeJavaScript(`(async () => {
          const out = {};
          setEdit(true);
          const toastEl = document.getElementById('toast');

          // stopPropagation in the capture phase kills the target's own onclick,
          // so the copy button copied nothing in edit mode. writeText is stubbed
          // so a clipboard permission quirk cannot redden a routing assertion.
          const pre0 = write.querySelector('pre');
          toastEl.textContent = '';
          let copied = '';
          const realWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
          navigator.clipboard.writeText = t => { copied = t; return Promise.resolve() };
          pre0.querySelector('.copy').dispatchEvent(new MouseEvent('click', { bubbles: true }));
          navigator.clipboard.writeText = realWrite;
          out.copyRan = copied.indexOf('const x = 1;') === 0 ? 1 : 0;
          out.copyKeptClosed = editing ? 0 : 1;
          out.copyToast = toastEl.textContent;

          // ...and a click on a CLOSED fence's padding found no data-ls, since
          // the stamp lived on the code alone. render() mirrors it onto the pre,
          // so the padding opens the editor like the rest of the block.
          const pb = pre0.getBoundingClientRect();
          document.elementFromPoint(pb.left + 4, pb.top + 4).dispatchEvent(
            new MouseEvent('click', { bubbles: true, clientX: pb.left + 4, clientY: pb.top + 4 }));
          await new Promise(z => setTimeout(z, 100));
          out.padOpens = editing && editing.ta.value.includes('const x = 1;')
            && editing.ta.parentElement.tagName === 'PRE' ? 1 : 0;
          editing = null; await show(source, { ...ctx, keepScroll: true });

          // A fence stamps its CODE and the wipe deletes it, so an OPEN fence
          // carried no data-ls: clicking its own padding found no block and
          // closed the editor it was already hosting.
          const code = write.querySelector('pre code[data-ls]');
          editBlock(code);
          const pre = editing.ta.parentElement;
          out.preStamped = pre.dataset.ls != null ? 1 : 0;
          toastEl.textContent = '';
          const b = pre.getBoundingClientRect();
          document.elementFromPoint(b.left + 3, b.top + 3)
            .dispatchEvent(new MouseEvent('click', { bubbles: true,
              clientX: b.left + 3, clientY: b.top + 3 }));
          await new Promise(z => setTimeout(z, 400));
          out.preStillOpen = editing ? 1 : 0;
          out.preToast = toastEl.textContent;
          editing = null; await show(source, { ...ctx, keepScroll: true });

          // A table is replaced, not hosted, so the height floor must not go on
          // the node replaceWith is about to drop.
          const table = write.querySelector('table[data-ls]');
          const tallWas = Math.round(table.getBoundingClientRect().height);
          const nextWas = Math.round(write.lastElementChild.getBoundingClientRect().top);
          editBlock(table);
          out.tableFloor = Math.round(editing.ta.getBoundingClientRect().height) >= tallWas ? 1 : 0;
          out.tableMarked = editing.ta.classList.contains('editing') ? 1 : 0;
          out.tableDrift = Math.round(write.lastElementChild.getBoundingClientRect().top) - nextWas;
          editing = null; await show(source, { ...ctx, keepScroll: true });

          // An open editor has emptied its block, so annotate() counts one
          // occurrence too few and the highlight lands on the wrong copy —
          // and occ goes to localStorage, so it is wrong for good.
          localStorage.removeItem(annoKey());
          annos = [];
          const p2 = [...write.querySelectorAll('p[data-ls]')]
            .find(e => e.textContent.startsWith('BBB'));
          editBlock([...write.querySelectorAll('p[data-ls]')]
            .find(e => e.textContent.startsWith('AAA')));
          const rg = document.createRange();
          rg.setStart(p2.firstChild, 4); rg.setEnd(p2.firstChild, 10);
          getSelection().removeAllRanges(); getSelection().addRange(rg);
          out.annoRefused = annotate('n') == null ? 1 : 0;
          out.annoCount = annos.length;
          editing = null; getSelection().removeAllRanges();
          await show(source, { ...ctx, keepScroll: true });

          // Escape is the one closeEditor nobody awaits. A click landing while
          // its re-render was still running opened an editor, and the
          // suspended show() then skipped paintAdd() for the rest of the run.
          const ps = [...write.querySelectorAll('p[data-ls]')];
          editBlock(ps[0]);
          const box = ps[1].getBoundingClientRect();
          const cx = box.left + 20, cy = box.top + box.height / 2;
          editing.ta.dispatchEvent(new KeyboardEvent('keydown',
            { key: 'Escape', bubbles: true, cancelable: true }));
          document.elementFromPoint(cx, cy).dispatchEvent(
            new MouseEvent('click', { bubbles: true, clientX: cx, clientY: cy }));
          await new Promise(z => setTimeout(z, 600));
          out.escOpened = editing ? 1 : 0;
          editing = null;
          await show(source, { ...ctx, keepScroll: true });
          out.addBlock = document.getElementById('add-block') ? 1 : 0;

          setEdit(false);
          return JSON.stringify(out);
        })()`));
        console.log('EDIT_OPEN_LIES ' + JSON.stringify(r) + ' '
          + (r.copyRan === 1 && r.copyKeptClosed === 1 && r.copyToast === ''
             && r.padOpens === 1
             && r.preStamped === 1 && r.preStillOpen === 1 && r.preToast === ''
             && r.tableFloor === 1 && r.tableMarked === 1 && Math.abs(r.tableDrift) <= 1
             && r.annoRefused === 1 && r.annoCount === 0
             && r.escOpened === 1 && r.addBlock === 1));
        await win.webContents.executeJavaScript(`editing = null; setEdit(false); 'ok'`);
      }

      // scroll positions parked on paths we are about to delete would sit in
      // localStorage forever, and edit mode is this block's own leftover — the
      // next assertion appended here would inherit a live editor.
      await win.webContents.executeJavaScript(
        `editing = null; setEdit(false);   // drop the wedge leg's editor, don't commit it
         Object.keys(localStorage).filter(k => k.startsWith('mdreadPos:' + ${JSON.stringify(dir)}))
           .forEach(k => localStorage.removeItem(k)); 'ok'`);
      fs.rmSync(dir, { recursive: true, force: true });
    }

    // Five entry points, one root: a failed read or stat in main returns in
    // silence — a chmod 000 file, an argv launch, a deleted tree row, a
    // directory named foo.md, and the watcher's re-read of a deleted open file.
    // Each leg clears #toast, then asserts the basename appears and the title
    // did not move.
    {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-open-'));
      const F = n => path.join(dir, n);
      const wait = ms => new Promise(r => setTimeout(r, ms));
      // Clear the channel BOTH ways — the text and the inline opacity the fade
      // timer normally leaves behind — so the app has to raise it again itself.
      const clear = () => win.webContents.executeJavaScript(`(() => {
        const te = document.getElementById('toast');
        te.textContent = ''; te.style.opacity = 0; return document.title })()`);
      // ...and whether it is ACTUALLY ON SCREEN, not merely written into — LIT.
      const seen = () => win.webContents.executeJavaScript(
        `JSON.stringify([document.getElementById('toast').textContent,
                         document.title, ${LIT}])`);

      fs.writeFileSync(F('good.md'), '# good\n\nbody\n');
      fs.writeFileSync(F('noperm.md'), '# nope\n');
      fs.chmodSync(F('noperm.md'), 0o000);
      fs.mkdirSync(F('adir.md'));
      fs.writeFileSync(F('gone.md'), '# gone\n\nstill here\n');

      open(F('good.md')); await wait(1200);
      const legs = {};
      for (const [name, file] of [['missing', '/nope/nope.md'], ['noperm', F('noperm.md')],
                                  ['adir', F('adir.md')]]) {
        const title0 = await clear();
        open(file);
        await wait(600);                          // well inside the 1600ms fade
        const [msg, title, lit] = JSON.parse(await seen());
        legs[name] = { msg, kept: +(title === title0), lit };
      }
      // ...and the watcher's own re-read of a document that no longer exists
      open(F('gone.md')); await wait(1200);
      const title0 = await clear();
      fs.unlinkSync(F('gone.md'));
      await wait(900);                            // past the 120ms debounce
      const [msg, title, lit] = JSON.parse(await seen());
      legs.deleted = { msg, kept: +(title === title0 && title === 'gone'), lit };

      // Two failures inside one fade window: the second must not replace the
      // first with no trace, leaving one message for two broken files.
      {
        await clear();
        open(F('gone1.md')); open(F('gone2.md'));
        await wait(600);
        const [msg, , lit] = JSON.parse(await seen());
        legs.twice = { msg, lit };
      }

      // The startup shape: open()'s say() calls fire synchronously, before the
      // renderer has registered native.onToast, so they were dropped. The gate
      // is isLoading(), and a reload is the only way to re-enter it from here —
      // an argv launch cannot be staged inside a process that has already booted.
      {
        win.webContents.reload();
        open('/nope/startup.md');                 // synchronous, mid-load — as argv is
        await new Promise(r => win.webContents.once('did-finish-load', r));
        await wait(600);
        const [msg, , lit] = JSON.parse(await seen());
        legs.startup = { msg, lit };            // no `kept`: a reload has no title to keep
        open(F('good.md')); await wait(1200);     // put a document back for what follows
      }

      fs.chmodSync(F('noperm.md'), 0o600);
      await win.webContents.executeJavaScript(
        `Object.keys(localStorage).filter(k => k.startsWith('mdreadPos:' + ${JSON.stringify(dir)}))
           .forEach(k => localStorage.removeItem(k)); 'ok'`);
      fs.rmSync(dir, { recursive: true, force: true });
      console.log('OPEN_FAIL_TOLD ' + JSON.stringify(legs) + ' '
        + (legs.missing.msg.includes('nope.md') && legs.noperm.msg.includes('noperm.md')
          && legs.adir.msg.includes('adir.md') && legs.deleted.msg.includes('gone.md')
          && legs.startup.msg.includes('startup.md')
          && legs.twice.msg.includes('gone1.md') && legs.twice.msg.includes('gone2.md')
          // every leg must be VISIBLE, not merely written
          && Object.values(legs).every(l => l.lit === 1)
          && ['missing', 'noperm', 'adir', 'deleted'].every(k => legs[k].kept === 1)));
    }

    // A document must not be able to switch off the app's own UI: every check
    // above that reads #toast is worth only what this leg is worth.
    // Leg 1, the CSS way: a <style> rule hiding #toast. style is in the strip
    // list — asserted as BOTH, the element gone from #write and the toast lit,
    // since either half alone is green with the other broken.
    // Leg 2, what stripping cannot reach: an inline style painting a fixed
    // full-window div. LIT is NOT an instrument for it — checkVisibility is
    // occlusion-blind — and neither is elementFromPoint, since #toast is
    // pointer-events: none and is skipped. What is left is counting pixels,
    // which capturePage does from here without CDP. The toast is painted a
    // colour nothing else uses, so a count over its own rectangle means the
    // toast is what is on screen there.
    // off is the reachability control — the same capture with the toast down
    // must read ~0, so a capture that silently stopped working cannot pass by
    // always reading full. clean is the unattacked side.
    {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-hide-'));
      const F = n => path.join(dir, n);
      const wait = ms => new Promise(r => setTimeout(r, ms));
      fs.writeFileSync(F('clean.md'), '# clean\n\nnothing hostile here\n');
      fs.writeFileSync(F('css.md'),
        '# css\n\n<style>#toast{display:none!important}\n.b.tool{display:none!important}</style>\n\nbody\n');
      fs.writeFileSync(F('overlay.md'),
        '# overlay\n\n<div style="position:fixed;inset:0;z-index:2147483647;background:#fff"></div>\n');
      // The top-layer variant. z-index cannot reach past #write's isolation, but
      // an open popover paints above every stacking context — so this one DID
      // cover the toast. The invisible full-window button opens it with no JS:
      // the reader's first click anywhere in the page is the trigger.
      fs.writeFileSync(F('popover.md'),
        '# popover\n\n<div id="p" popover="manual" style="position:fixed;inset:0;background:#fff"></div>\n'
        + '<button popovertarget="p" style="position:fixed;inset:0;opacity:0"></button>\n');
      // sticky, so no fade timer can race the capture, and the app's own toast()
      // is what raises it — not an inline opacity this file wrote itself.
      const arm = on => win.webContents.executeJavaScript(`(() => {
        const te = document.getElementById('toast');
        toast('MEASURE', true);
        te.style.transition = 'none';
        te.style.background = '#ff00ff';
        te.style.opacity = ${on ? 1 : 0};
        const r = te.getBoundingClientRect();
        return JSON.stringify({ x: Math.round(r.x), y: Math.round(r.y),
                                width: Math.round(r.width), height: Math.round(r.height) }) })()`);
      // % of the toast's own rectangle that is actually magenta on screen.
      // toBitmap() is BGRA; #ff00ff is B and R high with G low, which no theme
      // and no shadow in this app produces. (getBitmap() is the same bytes but
      // deprecated on this Electron, and warns into the run.)
      const magenta = async on => {
        const box = JSON.parse(await arm(on));
        win.focus();                    // an unfocused window hands back a stale surface
        await wait(250);
        const b = (await win.webContents.capturePage(box)).toBitmap();
        let hit = 0;
        for (let i = 0; i + 3 < b.length; i += 4)
          if (b[i] > 200 && b[i + 1] < 60 && b[i + 2] > 200) hit++;
        return Math.round(400 * hit / b.length);
      };
      const legs = {};
      for (const [name, file] of [['clean', F('clean.md')], ['css', F('css.md')],
                                  ['overlay', F('overlay.md')], ['popover', F('popover.md')]]) {
        open(file);
        await wait(1200);
        // The reader's click. Not .click() on the button by id — that passes
        // even if the button never covered anything. elementFromPoint at the
        // centre of #write is the real path; opened says it got the top layer.
        if (name === 'popover') Object.assign(legs, JSON.parse(
          await win.webContents.executeJavaScript(`(() => {
            const r = write.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            hit?.click();
            // hit is the positive control: the attacker's invisible button is
            // still there and still what a reader's click lands on, so opened
            // being 0 means the popover was removed, not that we missed.
            return JSON.stringify({ hit: hit?.tagName || '',
              opened: +!!document.querySelector('#write [popover]:popover-open') }) })()`)));
        legs[name] = { pct: await magenta(true),
          // Did the hostile document actually get on screen? Without this, pct,
          // styles and lit read IDENTICALLY for a defeated attack and a fixture
          // that never opened. open() cannot tell us — fire-and-forget, and its
          // failure toast is overwritten by arm()'s MEASURE — so ask the DOM.
          loaded: await win.webContents.executeJavaScript(
            `+(write.querySelector('h1')?.textContent === ${JSON.stringify(name)})`),
          styles: await win.webContents.executeJavaScript("write.querySelectorAll('style').length"),
          lit: await win.webContents.executeJavaScript(LIT) };
      }
      legs.off = { pct: await magenta(false) };
      await win.webContents.executeJavaScript(
        `(() => { const te = document.getElementById('toast');
                  te.style.background = te.style.opacity = te.style.transition = ''; return 1 })()`);
      open(path.join(root, 'test.md')); await wait(1200);
      fs.rmSync(dir, { recursive: true, force: true });
      console.log('DOC_CANNOT_HIDE_UI ' + JSON.stringify(legs) + ' '
        // leg 0: every fixture is the one it claims to be — see loaded
        + (['clean', 'css', 'overlay', 'popover'].every(n => legs[n].loaded === 1)
          // leg 1: the <style> never reaches the document, AND the toast is lit
          && legs.css.styles === 0 && legs.css.lit === 1
          // leg 2: the overlay does not cover the toast — pixels, not a style read
          && legs.overlay.pct > 60
          // leg 3: the top-layer variant, which isolation does NOT stop
          && legs.popover.pct > 60 && legs.opened === 0 && legs.hit === 'BUTTON'
          // reachability both ways: unattacked reads full, toast down reads empty
          && legs.clean.pct > 60 && legs.off.pct < 5));
    }

    // The uncaught-error net. Leg 1, the runtime half: render() throws and
    // show() is called UNAWAITED, as onOpen calls it, so the rejection escapes
    // to window. The restore-and-show-again at the end is the positive control;
    // without it this leg is green with the app left broken.
    // Leg 2, the boot half, is HONESTLY a synthesized ErrorEvent: it proves the
    // handler routes to #drop while the page is unloaded, not that a real
    // mid-script abort reaches it (which cannot be staged from in here).
    {
      const probe = JSON.parse(await win.webContents.executeJavaScript(`(async () => {
        const toastEl = document.getElementById('toast'), dropEl = document.getElementById('drop');
        const wait = ms => new Promise(s => setTimeout(s, ms));
        const realRender = render, r = {};
        toastEl.textContent = '';
        toastEl.style.opacity = 0;                   // the app has to raise it itself
        // What the app believes is open, BEFORE the failed activation.
        const was = [source, ctx.name, fmLines, write.textContent];
        window.render = () => { throw new Error('SELFTEST_RENDER') };
        show('# x', { name: 'x.md' });               // unawaited, as onOpen does it
        await wait(400);
        r.toast = toastEl.textContent;
        // ...and after. A render that throws must leave the three pieces of
        // "which document is this" where they were, or the screen shows the old
        // document while the AI tools and the save identity name the new one.
        r.rolledBack = +(source === was[0] && ctx.name === was[1] && fmLines === was[2]);
        // NOT a source-vs-getter comparison: __mdread.source IS source and can
        // never fail. Read the DOM, which a failed activation must not touch.
        // (No backticks in this probe. They end the template literal.)
        r.domAgrees = +(write.textContent === was[3]);
        r.lit = ${LIT};
        // The two symptoms behind the handler. First: restoring latching true
        // silently ends scroll-position saving for the session...
        r.restoring = +restoring;
        // ...and the window keeps showing the PREVIOUS document while source and
        // ctx.name are the new one, so the AI answers about a file the user
        // cannot see. That does not heal in 1.6s, so the message must not fade.
        await wait(1800);
        r.stillLit = ${LIT};
        window.render = realRender;
        await show('# recovered\\n\\nbody\\n', { name: 'x.md' });
        r.recovered = +(write.textContent.includes('recovered') && !restoring);
        const had = document.body.classList.contains('loaded');
        document.body.classList.remove('loaded');
        dispatchEvent(new ErrorEvent('error', { message: 'SELFTEST_BOOT' }));
        r.drop = dropEl.textContent;
        document.body.classList.toggle('loaded', had);
        dropEl.innerHTML = t('dropHint');
        localStorage.removeItem('mdreadPos:x.md');
        return JSON.stringify(r);
      })()`));
      console.log('RENDER_THROW_SHOWN ' + JSON.stringify(probe) + ' '
        + (probe.toast.includes('SELFTEST_RENDER') && probe.lit === 1
          && probe.restoring === 0 && probe.stillLit === 1 && probe.recovered === 1
          && probe.rolledBack === 1 && probe.domAgrees === 1
          && probe.drop.includes('SELFTEST_BOOT')));
    }

    // A crashed renderer left the main process alive with a working menu bar
    // over a permanently blank window. Wrapped in a timeout so a failure goes
    // red instead of hanging the suite.
    {
      // A fixed directory, and 'crash.md' because document.title is the file's
      // STEM: mkdtemp would leave a fresh mdreadPos: key behind every run, and a
      // name of mdread-crash-selftest.md makes the title that, not 'crash'.
      const dir = path.join(os.tmpdir(), 'mdread-crash-selftest');
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      const f = path.join(dir, 'crash.md');
      fs.writeFileSync(f, '# crash\n\nstill readable\n');
      open(f);
      await new Promise(r => setTimeout(r, 1200));
      win.webContents.forcefullyCrashRenderer();
      const t0 = Date.now();
      let last = 'never answered';
      const recovered = await Promise.race([
        (async () => {
          for (let i = 0; i < 24; i++) {
            // The backoff is at the TOP and unconditional: evalIn REJECTS
            // immediately mid-navigation (EVAL_ERR), so under the JSON branch
            // all 24 polls burn in 0-1 ms and this reds before the renderer
            // could possibly be back.
            await new Promise(r => setTimeout(r, 250));
            const got = await evalIn(`JSON.stringify([document.title, source.length])`, 1000);
            last = got;
            if (!got.startsWith('[')) continue;
            const [title, len] = JSON.parse(got);
            if (title === 'crash' && len > 0) return got;
          }
          return 'NEVER ' + last;
        })(),
        new Promise(r => setTimeout(() => r('TIMEOUT ' + last), 20000)),
      ]);
      await evalIn(
        `Object.keys(localStorage).filter(k => k.startsWith('mdreadPos:' + ${JSON.stringify(dir)}))
           .forEach(k => localStorage.removeItem(k)); 'ok'`);
      fs.rmSync(dir, { recursive: true, force: true });
      // The elapsed ms is diagnostics: a failure here must have spent real time
      // waiting, and a number near zero is the harness's fault, not the app's.
      console.log('RENDER_GONE_RECOVERS ' + !/^(TIMEOUT|NEVER)/.test(recovered)
        + ' ' + recovered + ' in ' + (Date.now() - t0) + 'ms');
    }

    // The history wedge: open-path answering true for a file whose read fails
    // leaves navTo set, and only trackHist clears it — which paint() calls only
    // on a document that arrived. Assert the verdict, then assert the keys still
    // work afterwards, which is the part the user feels.
    {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdread-wedge-'));
      const F2 = n => path.join(dir, n);
      for (const n of ['a.md', 'b.md', 'c.md']) fs.writeFileSync(F2(n), '# ' + n + '\n\nbody\n');
      for (const n of ['a.md', 'b.md', 'c.md']) { open(F2(n)); await new Promise(r => setTimeout(r, 700)) }
      // history now: back = [a, b], showing c
      fs.chmodSync(F2('b.md'), 0o000);              // stats fine, reads EACCES
      // The verdict itself: true here was the lie the whole wedge rested on.
      const verdict = await evalIn(`native.openPath(${JSON.stringify(F2('b.md'))})`);
      // ...and now the path the user actually walks. First back lands on the
      // unreadable file and must fail WITHOUT latching; the second must still
      // work. With the old boolean, navTo stayed set and every later ⌘[ was
      // swallowed by if (!from.length || navTo) return.
      const walk = JSON.parse(await evalIn(`(async () => {
        CMD.back();
        await new Promise(z => setTimeout(z, 900));
        const afterBad = [document.title, String(navTo)];
        CMD.back();
        await new Promise(z => setTimeout(z, 900));
        return JSON.stringify({ afterBad, afterGood: document.title });
      })()`, 8000));
      fs.chmodSync(F2('b.md'), 0o644);
      console.log('OPEN_VERDICT_HONEST ' + JSON.stringify({ verdict, ...walk })
        + ' ' + (verdict === false
                 && walk.afterBad[1] === 'null'     // not latched
                 && walk.afterGood === 'a'));       // ...so the next back still moves
      await evalIn(
        `Object.keys(localStorage).filter(k => k.startsWith('mdreadPos:' + ${JSON.stringify(dir)}))
           .forEach(k => localStorage.removeItem(k)); 'ok'`);
      fs.rmSync(dir, { recursive: true, force: true });
    }

    // The payload side of the menu. Every word main.js sends over the key
    // channel must resolve to a CMD entry in the renderer — KEYS_PANEL checks
    // the accelerator LABELS, so a mistyped payload was silent at both ends
    // (it used to synthesise a keydown nobody handled). Read from main.js's
    // own source so adding a menu item cannot skip this.
    {
      const src = read(path.join(root, 'main.js'), '');
      const words = [...new Set([...src.matchAll(/send\('key', '([^']+)'\)/g)].map(m => m[1]))];
      const missing = JSON.parse(await evalIn(
        `JSON.stringify(${JSON.stringify(words)}.filter(k => typeof CMD[k] !== 'function'))`));
      console.log('KEY_VOCABULARY ' + JSON.stringify({ words: words.length, missing })
        + ' ' + (words.length >= 15 && Array.isArray(missing) && missing.length === 0));
    }

    // The CSP is the one containment mechanism nothing asserted. The strip
    // list and isolation have DOC_CANNOT_HIDE_UI, the scheme test has
    // NO_META_NAV and EXTERNAL_SCHEME — but the CSP line was guarded by its
    // own comment and nothing else. Both halves are asserted: remote images
    // LOAD (opened by choice — display beat the tracking-pixel concern), and
    // fetch/XHR stays dead (connect-src 'none').
    // Served from a throwaway LOCAL server, and that is the whole point: the
    // first version of this leg pointed at https://example.com and passed with
    // the CSP deliberately loosened, because this machine has no route out —
    // it was asserting "the network is down", not "the CSP holds". With a live
    // socket behind the URL, a block can only come from the policy.
    // ponytail: form-action is not exercised — that needs a real submit, and no
    // renderer path builds one. Add a leg if a form ever renders.
    {
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ'
        + 'AAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      const srv = http.createServer((_q, res) => {
        res.writeHead(200, { 'content-type': 'image/png',
                             'access-control-allow-origin': '*' });
        res.end(png);
      });
      await new Promise(r => srv.listen(0, '127.0.0.1', r));
      const url = 'http://127.0.0.1:' + srv.address().port + '/beacon.png';
      const v = await evalIn(`(async () => {
        const u = ${JSON.stringify(url)};
        const img = await new Promise(done => {
          const i = new Image();
          i.onload = () => done('loaded'); i.onerror = () => done('blocked');
          i.src = u;
          setTimeout(() => done('timeout'), 3000);
        });
        let net = 'allowed';
        try { await fetch(u) } catch { net = 'blocked' }
        return JSON.stringify({ img, net });
      })()`, 8000);
      srv.close();
      const r = /^\{/.test(v) ? JSON.parse(v) : null;
      console.log('CONTAINMENT ' + v.slice(0, 80)
        + ' ' + (!!r && r.img === 'loaded' && r.net === 'blocked'));
    }

    // The renderer's own selftest() — katex, mermaid, srcMap, the annotation
    // round trip, ~20 checks — was reachable only by a human opening
    // index.html#selftest, so it ran on the honour system. Drive it from here;
    // it loads its own fixture documents and cleans up after itself. Last on
    // purpose: it replaces the open document, and running it on the renderer
    // the crash leg just recovered is a free stress test.
    {
      const v = await evalIn('selftest()', 20000);
      console.log('BROWSER_SELFTEST ' + JSON.stringify(String(v).slice(0, 120)) + ' ' + (v === 'PASS'));
    }

  };

  // Put the user's ⌘P recents back (stashed at the top of main). The run's own
  // opens — test.md's siblings, the temp edit copy, the tree fixture — are not
  // the user's history, and one of those paths is a directory that no longer
  // exists. Filtered, not restored verbatim: the snapshot is taken 2500ms after
  // load, by which time this run's own ./test.md is already in it, and it
  // faithfully preserved the /var/folders/… paths leaked by every earlier
  // crashed run. This is the one owner of the key.
  // Run from the tail of the chain, not the bottom of main(): main() throwing
  // anywhere after the stash used to leave the list cleared and never put back.
  const restoreRecents = async () => {
    if (recents0 === undefined) return console.log('RECENTS_RESTORED true (never stashed)');
    let keep = [];
    try {
      keep = JSON.parse(recents0 || '[]')
        .filter(p => !p.startsWith(os.tmpdir()) && p !== './test.md');
    } catch {}
    // ...and bounded, for the same reason: a dead renderer must not hang the
    // suite on its way out. A timeout here means the list could not be put back.
    const v = await evalIn(`(() => {
      const keep = ${JSON.stringify(keep)};
      if (keep.length) localStorage.mdreadRecents = JSON.stringify(keep);
      else localStorage.removeItem('mdreadRecents');
      const z = ${JSON.stringify(zoom0 ?? null)};
      if (z == null) { localStorage.removeItem('mdreadZoom'); setZoom(1) }
      else { localStorage.mdreadZoom = z; setZoom(+z) }
      return localStorage.mdreadRecents ?? '(none)';
    })()`);
    // A verdict, not just a log line: a timeout here means the list could NOT be
    // put back, and that was printing as a normal-looking line nobody counts.
    console.log('RECENTS_RESTORED ' + !/^EVAL_(ERR|TIMEOUT)/.test(v) + ' ' + v.slice(0, 60));
  };

  win.webContents.once('did-finish-load', () => {
    // Snapshot before anything runs, restore no matter how the run ends. Without
    // this an async throw in main() was an unhandled rejection: app.quit() never
    // ran, the suite HUNG instead of going red, and CONFIG stayed pointed at a
    // dead ephemeral port — poisoning the next run.
    const cfg0 = read(CONFIG, '{}');
    const notes0 = fs.existsSync(NOTES) ? fs.readFileSync(NOTES) : null;
    main()
      .catch(e => { console.error('SELFTEST HARNESS FAILED ' + (e.stack || e)); process.exitCode = 1 })
      .then(restoreRecents)
      .then(() => console.log('VERDICT ' + (reds ? reds + ' red' : 'all green')))
      .finally(() => {
        fs.writeFileSync(CONFIG, cfg0, { mode: 0o600 });
        if (notes0 === null) fs.rmSync(NOTES, { force: true });
        else fs.writeFileSync(NOTES, notes0);
        // app.quit() ignores process.exitCode — measured, a thrown harness still
        // exited 0. app.exit is the one that carries a code out.
        // Flushed first: console.log to a PIPE is asynchronous and quitting does
        // not wait for it, so the run's LAST line was arriving truncated —
        // silently unreadable, on the line that reports the user's ⌘P list.
        process.stdout.write('', () => (process.exitCode ? app.exit(1) : app.quit()));
      });
  });
};
