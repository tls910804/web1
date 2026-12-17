{
const $=i=>document.getElementById(i), nf=n=>n>=1e4?(Math.round(n/1e3)/10).toLocaleString('ko')+'만':(Math.round(n/100)*100).toLocaleString('ko');
const S={plan:'life',dens:100,rail:true}, still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let scene3d=null;
const IDS=['life','cult','park','work'];
$('plans').innerHTML=Object.keys(PLANS).map(k=>`<button id="p-${k}" data-p="${k}">${PLANS[k].n}</button>`).join('');
$('rates').innerHTML=Object.keys(USE).map(u=>`<li>${USE[u][0]}: 100㎡마다 하루 ${RATE[u][0]}명 방문, 일자리 ${RATE[u][1]}개</li>`).join('');
$('has').innerHTML=['마트·쇼핑','병원·의원','도서관·학원','공연·전시','공원·산책','일자리'].map(h=>`<tr><th>${h==='일자리'?'대규모 일자리':h}</th>${IDS.map(i=>PLANS[i].has.includes(h)?'<td class="y">있음</td>':'<td class="dim">–</td>').join('')}</tr>`).join('');
function panel(){
 const p=PLANS[S.plan],c=calc(S.plan,S.dens,S.rail);
 document.querySelectorAll('#plans button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===S.plan));
 $('pt').textContent=p.t;$('ps').textContent=p.s;$('dv').textContent=S.dens===100?'기본':`기본의 ${S.dens}%`;
 $('key').innerHTML=[...new Set(p.b.map(o=>o.u))].map(u=>`<span><i style="background:${USE[u][1]}"></i>${USE[u][0]}</span>`).join('');
 $('nums').hidden=S.plan==='now';$('nums').style.display=S.plan==='now'?'none':'';
 $('nums').innerHTML=[[nf(c.visit)+'명','하루 방문객'],[nf(c.car)+'대','하루에 오는 차'],[nf(c.jobs)+'개','일자리'],[S.rail?nf(c.rail)+'명':'0명','지하철로 오는 사람'],[Math.round(c.open)+'%','건물 없는 땅'],[Math.round(c.far)+'%','용적률 (땅 대비 바닥 면적)']].map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('');
 const all=IDS.map(i=>[i,calc(i,S.dens,S.rail)]);
 $('cmp').innerHTML=[['visit','하루 방문객','명'],['car','하루에 오는 차','대'],['jobs','일자리','개'],['open','건물 없는 땅','%']].map(([k,t,u])=>{const m=k==='open'?100:Math.max(...all.map(a=>a[1][k]));return`<div class="cmp"><strong>${t}</strong>${all.map(([i,v])=>`<span>${PLANS[i].n}</span><div><u class="${i===S.plan?'on':''}" style="width:${v[k]/m*100}%"></u></div><em>${k==='open'?Math.round(v[k]):nf(v[k])}${u}</em>`).join('')}</div>`}).join('');
}
function update(anim){panel();scene3d&&scene3d.plan(anim);window.claude?.hot?.snapshot?.(()=>({...S}))}
$('plans').onclick=e=>{const p=e.target.dataset.p;if(p){S.plan=p;update(true)}};
$('dens').oninput=e=>{S.dens=+e.target.value;update(false)};
$('rail').onchange=e=>{S.rail=e.target.checked;update(false)};

function start3d(){
 const T=THREE,M=window.MAP,el=$('view'),ren=new T.WebGLRenderer({antialias:true});
 ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.outputEncoding=T.sRGBEncoding;ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.shadowMap.autoUpdate=false;
 el.prepend(ren.domElement);$('fail').remove();
 const sc=new T.Scene(),cam=new T.PerspectiveCamera(38,1,5,9000),ctl=new T.OrbitControls(cam,ren.domElement);
 ctl.maxPolarAngle=1.5;ctl.minDistance=120;ctl.maxDistance=4200;ctl.enableDamping=true;ctl.dampingFactor=.09;
 const hemi=new T.HemisphereLight(0xffffff,0x8a7a66,.62),sun=new T.DirectionalLight(0xfff0dc,.75);
 sun.position.set(-900,1300,900);sun.target.position.set(0,0,0);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0006;sun.shadow.normalBias=1.5;
 Object.assign(sun.shadow.camera,{left:-1300,right:1300,top:1300,bottom:-1300,near:100,far:4200});sc.add(hemi,sun,sun.target);
 const mat={};const mk=(k,o={})=>mat[k]=new T.MeshLambertMaterial({side:T.DoubleSide,...o});
 ['land','road','res','park','bld','hwy','site','tree'].forEach(k=>mk(k));mat.sea=new T.MeshBasicMaterial();
 const PAL={light:{sea:'#3f9b9e',land:'#cfb9a0',road:'#f6f1ea',res:'#ddd0bf',park:'#a9bf86',bld:'#ffffff',hwy:'#c3c9cc',site:'#c97b4e',tree:'#6f9a55',sky:'#cfe7e8',h:.62,s:.75},dark:{sea:'#0c3a42',land:'#3b3a3a',road:'#6b6862',res:'#474543',park:'#34503f',bld:'#8fa0a6',hwy:'#6f7c82',site:'#8a4f31',tree:'#3f6b46',sky:'#0a2329',h:.5,s:.55}};
 const theme=()=>{const t=document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),p=PAL[t]||PAL.light;for(const k in mat)mat[k].color.set(k==='site'&&S.plan==='park'?p.park:p[k]).convertSRGBToLinear();hemi.intensity=p.h;sun.intensity=p.s;sc.background=new T.Color(p.sky).convertSRGBToLinear();sc.fog=new T.Fog(sc.background,3200,6500)};
 const pairs=a=>{const r=[];for(let i=0;i<a.length;i+=2)r.push([a[i],a[i+1]]);return r};
 const shape=p=>new T.Shape(p.map(q=>new T.Vector2(q[0],q[1])));
 const add=(g,m,y=0,par=sc)=>{const o=new T.Mesh(g,m);o.position.y=y;o.receiveShadow=true;par.add(o);return o};
 const flat=(p,m,y,hole)=>{const s=shape(p);if(hole)s.holes.push(new T.Path(hole.map(q=>new T.Vector2(q[0],q[1]))));return add(new T.ShapeGeometry(s).rotateX(-Math.PI/2),m,y)};
 const join=gs=>{let n=0;gs=gs.map(g=>{g=g.index?g.toNonIndexed():g;n+=g.attributes.position.count;return g});const P=new Float32Array(n*3),N=new Float32Array(n*3);let o=0;for(const g of gs){P.set(g.attributes.position.array,o);N.set(g.attributes.normal.array,o);o+=g.attributes.position.array.length;g.dispose()}const r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(P,3));r.setAttribute('normal',new T.BufferAttribute(N,3));return r};
 const ext=(p,h)=>new T.ExtrudeGeometry(shape(p),{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2);
 // 바다와 땅
 const sea=add(new T.PlaneGeometry(16000,16000).rotateX(-Math.PI/2),mat.sea,-6);sea.receiveShadow=false;
 const LL=(a,b)=>[(a-126.622)*88440,(b-37.4112)*111320];
 add(ext([LL(126.6,37.4163),LL(126.6098,37.4163),LL(126.6099,37.3987),LL(126.6081,37.3977),LL(126.6081,37.384),LL(126.636,37.384),LL(126.636,37.426),LL(126.6,37.426)],6),mat.land,-6);
 M.A.forEach(([k,a])=>{const p=pairs(a);flat(p,k==='w'?mat.sea:k==='g'?mat.park:mat.res,k==='w'?.9:k==='g'?.6:.3)});
 // 도로 띠
 const strip=(p,w,y)=>{const v=[];for(let i=1;i<p.length;i++){const[a,b]=[p[i-1],p[i]],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*w/2,ny=dx/l*w/2,ex=dx/l*w*.2,ey=dy/l*w*.2;const q=[[a[0]-ex+nx,a[1]-ey+ny],[a[0]-ex-nx,a[1]-ey-ny],[b[0]+ex-nx,b[1]+ey-ny],[b[0]+ex+nx,b[1]+ey+ny]];for(const j of[0,1,2,0,2,3])v.push(q[j][0],y,-q[j][1])}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));const n=new Float32Array(v.length);for(let i=1;i<n.length;i+=3)n[i]=1;g.setAttribute('normal',new T.BufferAttribute(n,3));return g};
 add(join(M.R.filter(r=>!r[1]).map(r=>strip(pairs(r[2]),r[0],1.4))),mat.road);
 const hw=M.R.filter(r=>r[1]);if(hw.length){const m=add(join(hw.flatMap(r=>[strip(pairs(r[2]),r[0]*.7,18),strip(pairs(r[2]),r[0]*.7,15)])),mat.hwy);m.castShadow=true}
 // 기존 건물
 const inSite=p=>(inside(p,M.B1)||inside(p,B2P)||(inside(p,M.R2)&&!inside(p,HOLE)));
 const bl=add(join(M.B.filter(b=>!inSite([b[1][0],b[1][1]])).map(b=>ext(pairs(b[1]),b[0]))),mat.bld);bl.castShadow=true;
 // 개발 부지. 남쪽으로 열린 말발굽
 const below=p=>{let y=-300;for(let i=-290;i<0;i+=1)if(inside([p,i],M.R2)){y=i;break}return y};
 const ring=(()=>{const L=M.R2,xs=[-72,72].map(x=>[x,below(x)]);const top=HOLE.slice(1,-1);
  // R2 외곽선을 남쪽 입구에서 끊어 U자 하나로 잇기
  let a=L.slice();if(a.reduce((s,q,i)=>{const b=a[(i+1)%a.length];return s+q[0]*b[1]-b[0]*q[1]},0)<0)a.reverse();
  const out=a.filter(q=>!(q[0]>-72&&q[0]<72&&q[1]<0));let k=out.findIndex((q,i)=>{const b=out[(i+out.length-1)%out.length];return b[0]<=-72&&q[0]>=72&&b[1]<0&&q[1]<0});if(k<0)k=0;
  const o=out.slice(k).concat(out.slice(0,k));return[xs[1],...o,xs[0],...top]})();
 [ring,M.B1,B2P].forEach(p=>add(ext(p,2),mat.site,.2));
 const hole=HOLE.slice(1,-1);flat([[-72,below(-72)],...hole,[72,below(72)]],mat.park,1);
 const pond=add(new T.CircleGeometry(38,40).rotateX(-Math.PI/2),mat.sea,1.8);pond.position.set(0,1.8,0);pond.scale.z=1.3;
 const edge=p=>{const g=new T.BufferGeometry().setFromPoints(p.concat([p[0]]).map(q=>new T.Vector3(q[0],3,-q[1])));const l=new T.Line(g,new T.LineBasicMaterial({color:0xffffff}));sc.add(l)};[ring,M.B1,B2P].forEach(edge);
 // 지하철
 const V=(a,b,y)=>{const q=LL(a,b);return new T.Vector3(q[0],y,-q[1])};
 const RT=[[126.6261,37.4068],[126.6254,37.4082],[126.6250,37.41],[126.6249,37.4118],[126.6243,37.4132],[126.6232,37.4143],[126.6215,37.4147],[126.6193,37.4144],[126.6172,37.4138],[126.6156,37.413],[126.6147,37.4124]];
 const OLD=[[126.6345,37.3934],[126.6305,37.3998],[126.6284,37.4031],[126.6261,37.4068]];
 const curve=a=>new T.CatmullRomCurve3(a.map(q=>V(q[0],q[1],-16)),false,'centripetal');
 const cN=curve(RT),cO=curve(OLD),xray=(c,o=1)=>new T.MeshBasicMaterial({color:new T.Color(c).convertSRGBToLinear(),depthTest:false,transparent:true,opacity:o});
 const tube=(c,r,m,ord,par)=>{const t=new T.Mesh(new T.TubeGeometry(c,160,r,8),m);t.renderOrder=ord;par.add(t)};
 const metro=new T.Group(),oldG=new T.Group();sc.add(metro,oldG);
 tube(cO,6,xray('#1d5c9e',.8),5,oldG);
 // 새 노선은 점선처럼 끊어서 '예상'임을 보이기
 const n=44;for(let i=0;i<n;i++){const a=i/n,b=(i+.62)/n,pts=[0,.5,1].map(t=>cN.getPointAt(a+(b-a)*t));const t=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),4,7,8),xray('#2f86e0'));t.renderOrder=6;metro.add(t)}
 const dot=(p,r,par)=>{const a=new T.Mesh(new T.SphereGeometry(r,20,14),xray('#ffffff')),b=new T.Mesh(new T.SphereGeometry(r*.62,20,14),xray('#1d5c9e'));a.renderOrder=8;b.renderOrder=9;a.position.copy(p);b.position.copy(p);par.add(a,b)};
 const s1=V(126.6238,37.4138,-16),s2=cN.getPointAt(1),s0=V(126.6261,37.4068,-16);dot(s0,15,oldG);dot(V(126.6305,37.3998,-16),15,oldG);dot(s1,15,metro);dot(s2,15,metro);
 const cars=[0,1,2,3].map(()=>{const m=new T.Mesh(new T.BoxGeometry(11,11,24),xray('#ffd23f'));m.renderOrder=10;metro.add(m);return m});
 // 개발안
 const plan=new T.Group();plan.position.y=2.2;sc.add(plan);
 const umat={};for(const u in USE)umat[u]=new T.MeshLambertMaterial({color:new T.Color(USE[u][1]).convertSRGBToLinear()});
 const lmat=new T.LineBasicMaterial({color:0x2b1a10,transparent:true,opacity:.28}),FH=4.2;let grow=1;
 const treeG=new T.ConeGeometry(5.5,14,6);treeG.translate(0,7,0);
 let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 function setPlan(anim){
  plan.children.slice().forEach(c=>{plan.remove(c);if(!c.isInstancedMesh)c.geometry.dispose()});
  theme();const P=PLANS[S.plan],outs=P.b.map(outline);
  P.b.forEach((o,i)=>{const p=outs[i],f=floorsOf(o,S.dens),base=o.b?(P.b.filter((q,j)=>j<i||j>i).filter((q,j)=>!q.b&&inside([o.x,o.y],outline(q))).reduce((m,q)=>Math.max(m,floorsOf(q,S.dens)),0)||o.b)*FH:0;
   const m=add(ext(p,f*FH),umat[o.u],base,plan);m.castShadow=true;const v=[];
   for(let k=1;k<=f;k++)for(let j=0;j<p.length;j++){const a=p[j],b=p[(j+1)%p.length];v.push(a[0],k*FH+.1,-a[1],b[0],k*FH+.1,-b[1])}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));const l=new T.LineSegments(g,lmat);l.position.y=base;plan.add(l)});
  if(P.tree){seed=7;const ok=[];let tries=0;while(ok.length<P.tree&&tries++<20000){const q=[-320+rnd()*570,-285+rnd()*665];if(!inSite(q))continue;if(P.b.some((o,i)=>inside(q,outs[i])||outs[i].some(v=>Math.hypot(v[0]-q[0],v[1]-q[1])<9)))continue;ok.push(q)}
   const im=new T.InstancedMesh(treeG,mat.tree,ok.length),mx=new T.Matrix4();ok.forEach((q,i)=>{const s=.7+rnd()*.7;mx.makeScale(s,s,s);mx.setPosition(q[0],0,-q[1]);im.setMatrixAt(i,mx)});im.castShadow=true;plan.add(im)}
  grow=anim&&!still?0:1;plan.scale.y=Math.max(.01,grow);metro.visible=S.rail;ren.shadowMap.needsUpdate=true}
 // 이름표
 const L=[['R2','site',V(126.6198,37.4104,0).setY(70)],['B1','site',new T.Vector3(-200,75,-285)],['B2','site',new T.Vector3(45,60,-318)],
  ['송도달빛축제공원역','st',s0],['새 역 1 (예상)','st n',s1],['새 역 2 (예상)','st n',s2],
  ['더샵 마리나베이','apt',V(126.6112,37.4107,130)],['e편한세상','apt',V(126.6172,37.4108,120)],['SK뷰','apt',V(126.6264,37.4131,150)],['호반써밋','apt',V(126.6258,37.4157,150)],['미송중','',V(126.6135,37.4159,30)],['워터프런트 호수','apt',V(126.6245,37.398,5)],['인천대교 고속도로','apt',V(126.6165,37.4071,30)]].map(([t,c,p])=>{const e=document.createElement('span');e.textContent=t;e.className=c;$('tags').append(e);return{e,p,n:c.includes('n')}});
 let w=0,h=0;const size=()=>{w=el.clientWidth;h=el.clientHeight;ren.setSize(w,h);cam.aspect=w/h;cam.fov=w<h*1.1?50:38;cam.updateProjectionMatrix()};
 const sizer=new ResizeObserver(size);sizer.observe(el);size();
 const CAM={site:['빈 땅',[-430,560,690],[-25,0,-60]],all:['전체',[-900,1500,1900],[-60,0,250]],metro:['지하철',[700,900,700],[-30,0,-120]],walk:['낮은 눈높이',[-330,55,330],[0,45,-60]]};
 let fly=null;const go=(k,now)=>{const[,a,b]=CAM[k],A=new T.Vector3(...a),Bv=new T.Vector3(...b);if(w<700&&k!=='walk')A.sub(Bv).multiplyScalar(1.25).add(Bv);if(now||still){cam.position.copy(A);ctl.target.copy(Bv)}else fly={t:0,a:cam.position.clone(),b:ctl.target.clone(),A,Bv}};
 $('cams').innerHTML=Object.keys(CAM).map(k=>`<button data-c="${k}">${CAM[k][0]}</button>`).join('');$('cams').onclick=e=>e.target.dataset.c&&go(e.target.dataset.c);
 ctl.addEventListener('start',()=>fly=null);
 theme();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme);const themer=new MutationObserver(theme);themer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 setPlan(false);go(CAM[location.hash.slice(1)]?location.hash.slice(1):'site',true);
 const v=new T.Vector3();let last=0;
 const frame=t=>{requestAnimationFrame(frame);const dt=Math.min(.05,(t-last)/1000);last=t;
  if(grow<1){grow=Math.min(1,grow+dt*1.6);plan.scale.y=Math.max(.01,1-(1-grow)**3);ren.shadowMap.needsUpdate=true}
  if(fly){fly.t=Math.min(1,fly.t+dt*.9);const k=fly.t*fly.t*(3-2*fly.t);cam.position.lerpVectors(fly.a,fly.A,k);ctl.target.lerpVectors(fly.b,fly.Bv,k);if(fly.t>=1)fly=null}
  if(S.rail){const u=still?.35:(1-Math.cos(t/9000*Math.PI))/2;cars.forEach((c,i)=>{const p=cN.getPointAt(Math.min(1,u*.94+i*.0155)),q=cN.getTangentAt(Math.min(1,u*.94+i*.0155));c.position.copy(p);c.lookAt(p.x+q.x,p.y,p.z+q.z)})}
  ctl.update();ren.render(sc,cam);
  const put=[];L.forEach(o=>{v.copy(o.p).project(cam);const x=(v.x+1)/2*w,y=(1-v.y)/2*h;o.bw=o.bw||o.e.offsetWidth;const bw=o.bw;let ok=v.z<1&&x>bw/2&&x<w-bw/2&&y>30&&y<h-70&&(!o.n||S.rail)&&bw;
   if(ok&&put.some(p=>Math.abs(p[0]-x)<(p[2]+bw)/2+4&&Math.abs(p[1]-y)<28))ok=false;if(ok)put.push([x,y,bw]);o.e.style.visibility=ok?'':'hidden';o.e.style.transform=`translate(${x-bw/2}px,${y-34}px)`})};
 requestAnimationFrame(frame);
 document.fonts?.ready.then(()=>L.forEach(o=>o.bw=0));
 return{plan:setPlan};
}
function boot(d){if(d&&PLANS[d.plan])Object.assign(S,d);$('dens').value=S.dens;$('rail').checked=S.rail;panel();
 try{scene3d=start3d()}catch(e){console.error(e);const f=$('fail');if(f)f.textContent='이 기기에서는 3D 지도를 열 수 없어요. 비교 숫자는 그대로 볼 수 있어요.'}}
const hot=window.claude?.hot;hot?.ready?hot.ready(boot):boot(hot?.data);
}
