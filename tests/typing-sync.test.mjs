import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { emptyStore, record, recordBench, exportJson } from '../src/tools/typing/logic.ts';
import { MAX_INFLATED, encodeSync, decodeSync, syncHash, syncPayloadOf, syncSupported } from '../src/tools/typing/sync.ts';

const run = (t, withSeries = true) => ({
  t, lang: 'en', mode: 'quick', kind: 'words', secs: 30, wpm: 40 + (t % 7), raw: 45, acc: 96, chars: 50, errors: 2, ms: 30000,
  ...(withSeries ? { net: [1, 2], rawSeries: [2, 3], errSeries: [0, 1] } : {}),
});
const b64u = (buf) => Buffer.from(buf).toString('base64url');

test('sync: round trip keeps progress and drops run series', async () => {
  const st = emptyStore();
  for (const t of [1, 2, 3]) record(st, run(t), { a: { n: 5, e: 1, ms: 500, mt: 5 } });
  st.levels[2] = { stars: 2, wpm: 30, acc: 95, tries: 3 };
  st.badges.first = 99; st.course.u1l1 = { stars: 1, wpm: 10, acc: 90, tries: 2 }; st.lastBackup = 12;
  const back = await decodeSync(await encodeSync(st, 200));
  const expected = JSON.parse(JSON.stringify(st));
  for (const r of expected.runs) { delete r.net; delete r.rawSeries; delete r.errSeries; }
  assert.deepEqual(JSON.parse(JSON.stringify(back)), expected);
  assert.equal(st.runs[0].net.length, 2, 'the live store is not changed');
});

test('sync: maxRuns keeps the newest runs', async () => {
  const st = emptyStore();
  st.runs = Array.from({ length: 300 }, (_, i) => run(i + 1, false));
  const fifty = await decodeSync(await encodeSync(st, 50));
  assert.equal(fifty.runs.length, 50);
  assert.equal(fifty.runs[0].t, 251);
  assert.equal((await decodeSync(await encodeSync(st, 0))).runs.length, 0);
});

test('sync: payload is url-safe', async () => {
  const st = emptyStore();
  st.runs = Array.from({ length: 40 }, (_, i) => run(i * 977 + 1));
  assert.match(await encodeSync(st, 200), /^[A-Za-z0-9_-]+$/);
});

test('sync: bad payloads resolve to null', async () => {
  assert.equal(await decodeSync(''), null);
  assert.equal(await decodeSync('!!!'), null);
  assert.equal(await decodeSync(b64u('hello world, not deflate at all')), null);
  assert.equal(await decodeSync(b64u(deflateRawSync('not json'))), null);
  assert.equal(await decodeSync(b64u(deflateRawSync('{"app":"other","v":2}'))), null);
  const good = await encodeSync(emptyStore(), 0);
  assert.equal(await decodeSync(good.slice(0, -6)), null, 'truncated');
});

test('sync: an inflate bomb is refused without reading it all', async () => {
  assert.equal(MAX_INFLATED, 5_000_000);
  const bomb = b64u(deflateRawSync(Buffer.alloc(20_000_000)));
  assert.ok(bomb.length < 100_000);
  assert.equal(await decodeSync(bomb), null);
});

test('sync: hash helpers', () => {
  assert.equal(syncHash('abc'), '#sync=abc');
  assert.equal(syncPayloadOf('#sync=abc'), 'abc');
  assert.equal(syncPayloadOf('#x=1'), null);
  assert.equal(syncPayloadOf(''), null);
  assert.equal(syncPayloadOf('#sync='), null);
  assert.equal(syncSupported(), true);
});

test('sync: exportJson of the same data is what the payload holds', async () => {
  const st = emptyStore();
  recordBench(st, 'en', 'words', 40, 95, 1);
  const back = await decodeSync(await encodeSync(st, 10));
  assert.deepEqual(back.bench, st.bench);
  assert.ok(exportJson(st).includes('galuin-typing'));
});

// ---- backup file helper ----
import { writeBackup, canWrite, fileBackupSupported, pickBackupFile, loadHandle, saveHandle, forgetHandle } from '../src/tools/typing/filebackup.ts';

test('file backup: writeBackup writes the text, and reports failure instead of throwing', async () => {
  const log = [];
  const ok = { name: 'a.json', createWritable: async () => ({ write: async (d) => { log.push(d); }, close: async () => { log.push('closed'); } }) };
  assert.equal(await writeBackup(ok, 'hello'), true);
  assert.deepEqual(log, ['hello', 'closed']);
  const gone = { name: 'b.json', createWritable: async () => { throw new Error('NotFoundError'); } };
  assert.equal(await writeBackup(gone, 'x'), false);
  const halfway = { name: 'c.json', createWritable: async () => ({ write: async () => { throw new Error('quota'); }, close: async () => {} }) };
  assert.equal(await writeBackup(halfway, 'x'), false);
});

test('file backup: canWrite asks the browser only when told to', async () => {
  const mk = (q, r) => ({ name: 'a', createWritable: async () => ({}), queryPermission: async () => q, requestPermission: async () => r });
  assert.equal(await canWrite(mk('granted', 'denied'), false), true);
  assert.equal(await canWrite(mk('prompt', 'granted'), false), false);
  assert.equal(await canWrite(mk('prompt', 'granted'), true), true);
  assert.equal(await canWrite(mk('prompt', 'denied'), true), false);
  assert.equal(await canWrite({ name: 'a', createWritable: async () => ({}) }, false), true);
  const broken = { name: 'a', createWritable: async () => ({}), queryPermission: async () => { throw new Error('x'); } };
  assert.equal(await canWrite(broken, false), false);
});

test('file backup: outside a browser nothing is supported and nothing throws', async () => {
  assert.equal(fileBackupSupported(), false);
  assert.equal(await pickBackupFile(), null);
  assert.equal(await loadHandle(), null);
  await saveHandle({ name: 'a', createWritable: async () => ({}) });
  await forgetHandle();
});

// ---- page ----
import { readFileSync, existsSync } from 'node:fs';

const hooks = ['data-file-on', 'data-file-reconnect', 'data-file-off', 'data-file-state', 'data-sync-copy', 'data-sync-qr', 'data-sync-out', 'data-sync-msg', 'data-sync-offer', 'data-sync-text', 'data-sync-yes', 'data-sync-no', 'data-nudge'];
test('page: the backup panel has its hooks and no undefined text in en, de and ru', () => {
  for (const dir of ['', 'de/', 'ru/']) {
    const p = `dist/${dir}tools/typing/index.html`;
    assert.ok(existsSync(p), `build first (${p})`);
    const html = readFileSync(p, 'utf8');
    for (const h of hooks) assert.ok(html.includes(h), `${dir || 'en/'} ${h}`);
    const panel = html.slice(html.indexOf('tt-backup'));
    assert.ok(!panel.includes('undefined'), `${dir || 'en/'} undefined`);
    const data = JSON.parse(/data-s="([^"]*)"/.exec(html)[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
    for (const k of ['fileH', 'fileHelp', 'fileOn', 'fileOff', 'fileReconnect', 'fileState', 'fileNeeds', 'fileFail', 'syncH', 'syncHelp', 'syncCopy', 'syncCopied', 'syncCopyFail', 'syncQr', 'syncQrBig', 'syncScan', 'stNever', 'stLast', 'syncOffer', 'syncYes', 'syncNo', 'syncMerged', 'syncBad', 'nudge'])
      assert.ok(typeof data[k] === 'string' && data[k].length > 3, `${dir || 'en/'} string ${k}`);
  }
});
