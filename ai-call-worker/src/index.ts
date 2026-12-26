import { POLICY, cleanWords, dayKey, fixPrompt, invalid, invalidFix, invalidSuggest, invalidTrans, overLimit, suggestPrompt, systemPrompt, transPrompt, type Fix, type FixBody, type ReactBody, type TransBody } from './policy';

const CHECK: Record<string, (b: unknown) => string | null> = { '/react': invalid, '/fix': invalidFix, '/translate': invalidTrans, '/suggest': invalidSuggest };

export interface Env {
  GOOGLE_TTS_KEY: string; // wrangler secret put GOOGLE_TTS_KEY (Text-to-Speech API만 쓰게 제한한 키)
  GEMINI_KEY: string; // wrangler secret put GEMINI_KEY (Gemini는 따로 만든 키여야 해요)
  LIMITS: KVNamespace;
  ALLOWED_ORIGINS: string; // 쉼표로 구분
}

const json = (data: unknown, status: number, origin: string) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin, vary: 'origin' },
  });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('origin') || '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
    if (!allowed.includes(origin)) return new Response('forbidden', { status: 403 });
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } });
    }
    const path = new URL(req.url).pathname;
    if (req.method !== 'POST' || !Object.hasOwn(CHECK, path)) return json({ error: 'not_found' }, 404, origin);

    const body = (await req.json().catch(() => null)) as (ReactBody & FixBody & TransBody) | null;
    const bad = CHECK[path](body);
    if (bad || !body) return json({ error: 'bad_request', field: bad }, 400, origin);

    // shortcut: KV 횟수 세기는 동시에 몰리면 몇 번 더 통과할 수 있어요. 사용자가 많아지면 Durable Object나 DB로 바꿔요
    // 첨삭도 AI 대답 1번으로 같은 한도에서 세요. 번역·추천(help)은 따로 세지만 전체 한도는 같이 써요
    const help = path === '/translate' || path === '/suggest';
    const ip = req.headers.get('cf-connecting-ip') || 'none';
    const keys = { device: dayKey(help ? 'hd' : 'd', body.device), ip: dayKey(help ? 'hip' : 'ip', ip), all: dayKey('all', 'all') };
    const [d, i, a] = await Promise.all([keys.device, keys.ip, keys.all].map((k) => env.LIMITS.get(k)));
    const n = { device: Number(d) || 0, ip: Number(i) || 0, all: Number(a) || 0 };
    if (overLimit(n, help)) return json({ error: 'limit' }, 429, origin);
    // 횟수는 AI 대답이 성공했을 때만 센다 (AI 장애로 하루 한도가 헛되이 줄지 않게)
    const ttl = { expirationTtl: 60 * 60 * 26 };
    const count = () => Promise.all([env.LIMITS.put(keys.device, String(n.device + 1), ttl), env.LIMITS.put(keys.ip, String(n.ip + 1), ttl), env.LIMITS.put(keys.all, String(n.all + 1), ttl)]);
    const left = (help ? POLICY.helpPerDevicePerDay : POLICY.perDevicePerDay) - n.device - 1;
    const cut = (v: unknown, m: number) => (typeof v === 'string' ? v.slice(0, m) : '');
    const talk = `${(body.history ?? []).map((l) => `${l.who === 'ai' ? (path === '/react' ? 'You' : body.scene.who) : 'Learner'}: ${l.en}`).join('\n')}`;

    try {
      if (path === '/translate') {
        const out = await gemini<{ from?: string; text?: string; words?: unknown }>(env, transPrompt(body), `Text to translate: ${JSON.stringify(body.text)}`, TRANS_SCHEMA, POLICY.transMaxTokens);
        if ('error' in out) return json(out, 502, origin);
        if (!out.text) return json({ error: 'no_reply' }, 502, origin);
        await count();
        return json({ from: out.from === 'learn' ? 'learn' : 'native', text: cut(out.text, 1500), words: cleanWords(out.words), left }, 200, origin);
      }
      if (path === '/suggest') {
        const out = await gemini<{ items?: { en?: string; tr?: string }[] }>(env, suggestPrompt(body), `Chat so far:\n${talk}`, SUGGEST_SCHEMA, POLICY.maxTokens);
        if ('error' in out) return json(out, 502, origin);
        const items = (Array.isArray(out.items) ? out.items : []).filter((x) => x?.en).slice(0, 2).map((x) => ({ en: cut(x.en, 160), tr: cut(x.tr, 160) }));
        if (!items.length) return json({ error: 'no_reply' }, 502, origin);
        await count();
        return json({ items, left }, 200, origin);
      }
      if (path === '/fix') {
        const out = await gemini<Fix>(env, fixPrompt(body), `Chat so far:\n${talk}\n\nLearner's message to give feedback on: ${JSON.stringify(body.said)}`, FIX_SCHEMA, POLICY.fixMaxTokens);
        if ('error' in out) return json(out, 502, origin);
        if (!out.better) return json({ error: 'no_reply' }, 502, origin);
        await count();
        const changed = Array.isArray(out.changed) ? out.changed.filter((w) => typeof w === 'string' && w).slice(0, 6).map((w) => w.slice(0, 40)) : [];
        return json({ good: cut(out.good, 200), better: cut(out.better, 200), changed, why: cut(out.why, 300), tr: cut(out.tr, 200), heard: cut(out.heard, 40), meant: cut(out.meant, 40), words: cleanWords(out.words), alts: cleanWords(out.alts, 2, 160), grammar: cut(out.grammar, 300), left }, 200, origin);
      }
      const out = await gemini<{ en?: string; ko?: string }>(env, systemPrompt(body), `Call so far:\n${talk}\n\nLearner just said: ${JSON.stringify(body.said)}`, REACT_SCHEMA, POLICY.maxTokens);
      if ('error' in out) return json(out, 502, origin);
      if (!out?.en) return json({ error: 'no_reply' }, 502, origin);
      const en = out.en.slice(0, 200);
      const mute = body.mute || (body.learn || 'en') !== 'en'; // 목소리는 영어뿐이에요
      const audio = mute ? '' : await speak(en, env.GOOGLE_TTS_KEY, body.voice === 'm' ? POLICY.voiceMale : POLICY.voice);
      if (!audio && !mute) return json({ error: 'tts' }, 502, origin); // 목소리 없이 글만 보내지 않아요 (앱은 대본 음성으로 이어가요)
      await count();
      return json({ en, ko: (out.ko || '').slice(0, 200), audio, left }, 200, origin);
    } catch (e) {
      console.log('error', String(e).slice(0, 200));
      // 실패해도 앱은 대본으로 이어가요
      return json({ error: 'upstream' }, 502, origin);
    }
  },
};

