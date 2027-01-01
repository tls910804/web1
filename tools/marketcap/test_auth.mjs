// auth.js 확인: 이름은 계정 목록을 기다리지 않고 바로, 목록을 못 받으면 계정의 ★을 덮어쓰지 않기. 실행: node tools/marketcap/test_auth.mjs
import fs from 'node:fs';
import assert from 'node:assert';
const mod = (s) => 'data:text/javascript,' + encodeURIComponent(s);
const FAKE = {
  'firebase-app': 'export const initializeApp=()=>({})',
  'firebase-auth': 'export const getAuth=()=>({}),onAuthStateChanged=(a,f)=>{globalThis.T.auth=f};export class GoogleAuthProvider{}',
  'firebase-firestore-lite': 'export const getFirestore=()=>({}),doc=(d,c,id)=>c+"/"+id,serverTimestamp=()=>0,getDoc=(d)=>d.startsWith("mine")?globalThis.T.mine():globalThis.T.get(),setDoc=async(d,v)=>{d.startsWith("mine")?globalThis.T.sm.push([d,v]):globalThis.T.saved.push(v.stars)}',
};
let src = fs.readFileSync(new URL('../../marketcap/auth.js', import.meta.url), 'utf8').replace(/import cfg from .*/, "const cfg={apiKey:'x'};");
for (const [n, s] of Object.entries(FAKE)) globalThis['M_' + n] = mod(s);
src = src.replace(/import\(B \+ n \+ '\.js'\)/, "import(globalThis['M_'+n])").replace("import(B + 'firebase-firestore-lite.js')", "import(globalThis['M_firebase-firestore-lite'])");
globalThis.window = globalThis;
globalThis.document = { createElement: () => ({}), head: { append() {} } };
const log = [], tick = () => new Promise((r) => setTimeout(r, 20));
globalThis.dispatchEvent = (e) => log.push([e.type, e.detail]);
globalThis.T = { saved: [], sm: [], mine: async () => ({ data: () => undefined }) };
await import(mod(src));
const u = { uid: '1', displayName: '이름', photoURL: '' };
let give; T.get = () => new Promise((r) => { give = r; });
T.auth(u); await tick();
assert.equal(log.filter(x=>x[0]!=='mc-mine').length, 1); assert.equal(log[0][1].user.name, '이름');       // 목록보다 이름이 먼저
await MCAuth.save(['A']); assert.equal(T.saved.length, 0);                      // 받기 전에는 저장 안 함
give({ data: () => ({ stars: ['B'] }) }); await tick();
assert.deepEqual(log.at(-1), ['mc-stars', ['B']]);
await MCAuth.save(['A', 'B']); assert.deepEqual(T.saved, [['A', 'B']]);        // 합친 뒤에는 저장
T.get = async () => { throw 'offline'; }; console.warn = () => {};
T.auth(u); await tick(); await MCAuth.save(['A']);
assert.equal(T.saved.length, 1);                                                // 못 받으면 계정 것을 그대로 둠
assert.deepEqual(log.find(x=>x[0]==='mc-mine')[1], { uid: '1', cloud: null });
assert.equal(await MCAuth.saveMine('1', [{ s: 'A', q: 1 }], 5), true); assert.deepEqual(T.sm, [['mine/1', { list: [{ s: 'A', q: 1 }], at: 5 }]]);
assert.equal(await MCAuth.saveMine('2', [], 6), false);                          // 다른 계정으로는 저장 안 함
T.mine = async () => { throw 'denied'; }; T.auth(u); await tick();
assert.equal(log.filter(x=>x[0]==='mc-mine').at(-1)[1].fail, true); assert.equal(await MCAuth.saveMine('1', [], 7), false); assert.equal(T.sm.length, 1); // 못 받았으면 계정 것을 안 덮음
console.log('auth ok');
