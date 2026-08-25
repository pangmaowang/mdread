// Stub OpenAI-compatible endpoint. The first turn of a conversation asks for
// two tools (arguments deliberately split across deltas); the follow-up answers.
// Exercises the loop. Stateless on purpose — a call counter would make a second
// run of the regression take the wrong branch.
const http = require('node:http');

const sse = (res, obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
const delta = d => ({ choices: [{ delta: d }] });

http.createServer((req, res) => {
  let body = '';
  req.on('data', c => (body += c));
  req.on('end', () => {
    // a stray/malformed request must not kill the fixture mid-regression —
    // a dead stub makes later checks silently pass
    let sent;
    try { sent = JSON.parse(body) } catch { console.log('STUB_BAD_REQUEST'); res.end(); return }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    // This file used to also print DOCCTX / TOOLS_SENT / SYSTEM_SENT /
    // TOOL_RESULTS / DOC_SEEN / MEMO_SEEN. Nothing read them: they land on THIS
    // process's stdout, and the harness runs in the Electron process. Proof:
    // both agent tools were made to throw, `DOC_SEEN false` printed right here,
    // and all 26 harness lines stayed green. Those invariants are now asserted
    // by selftest-main.js's ASK_TOOLS, against a provider it owns and reads.
    // What is left is a fixture, and a fixture should have no opinions.

    // tool results in the history ⇒ this is the follow-up, not a fresh ask
    if (!sent.messages.some(m => m.role === 'tool')) {
      sse(res, delta({ content: '先查一下。' }));
      // tool 0: name and args arrive in pieces, as real APIs stream them
      sse(res, delta({ tool_calls: [{ index: 0, id: 'c0', function: { name: 'read_' } }] }));
      sse(res, delta({ tool_calls: [{ index: 0, function: { name: 'document', arguments: '{}' } }] }));
      sse(res, delta({ tool_calls: [{ index: 1, id: 'c1', function: { name: 'remember', arguments: '{"note":' } }] }));
      sse(res, delta({ tool_calls: [{ index: 1, function: { arguments: '"用户在读排版测试"}' } }] }));
    } else {
      sse(res, delta({ content: '这篇是排版测试文档。' }));
    }
    res.end('data: [DONE]\n\n');
  });
}).listen(8791, () => console.log('STUB_UP'));
