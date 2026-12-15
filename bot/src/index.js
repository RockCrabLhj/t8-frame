// 디스코드 철권8 프레임 봇 (Cloudflare Worker, 슬래시 명령 전용)
// 디스코드가 이 주소로 명령을 보내면 서명을 확인하고 기술 카드를 돌려준다.
import { makeLoader, answer, answerPick, charChoices, findChar, loadMoves, moveChoices, errorMessage, SITE } from './frames.js';

const T = { PING: 1, COMMAND: 2, COMPONENT: 3, AUTOCOMPLETE: 4 };
const R = { PONG: 1, MESSAGE: 4, DEFERRED: 5, DEFERRED_UPDATE: 6, UPDATE: 7, CHOICES: 8 };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const hex = h => new Uint8Array(h.match(/../g).map(b => parseInt(b, 16)));
let keyCache;
async function verify(req, body, publicKey) {
  const sig = req.headers.get('x-signature-ed25519'), ts = req.headers.get('x-signature-timestamp');
  if (!sig || !ts || !publicKey) return false;
  try {
    if (!keyCache || keyCache.pk !== publicKey) keyCache = { pk: publicKey, key: await crypto.subtle.importKey('raw', hex(publicKey), { name: 'Ed25519' }, false, ['verify']) };
    return await crypto.subtle.verify('Ed25519', keyCache.key, hex(sig), new TextEncoder().encode(ts + body));
  } catch { return false; }
}

const opt = (i, name) => (i.data.options || []).find(o => o.name === name);

// 2.5초 안에 답이 나오면 바로 보내고, 늦으면 '생각 중'으로 먼저 답한 뒤 메시지를 고친다 (디스코드는 3초 제한)
async function quickOrLater(ctx, i, work, nowType, laterType) {
  const late = Symbol();
  const done = work.catch(e => { console.error(e); return errorMessage('데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'); });
  const first = await Promise.race([done, new Promise(r => setTimeout(() => r(late), 2500))]);
  if (first !== late) return json({ type: nowType, data: first });
  ctx.waitUntil(done.then(msg => fetch(`https://discord.com/api/v10/webhooks/${i.application_id}/${i.token}/messages/@original`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(msg),
  })));
  return json({ type: laterType, data: laterType === R.DEFERRED ? {} : undefined });
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'GET') return new Response(`철권8 프레임 봇이 동작 중입니다.\n${SITE}`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
    const body = await req.text();
    if (!(await verify(req, body, env.DISCORD_PUBLIC_KEY))) return new Response('Bad signature', { status: 401 });
    const i = JSON.parse(body);
    const load = makeLoader(env.DATA_BASE || SITE);

    if (i.type === T.PING) return json({ type: R.PONG });

    if (i.type === T.AUTOCOMPLETE) {
      const focused = (i.data.options || []).find(o => o.focused);
      let choices = [];
      try {
        const chars = await load('data/characters.json');
        if (focused?.name === '캐릭터') choices = charChoices(chars, focused.value);
        else if (focused?.name === '기술') {
          const ch = findChar(chars, opt(i, '캐릭터')?.value);
          if (ch) choices = moveChoices(ch.id, await loadMoves(load, ch.id), focused.value);
        }
      } catch (e) { console.error(e); }
      return json({ type: R.CHOICES, data: { choices } });
    }

    if (i.type === T.COMMAND && i.data.name === '프레임') {
      return quickOrLater(ctx, i, answer(load, opt(i, '캐릭터')?.value, opt(i, '기술')?.value), R.MESSAGE, R.DEFERRED);
    }

    if (i.type === T.COMPONENT && i.data.custom_id?.startsWith('mv:')) {
      const charId = i.data.custom_id.slice(3);
      const ids = (i.message?.components?.[0]?.components?.[0]?.options || []).map(o => o.value);
      return quickOrLater(ctx, i, answerPick(load, charId, i.data.values[0], ids), R.UPDATE, R.DEFERRED_UPDATE);
    }

    return json({ type: R.MESSAGE, data: errorMessage('알 수 없는 명령입니다.') });
  },
};
