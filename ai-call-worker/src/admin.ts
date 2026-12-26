// 운영자 화면(/admin). 비밀값은 이 창을 닫으면 잊어요. 신고 내용은 남이 쓴 글이라 textContent로만 보여 줘요
export const adminPage = (nonce: string) => `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>그룹방 운영</title>
<style nonce="${nonce}">body{margin:0 auto;max-width:640px;padding:16px;background:#f4f5f7;color:#191b1e;font:15px/1.5 -apple-system,"Apple SD Gothic Neo",sans-serif}
h1{font-size:20px}h2{font-size:16px;margin-top:24px}form,.b{display:flex;flex-wrap:wrap;gap:8px}input{flex:1;min-width:0;min-height:44px;border:1px solid #d5d8dd;border-radius:12px;padding:0 12px;font-size:16px}
button{min-height:44px;border:0;border-radius:12px;padding:0 14px;font:inherit;font-weight:600;background:#e6f3ff;color:#0067c7}section{background:#fff;border-radius:16px;padding:14px;margin-top:10px;overflow-wrap:anywhere}
pre{white-space:pre-wrap;font:inherit;background:#f4f5f7;border-radius:10px;padding:10px}img{width:96px;border-radius:12px}small{color:#6b6f76}</style>
<h1>그룹방 운영</h1><form id="f"><input id="k" type="password" autocomplete="off" aria-label="비밀값" placeholder="비밀값"><button>신고 보기</button></form><p id="s" role="status"></p><div id="r"></div>
<script nonce="${nonce}">
const $=(i)=>document.getElementById(i),WHY={abuse:'욕설·괴롭힘',sexual:'성적인 말·사진',contact:'연락처·개인정보',spam:'광고·도배',other:'그 밖'};
const el=(t,x)=>{const e=document.createElement(t);e.textContent=x??'';return e};
const day=(t)=>t?new Date(t).toLocaleString('ko-KR')+'까지':'풀 때까지';
const api=async(b)=>{const r=await fetch('/admin',{method:'POST',headers:{authorization:'Bearer '+$('k').value,'content-type':'application/json'},body:JSON.stringify(b)}).catch(()=>null);
 if(!r||!r.ok){$('s').textContent=!r?'연결하지 못했어요':r.status===403?'비밀값이 맞지 않아요':'하지 못했어요. 목록을 새로 불러와 주세요';return null}return r.json()};
const act=(name,ask,b)=>{const x=el('button',name);x.onclick=async()=>{if(!confirm(ask))return;const d=await api(b);if(!d)return;await list();$('s').textContent=d.ok?'했어요: '+name:'이미 닫힌 방이거나 풀린 기기예요'};return x};
async function list(){const d=await api({do:'list'});if(!d)return;$('s').textContent='';const box=$('r');box.replaceChildren(el('h2','신고 '+d.total+'개'+(d.total>d.reports.length?' (최근 '+d.reports.length+'개)':'')));
 for(const r of d.reports){const s=document.createElement('section'),b=el('div');b.className='b';s.append(el('b',(WHY[r.why]||r.why)+' · '+r.name),el('br'),el('small',(r.msg?'말':'프로필')+' 신고 · '+r.learn+' 방 · 기록은 '+day(r.until)+(r.banned?' · 막은 기기':'')));
  if(r.msg)s.append(el('pre',r.near));else{s.append(el('p',r.bio||'(소개 없음)'));if(r.pic.startsWith('data:image/jpeg;base64,')){const i=el('img');i.src=r.pic;i.alt='신고된 사진';s.append(i)}}
  if(!r.msg||r.live)b.append(act(r.msg?'이 말 지우기':'프로필 지우기','지울까요?',{do:'wipe',id:r.id}));
  b.append(act('7일 막기','7일 동안 막을까요?',{do:'ban',id:r.id,days:7}),act('계속 막기','풀 때까지 막을까요?',{do:'ban',id:r.id}));s.append(b);box.append(s)}
 box.append(el('h2','막은 기기 '+d.stops.length+'개'));
 for(const t of d.stops){const s=document.createElement('section');s.append(el('b',t.name),el('br'),el('small',(t.kind==='ban'?'못 들어와요':'별명·소개·사진을 못 써요')+' · '+day(t.until)),act('풀기','풀까요?',{do:'free',id:t.id}));box.append(s)}}
$('f').onsubmit=(e)=>{e.preventDefault();list()};
</script></html>`;
