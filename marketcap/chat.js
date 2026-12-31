// 로그인 없이 쓰는 채팅 칸(세계 순위 탭). 칸이 화면에 보일 때만 새 말을 받아요: 대화 중이면 5초, 조용하면 20초마다. 언어마다 방이 따로예요
{const T={
ko:{h:'채팅',s:'로그인 없이 누구나 · 최근 100개만 남아요',ph:'하고 싶은 말',send:'보내기',who:'익명 {0}',me:'나',none:'아직 아무도 말하지 않았어요. 첫 말을 남겨 보세요.',rep:'신고',repd:'신고했어요',repq:'이 말을 신고할까요?',swear:'욕설은 보낼 수 없어요.',contact:'전화번호·링크·아이디는 보낼 수 없어요.',scam:'투자 권유는 보낼 수 없어요.',fast:'{0}초 뒤에 보낼 수 있어요.',same:'방금 보낸 말과 똑같아요.',wait:'{0}분 뒤에 다시 쓸 수 있어요',max:100,ban:'도배로 보여서 잠시 막혔어요. {0}분 뒤에 다시 쓸 수 있어요.',off:'관리자가 채팅을 막았어요.',err:'연결이 안 돼요. 잠시 뒤 다시 해 주세요.'},
en:{h:'Chat',s:'No sign-in · only the last 100 messages stay',ph:'Say something',send:'Send',who:'Guest {0}',me:'You',none:'No messages yet. Be the first to say something.',rep:'Report',repd:'Reported',repq:'Report this message?',swear:'Please keep it clean.',contact:'Phone numbers, links and IDs can’t be sent.',scam:'Investment offers can’t be sent.',fast:'You can send in {0} s.',same:'You just sent the same message.',wait:'You can write again in {0} min',max:200,ban:'This looked like spam, so chat is paused. Try again in {0} min.',off:'Chat was turned off for you by the site admin.',err:'Can’t connect. Please try again soon.'},
ja:{h:'チャット',s:'ログイン不要 · 最新100件だけ残ります',ph:'メッセージ',send:'送信',who:'匿名 {0}',me:'自分',none:'まだメッセージがありません。最初のひとことをどうぞ。',rep:'通報',repd:'通報しました',repq:'このメッセージを通報しますか?',swear:'暴言は送れません。',contact:'電話番号・リンク・IDは送れません。',scam:'投資の勧誘は送れません。',fast:'{0}秒後に送れます。',same:'同じメッセージを送ったばかりです。',wait:'{0}分後にまた書けます',max:100,ban:'連続投稿とみなされ、一時停止しました。{0}分後にまた書けます。',off:'管理者によりチャットが制限されています。',err:'接続できません。少し後でもう一度お試しください。'},
zh:{h:'聊天',s:'无需登录 · 只保留最近100条',ph:'说点什么',send:'发送',who:'匿名 {0}',me:'我',none:'还没有人说话。来说第一句吧。',rep:'举报',repd:'已举报',repq:'要举报这条消息吗?',swear:'不能发送脏话。',contact:'不能发送电话号码、链接或账号。',scam:'不能发送投资推荐。',fast:'{0}秒后可以发送。',same:'刚刚发过同样的内容。',wait:'{0}分钟后可以再发',max:100,ban:'疑似刷屏,已暂停聊天。{0}分钟后可以再发。',off:'管理员已限制你使用聊天。',err:'无法连接,请稍后再试。'},
es:{h:'Chat',s:'Sin iniciar sesión · solo quedan los últimos 100',ph:'Escribe algo',send:'Enviar',who:'Anónimo {0}',me:'Tú',none:'Aún no hay mensajes. Escribe el primero.',rep:'Denunciar',repd:'Denunciado',repq:'¿Denunciar este mensaje?',swear:'No se permiten insultos.',contact:'No se pueden enviar teléfonos, enlaces ni usuarios.',scam:'No se pueden enviar ofertas de inversión.',fast:'Podrás enviar en {0} s.',same:'Acabas de enviar lo mismo.',wait:'Podrás escribir en {0} min',max:200,ban:'Parecía spam, así que el chat está en pausa. Vuelve en {0} min.',off:'El administrador ha bloqueado tu acceso al chat.',err:'No hay conexión. Inténtalo de nuevo en un momento.'},
id:{h:'Obrolan',s:'Tanpa masuk · hanya 100 pesan terakhir',ph:'Tulis sesuatu',send:'Kirim',who:'Anonim {0}',me:'Saya',none:'Belum ada pesan. Jadilah yang pertama.',rep:'Laporkan',repd:'Dilaporkan',repq:'Laporkan pesan ini?',swear:'Kata kasar tidak boleh dikirim.',contact:'Nomor telepon, tautan, dan ID tidak boleh dikirim.',scam:'Ajakan investasi tidak boleh dikirim.',fast:'Bisa dikirim dalam {0} detik.',same:'Anda baru saja mengirim pesan yang sama.',wait:'Bisa menulis lagi dalam {0} menit',max:200,ban:'Terlihat seperti spam, jadi obrolan dijeda. Coba lagi dalam {0} menit.',off:'Admin memblokir akses obrolan Anda.',err:'Tidak bisa terhubung. Coba lagi sebentar lagi.'}}[LANG];
const URL_=window.MC_CHAT||API,ls=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch(e){return null}};
// 이 기기만 아는 번호. 서버는 이걸로 "익명 1234"의 숫자를 정해요
let uid=ls('mc-chat');if(!uid){uid=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');ls('mc-chat',uid)}
let me=+ls('mc-chat-me')||0,timer=0,last='',msgs=[],busy=false,seen=false,stop=0,pend='',gen=0,ok_=0,down=false;const reported=new Set();
const box=document.getElementById('chat');
box.innerHTML=`<h2>${T.h} <small>${T.s}</small></h2><ol id="chl" tabindex="0" aria-label="${T.h}"></ol><p id="che" role="alert"></p><form id="chf"><div><input id="chi" maxlength="${T.max}" autocomplete="off" enterkeyhint="send" placeholder="${T.ph}" aria-label="${T.ph}"><span id="chn" aria-hidden="true"></span></div><button>${T.send}</button></form>`;
document.getElementById('adm').innerHTML='<div class="card"><h2>지금 대화 중</h2><p id="adn">불러오는 중이에요.</p><p id="ade" role="alert"></p><details id="chb" hidden><summary></summary><ul></ul></details></div><div class="rooms"></div>';
const $=id=>document.getElementById(id),list=$('chl'),inp=$('chi'),say=x=>{$('che').textContent=x||''},fill=(x,n)=>x.replace('{0}',n);
// 관리자로 확인된 기기(방문자 수를 볼 수 있는 기기)에만 지우기·막기를 보여요. 진짜 확인은 서버가 해요
const admin=()=>!$('vis').hidden;
const when=at=>{const d=new Date(at),o={hour:'numeric',minute:'2-digit'};return d.toLocaleString(L,d.toDateString()===new Date().toDateString()?o:{month:'numeric',day:'numeric',...o})};
const acts=m=>admin()?`<button data-del="${m.id}">지우기</button>${m.who===me?'':`<button data-ban="${m.id}">하루 막기</button><button data-ever="${m.id}">차단</button>`}`:m.who===me?'':reported.has(m.id)?`<span>${T.repd}</span>`:`<button data-rep="${m.id}">${T.rep}</button>`;
function draw_(){
  const end=list.scrollHeight-list.scrollTop-list.clientHeight<40;
  list.innerHTML=msgs.map(m=>`<li${m.who===me?' class="me"':''}><b>${m.who===me?T.me:fill(T.who,m.who)}</b> <span>${esc(m.txt)}</span> <small>${when(m.at)} ${acts(m)}</small></li>`).join('')+(pend?`<li class="me"><b>${T.me}</b> <span>${esc(pend)}</span> <i class="spin"></i></li>`:'')||`<li class="no">${T.none}</li>`;
  if(end)list.scrollTop=list.scrollHeight;
}
async function pull(){
  clearTimeout(timer);if(!seen||document.hidden)return;
  try{
    const g=gen,r=await fetch(URL_+'/chat?room='+LANG);if(!r.ok)throw 0;const l=(await r.json()).m;
    if(g===gen)msgs=l; // 받는 사이에 내가 보낸 게 있으면 옛 목록이라 버려요
    const k=JSON.stringify([msgs,me,admin()]);if(k!==last){last=k;draw_()}
    if(down){down=false;if($('che').textContent===T.err)say()}
  }catch(e){down=true;say(T.err)}
  clearTimeout(timer);if(seen)timer=setTimeout(pull,document.activeElement===inp||Date.now()-(msgs.at(-1)?.at||0)<12e4?5000:20000);
}
const post=async(path,body,head={})=>{const r=await fetch(URL_+path,{method:'POST',headers:{'content-type':'application/json',...head},body:JSON.stringify(body)});return{ok:r.ok,...await r.json()}};
const lock=min=>{clearInterval(stop);const end=Date.now()+min*6e4,f=()=>{const n=Math.ceil((end-Date.now())/6e4),on=n>0;inp.disabled=$('chf').lastElementChild.disabled=on;inp.placeholder=on?fill(T.wait,n):T.ph;if(!on){clearInterval(stop);say()}};inp.value='';count();f();stop=setInterval(f,5000);say(fill(T.ban,min))};
// 너무 빨리 보냈을 때: 남은 초를 세고, 그동안 보내기를 잠가요. 쓴 글은 그대로 둬요. 서버 기준이 2초(chat.js의 quick)라 조금 넉넉히
const slow=ms=>{const b=$('chf').lastElementChild,end=Date.now()+ms;b.disabled=true;clearInterval(stop);const f=()=>{const n=Math.max(1,Math.round((end-Date.now())/1000));if(Date.now()<end)say(fill(T.fast,n));else{clearInterval(stop);b.disabled=false;say()}};f();stop=setInterval(f,100)};
const count=()=>{$('chn').textContent=inp.value?`${inp.value.length}/${T.max}`:''};inp.oninput=count;
new IntersectionObserver(e=>{seen=e.at(-1).isIntersecting;pull()}).observe(box);
document.addEventListener('visibilitychange',pull);
// 보내면 바로 목록에 올리고 로딩을 돌려요. 다 보내지면 시간으로 바뀌고, 못 보내면 목록에서 빼고 입력칸에 돌려놔요
$('chf').onsubmit=async e=>{
  e.preventDefault();const txt=inp.value.trim(),wait=ok_+2200-Date.now();if(!txt||busy)return;
  if(wait>0)return slow(wait);
  busy=true;gen++;say();pend=txt;inp.value='';count();draw_();list.scrollTop=list.scrollHeight;
  let r;try{r=await post('/chat',{room:LANG,uid,txt})}catch(x){r={}}
  busy=false;gen++;pend='';
  if(r.ok){ok_=Date.now();me=r.who;ls('mc-chat-me',me);msgs=[...msgs,{id:r.id,who:r.who,txt:r.txt,at:r.at}]}
  else{if(!inp.value){inp.value=txt;count()}if(r.error==='ban')lock(r.min);else if(r.error==='fast')slow(2200);else say(T[r.error]||T.err)}
  last='';draw_();list.scrollTop=list.scrollHeight;pull();
};
// 관리자만: 막은 사람 목록과 풀기
const boss=async(path,body)=>post(path,body,{authorization:'Bearer '+await MCAuth.token()}),cb=$('chb');
async function bans(){
  try{const r=await boss('/chat/bans',{});if(!r.ok)return;
    cb.hidden=!r.b.length;cb.firstElementChild.textContent=`막은 사람 ${r.b.length}명`;
    cb.lastElementChild.innerHTML=r.b.map(b=>`<li><b>${fill(T.who,b.who)}</b> <span>${esc(b.txt)}</span> <small>${b.ever?'차단':when(b.until)+'까지'} <button data-who="${b.who}">풀기</button></small></li>`).join('')}catch(e){}
}
cb.onclick=async e=>{const w=e.target.closest('[data-who]')?.dataset.who;if(!w||!confirm('이 사람이 다시 채팅할 수 있게 풀까요?'))return;try{if(!(await boss('/chat/unban',{who:+w})).ok)return tell(T.err)}catch(x){return tell(T.err)}bans()};
// 관리자만 보이는 탭: 언어마다 지금 몇 명이 말하는지, 최근 말, 막은 사람. 열어 둔 동안 10초마다 새로 받아요
const adm=$('adm'),NAME={ko:'🇰🇷 한국어',en:'🇺🇸 영어',ja:'🇯🇵 일본어',zh:'🇨🇳 중국어',es:'🇪🇸 스페인어',id:'🇮🇩 인도네시아어'},tell=x=>{say(x);$('ade').textContent=x||''};let bt=0,bk='';
async function board(){
  clearTimeout(bt);if(!admin()||adm.hidden||document.hidden)return;
  try{const r=await boss('/chat/rooms',{});if(!r.ok)throw 0;
    const on=r.r.filter(x=>x.live);$('adn').textContent=on.length?on.map(x=>`${NAME[x.room]} ${x.live}명`).join(' · '):'최근 10분 동안 말한 사람이 없어요.';
    const k=JSON.stringify(r.r);
    if(k!==bk){bk=k;const w=adm.querySelector('.rooms'),old=Object.fromEntries([...w.querySelectorAll('ol')].map(o=>[o.dataset.r,o.scrollHeight-o.scrollTop-o.clientHeight<40?-1:o.scrollTop]));
      w.innerHTML=r.r.map(x=>`<div class="card"><h2>${NAME[x.room]}<em${x.live?' class="on"':''}>${x.live?`지금 ${x.live}명`:'조용해요'}</em></h2><p>하루 동안 ${x.day}명 · 글 ${x.n}개${x.at?' · 마지막 '+when(x.at):''}</p>${x.m.length?`<ol data-r="${x.room}" tabindex="0" aria-label="${NAME[x.room]}">`+x.m.map(m=>`<li><b>${m.who===me?T.me:fill(T.who,m.who)}</b> <span>${esc(m.txt)}</span> <small>${when(m.at)} ${acts(m)}</small></li>`).join('')+'</ol>':''}</div>`).join('');
      for(const o of w.querySelectorAll('ol')){const y=old[o.dataset.r]??-1;o.scrollTop=y<0?o.scrollHeight:y}}
    tell()}catch(e){tell(T.err)}
  clearTimeout(bt);bt=setTimeout(board,10000);
}
const role=()=>{$('t-adm').hidden=!admin();tab();if(admin()){last='';pull();bans();board()}};
new MutationObserver(role).observe($('vis'),{attributeFilter:['hidden']});if(admin())role();
addEventListener('hashchange',()=>{if(!adm.hidden){bans();board()}});document.addEventListener('visibilitychange',board);
adm.querySelector('.rooms').onclick=list.onclick=async e=>{
  const d=e.target.closest('button')?.dataset;if(!d)return;
  try{
    if(d.rep){if(!confirm(T.repq))return;const r=await post('/chat/report',{id:+d.rep});if(r.ok){reported.add(+d.rep);last=''}else say(T[r.error]||T.err)}
    else{const ban=d.ban?'day':d.ever?'ever':'';if(!confirm({day:'이 말을 지우고, 쓴 사람을 하루 동안 막을까요?',ever:'이 말을 지우고, 쓴 사람을 차단할까요? 풀어 줄 때까지 채팅을 못 써요.'}[ban]||'이 말을 지울까요?'))return;
      const r=await boss('/chat/del',{id:+(d.del||d.ban||d.ever),ban});if(!r.ok)return tell(T.err);if(ban)bans();board()}
    pull();
  }catch(x){tell(T.err)}
};}