// want·fits는 앱에 안 보내요: 답하기 전에 사용자가 진짜 한 말과 대본이 맞는지 먼저 따져 보게 하는 칸
const REACT_SCHEMA = {
  type: 'OBJECT',
  properties: { want: { type: 'STRING' }, fits: { type: 'BOOLEAN' }, en: { type: 'STRING' }, ko: { type: 'STRING' } },
  required: ['want', 'fits', 'en', 'ko'],
  propertyOrdering: ['want', 'fits', 'en', 'ko'],
};
const WORDS = { type: 'ARRAY', items: { type: 'OBJECT', properties: { w: { type: 'STRING' }, m: { type: 'STRING' } }, required: ['w', 'm'] } };
const TRANS_SCHEMA = { type: 'OBJECT', properties: { from: { type: 'STRING', enum: ['native', 'learn'] }, text: { type: 'STRING' }, words: WORDS }, required: ['from', 'text', 'words'] };
const SUGGEST_SCHEMA = { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: { en: { type: 'STRING' }, tr: { type: 'STRING' } }, required: ['en', 'tr'] } } }, required: ['items'] };
const FIX_SCHEMA = {
  type: 'OBJECT',
  properties: { good: { type: 'STRING' }, better: { type: 'STRING' }, changed: { type: 'ARRAY', items: { type: 'STRING' } }, why: { type: 'STRING' }, tr: { type: 'STRING' }, heard: { type: 'STRING' }, meant: { type: 'STRING' }, words: WORDS, grammar: { type: 'STRING' }, alts: WORDS },
  required: ['good', 'better', 'changed', 'why', 'tr', 'heard', 'meant', 'words', 'grammar', 'alts'],
};

/** Gemini에 JSON으로 물어봐요. 실패하면 { error } */
async function gemini<T>(env: Env, system: string, user: string, schema: object, maxOutputTokens: number): Promise<T | { error: string; status?: number }> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${POLICY.model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { maxOutputTokens, responseMimeType: 'application/json', responseSchema: schema },
    }),
  });
  if (!r.ok) {
    console.log('gemini', r.status, (await r.text()).slice(0, 300)); // wrangler tail로 이유 확인 (키·사용자 말은 안 남겨요)
    return { error: r.status === 429 ? 'busy' : 'upstream', status: r.status };
  }
  const d = (await r.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[] };
  const c = d.candidates?.[0];
  if (c?.finishReason !== 'STOP' || !c.content?.parts?.[0]?.text) return { error: 'no_reply' };
  return JSON.parse(c.content.parts[0].text) as T;
}

/** Google Chirp 3 HD로 읽은 mp3(base64). 실패하면 null */
async function speak(text: string, key: string, name: string): Promise<string | null> {
  const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ input: { text }, voice: { languageCode: 'en-US', name }, audioConfig: { audioEncoding: 'MP3' } }),
  }).catch(() => null);
  if (!r?.ok) return null;
  const d = (await r.json().catch(() => null)) as { audioContent?: string } | null;
  return d?.audioContent || null;
}
