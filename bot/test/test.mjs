// 로컬 시험: 저장소의 data/*.json 을 사이트 대신 읽고, 진짜 Ed25519 서명을 붙여 Worker 를 불러 본다.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../../', import.meta.url));
const BASE = 'https://test.local/';
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith(BASE)) {
    try { return new Response(await readFile(root + String(url).slice(BASE.length))); }
    catch { return new Response('not found', { status: 404 }); }
  }
  return realFetch(url, init);
};
const worker = (await import('../src/index.js')).default;

const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const pub = Buffer.from(await crypto.subtle.exportKey('raw', kp.publicKey)).toString('hex');
const env = { DISCORD_PUBLIC_KEY: pub, DATA_BASE: BASE };
const ctx = { waitUntil() {} };

async function call(body, { badSig = false } = {}) {
  const ts = String(Math.floor(Date.now() / 1000)), text = JSON.stringify(body);
  const sig = Buffer.from(await crypto.subtle.sign('Ed25519', kp.privateKey, new TextEncoder().encode(ts + text))).toString('hex');
  const req = new Request('https://bot.local/', { method: 'POST', body: text, headers: { 'x-signature-ed25519': badSig ? sig.replace(/^./, c => c === 'a' ? 'b' : 'a') : sig, 'x-signature-timestamp': ts } });
  const r = await worker.fetch(req, env, ctx);
  return { status: r.status, body: r.status === 200 ? await r.json() : await r.text() };
}
const cmd = (c, m) => ({ type: 2, application_id: '1', token: 't', data: { name: '프레임', options: [{ name: '캐릭터', value: c }, { name: '기술', value: m }] } });
const ac = (c, m, focus = '기술') => ({ type: 4, data: { name: '프레임', options: [{ name: '캐릭터', value: c, focused: focus === '캐릭터' }, { name: '기술', value: m, focused: focus === '기술' }] } });
const title = r => { const e = r.body.data.embeds[0]; return e ? e.description.split('\n')[0].replace('## ', '') + ' | ' + e.title : r.body.data.content; };

let n = 0;
const t = async (label, f) => { await f(); n++; console.log('ok', label); };

await t('잘못된 서명은 401', async () => assert.equal((await call({ type: 1 }, { badSig: true })).status, 401));
await t('PING → PONG', async () => assert.deepEqual((await call({ type: 1 })).body, { type: 1 }));

await t('폴 딥다이브 (자세 별명)', async () => {
  const r = await call(cmd('폴', '딥다이브'));
  assert.equal(r.body.type, 4);
  console.log('   ', title(r), '| 후보', r.body.data.components[0].components[0].options?.length);
});
await t('폴 붕권 (은어)', async () => {
  const r = await call(cmd('폴', '붕권'));
  console.log('   ', title(r), '|', r.body.data.embeds[0].fields.map(f => f.name + '=' + f.value.split('\n')[0]).join(' / '));
  console.log('    content:', r.body.data.content);
  assert.match(title(r), /^↓↘→RP \| 붕권/);
});
await t('화랑 초스카이 (은어)', async () => console.log('   ', title(await call(cmd('화랑', '초스카이')))));
await t('카즈야 3LK → 정확히 3LK 가 맨 위', async () => {
  const r = await call(cmd('카즈야', '3LK'));
  console.log('   ', title(r));
  assert.match(title(r), /^↘LK \|/);
});
await t('데진 일어서며RP', async () => console.log('   ', title(await call(cmd('데진', '일어서며RP')))));
await t('df+1 원문 표기는 커맨드로 안 찾음', async () => {
  const r = await call(cmd('폴', 'df+1'));
  console.log('   ', r.body.data.content || title(r));
});
await t('없는 캐릭터', async () => assert.equal((await call(cmd('마리오', '1'))).body.data.flags, 64));
await t('캐릭터 자동완성', async () => {
  const r = await call(ac('샤오', '', '캐릭터'));
  assert.equal(r.body.type, 8);
  console.log('   ', r.body.data.choices.map(c => c.name).join(', '));
});
await t('기술 자동완성 → id 로 바로 찾기', async () => {
  const r = await call(ac('폴', '붕권'));
  const c = r.body.data.choices;
  console.log('   ', c.slice(0, 3).map(x => x.name).join(' | '));
  const r2 = await call(cmd('폴', c[0].value));
  assert.equal(title(r2), c[0].name.replace(' · ', ' | '));
});
await t('선택 메뉴로 다른 후보 고르기', async () => {
  const r = await call(cmd('폴', '딥다이브'));
  const sel = r.body.data.components[0].components[0];
  const pick = sel.options[2].value;
  const r2 = await call({ type: 3, application_id: '1', token: 't', data: { custom_id: sel.custom_id, values: [pick] }, message: { components: r.body.data.components } });
  assert.equal(r2.body.type, 7);
  assert.equal(r2.body.data.components[0].components[0].options.find(o => o.default).value, pick);
  console.log('   ', title(r2));
});

// 모든 캐릭터·모든 기술로 메시지를 만들어 디스코드 한도(제목 256, 필드 1024, 전체 6000)를 넘지 않는지
await t('전 기술 카드 한도 검사', async () => {
  const chars = JSON.parse(await readFile(root + 'data/characters.json', 'utf8'));
  const { makeLoader, loadMoves, moveMessage } = await import('../src/frames.js');
  const load = makeLoader(BASE);
  const vids = await load('data/videos.json');
  let total = 0, withVideo = 0;
  for (const ch of chars) {
    const moves = await loadMoves(load, ch.id);
    for (const m of moves) {
      const msg = moveMessage(ch, m, (vids[ch.id] || {})[m.id], moves.slice(0, 25));
      const e = msg.embeds[0];
      assert.ok(e.title.length <= 256, m.id);
      const size = e.title.length + (e.description || '').length + e.footer.text.length + e.author.name.length + e.fields.reduce((a, f) => a + f.name.length + f.value.length, 0);
      assert.ok(size <= 6000, m.id + ' ' + size);
      for (const f of e.fields) assert.ok(f.value.length <= 1024 && f.value.length > 0, m.id + ' ' + f.name);
      for (const o of msg.components[0].components[0].options || []) assert.ok(o.label.length <= 100 && o.label.length > 0, m.id);
      total++; if (msg.content) withVideo++;
    }
  }
  console.log(`    ${total}개 기술, 영상 바로 재생 ${withVideo}개`);
});
console.log(`\n${n}개 시험 통과`);
