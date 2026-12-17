{
const $=i=>document.getElementById(i), nf=n=>n>=1e4?(Math.round(n/1e3)/10).toLocaleString('ko')+'만':(Math.round(n/100)*100).toLocaleString('ko');
const S={plan:'life',dens:100,rail:true}, still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const IDS=['life','cult','park','work'], root=document.documentElement;
const night=()=>(root.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark';
let scene3d=null;
$('plans').innerHTML=[...IDS,'now'].map(k=>`<div class="pl" id="r-${k}"><button id="p-${k}" data-p="${k}"><i></i>${k==='now'?'지금 그대로':PLANS[k].n}</button><div><p>${PLANS[k].s}</p></div></div>`).join('');
$('rates').innerHTML=Object.keys(USE).map(u=>`<li>${USE[u][0]}: 100㎡마다 하루 ${RATE[u][0]}명 방문, 일자리 ${RATE[u][1]}개</li>`).join('');
const ROWS=[['visit','하루 방문객','명'],['car','하루에 오는 차','대'],['jobs','일자리','개'],['open','건물 없는 땅','%']];
$('nums').innerHTML=ROWS.map(([k,t])=>`<div><span>${t}</span><b id="n-${k}"></b><div><div class="bars" aria-hidden="true">${IDS.map(i=>`<u data-k="${k}" data-i="${i}"></u>`).join('')}</div></div></div>`).join('')+`<div class="who" aria-hidden="true"><div>${IDS.map((i,j)=>`<s data-i="${i}">${['생활','문화','공원','일'][j]}</s>`).join('')}</div></div>`;
function panel(){
 const c=calc(S.plan,S.dens,S.rail),all=Object.fromEntries(IDS.map(i=>[i,calc(i,S.dens,S.rail)])),n=night()?1:0;
 root.style.setProperty('--acc',LOOK[S.plan].c[n]);
 [...IDS,'now'].forEach(k=>{$('r-'+k).classList.toggle('on',k===S.plan);$('r-'+k).style.setProperty('--c',LOOK[k].c[n]);$('p-'+k).setAttribute('aria-pressed',k===S.plan)});
 ROWS.forEach(([k,,u])=>{$('n-'+k).textContent=k==='open'?Math.round(c[k])+'%':nf(c[k])+u;const m=k==='open'?100:Math.max(...IDS.map(i=>all[i][k]));document.querySelectorAll(`u[data-k=${k}]`).forEach(e=>{e.style.height=all[e.dataset.i][k]/m*100+'%';e.className=e.dataset.i===S.plan?'on':''})});
 document.querySelectorAll('.who s').forEach(e=>e.className=e.dataset.i===S.plan?'on':'');
 $('dv').textContent=S.dens===100?'기본':`기본의 ${S.dens}%`;$('dens').style.setProperty('--f',S.dens-50+'%');
}
function update(anim){panel();scene3d&&scene3d.plan(anim);window.claude?.hot?.snapshot?.(()=>({...S}))}
$('plans').onclick=e=>{const p=e.target.closest('button')?.dataset.p;if(p&&p!==S.plan){S.plan=p;update(true)}};
$('dens').oninput=e=>{S.dens=+e.target.value;update(false)};
$('rail').onchange=e=>{S.rail=e.target.checked;update(false)};

function start3d(){
 const T=THREE,M=window.MAP,el=$('view'),ren=new T.WebGLRenderer({antialias:true,alpha:true});
 ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.outputEncoding=T.sRGBEncoding;ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.shadowMap.autoUpdate=false;
 // 모형 판. 판 밖은 깨끗하게 잘라요
 const X0=-1300,X1=780,Y0=-900,Y1=720,on=q=>q[0]>X0&&q[0]<X1&&q[1]>Y0&&q[1]<Y1;
 ren.clippingPlanes=[new T.Plane(new T.Vector3(1,0,0),-X0),new T.Plane(new T.Vector3(-1,0,0),X1),new T.Plane(new T.Vector3(0,0,-1),-Y0),new T.Plane(new T.Vector3(0,0,1),Y1)];
 el.prepend(ren.domElement);$('fail').remove();
 const sc=new T.Scene(),cam=new T.PerspectiveCamera(26,1,20,12000),ctl=new T.OrbitControls(cam,ren.domElement);
 Object.assign(ctl,{maxPolarAngle:1.5,minDistance:260,maxDistance:5200,enableDamping:true,dampingFactor:.07,autoRotate:!still,autoRotateSpeed:.22});
 const hemi=new T.HemisphereLight(0xffffff,0xc9c4bb,.6),sun=new T.DirectionalLight(0xfff3e2,.62);
 sun.position.set(-1300,1250,500);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0005;sun.shadow.normalBias=1.2;sun.target.position.set(-260,0,90);
 Object.assign(sun.shadow.camera,{left:-1350,right:1350,top:1150,bottom:-1150,near:100,far:4200});sc.add(hemi,sun,sun.target);
 // 벽에 층과 창문을 그리고 아래쪽을 살짝 어둡게
 const uNight={value:0};
 const facade=(fh,amt)=>{const m=new T.MeshStandardMaterial({roughness:.95,metalness:0,side:T.DoubleSide});m.extensions={derivatives:true};
  m.onBeforeCompile=s=>{s.uniforms.uNight=uNight;
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vWn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;vWn=normalize(normal);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform float uNight;float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}')
   .replace('#include <color_fragment>',`#include <color_fragment>
    float wall=step(abs(vWn.y),.5);vec2 q=vec2(dot(vWp.xz,vec2(-vWn.z,vWn.x)),vWp.y)/vec2(4.2,${fh.toFixed(1)});vec2 f=fract(q),w=fwidth(q);
    vec2 a=smoothstep(vec2(.2)-w,vec2(.2)+w,f)*(1.-smoothstep(vec2(.8)-w,vec2(.8)+w,f));float far=smoothstep(.35,.9,max(w.x,w.y));float win=mix(a.x*a.y,.36,far);
    diffuseColor.rgb*=1.-wall*(win*${amt.toFixed(2)}+.2*(1.-smoothstep(0.,42.,vWp.y)));`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    totalEmissiveRadiance+=uNight*wall*win*mix(step(.66,hs(floor(q)+floor(vWn.xz*7.))),.2,far)*vec3(1.,.66,.3)*.85;`)};
  return m};
 const mat={bld:facade(3,.2),prop:facade(4.2,.26)};['land','road','res','park','hwy','site','tree','base','sea','ptree'].forEach(k=>mat[k]=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide}));
 const PAL={light:{bg:'#e4e8e8',land:'#eceeeb',road:'#fbfcfa',res:'#e3e6e3',park:'#d3dccb',bld:'#fbfbf8',hwy:'#d4d9d9',site:'#c9cfcc',tree:'#a9b99b',base:'#c7cdcc',sea:'#a9c4cb',h:.6,s:.5,n:0},
  dark:{bg:'#15191b',land:'#2a3032',road:'#3d4547',res:'#252b2d',park:'#27352d',bld:'#6d787a',hwy:'#4a5355',site:'#3a4244',tree:'#3d5a47',base:'#1d2224',sea:'#16303a',h:.42,s:.4,n:1}};
 const col=(m,c)=>m.color.set(c).convertSRGBToLinear();
 const theme=()=>{const n=night(),p=PAL[n?'dark':'light'];for(const k in mat)if(p[k])col(mat[k],p[k]);const a=LOOK[S.plan].c[n?1:0];col(mat.prop,a);
  if(S.plan!=='now'){const t=new T.Color(p.site).lerp(new T.Color(S.plan==='park'?p.tree:a),S.plan==='park'?.75:.09);mat.site.color.copy(t).convertSRGBToLinear()}
  mat.ptree.color.copy(mat.tree.color);if(S.plan==='park')col(mat.ptree,n?'#4f8f66':'#6f9d73');hemi.intensity=p.h;sun.intensity=p.s;uNight.value=p.n;const mc=n?'#7fabff':'#2360c8';metroM.forEach(m=>col(m,mc))};
 const metroM=[];
 const pairs=a=>{const r=[];for(let i=0;i<a.length;i+=2)r.push([a[i],a[i+1]]);return r};
 const shape=p=>new T.Shape(p.map(q=>new T.Vector2(q[0],q[1])));
 const add=(g,m,y=0,par=sc)=>{const o=new T.Mesh(g,m);o.position.y=y;o.receiveShadow=true;par.add(o);return o};
 const flat=(p,m,y)=>add(new T.ShapeGeometry(shape(p)).rotateX(-Math.PI/2),m,y);
 const join=gs=>{let n=0;gs=gs.map(g=>{g=g.index?g.toNonIndexed():g;n+=g.attributes.position.count;return g});const P=new Float32Array(n*3),N=new Float32Array(n*3);let o=0;for(const g of gs){P.set(g.attributes.position.array,o);N.set(g.attributes.normal.array,o);o+=g.attributes.position.array.length;g.dispose()}const r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(P,3));r.setAttribute('normal',new T.BufferAttribute(N,3));return r};
 const ext=(p,h)=>new T.ExtrudeGeometry(shape(p),{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2);
 const LL=(a,b)=>[(a-126.622)*88440,(b-37.4112)*111320];
 const bx=(x0,x1,y0,y1,top,h,m)=>{const b=add(new T.BoxGeometry(x1-x0,h,y1-y0),m,top-h/2);b.position.x=(x0+x1)/2;b.position.z=-(y0+y1)/2;return b};
 bx(X0,X1,Y0,Y1,-16,34,mat.base);bx(X0+1.5,X1-1.5,Y0+1.5,Y1-1.5,-7,9,mat.sea);
 add(ext([[X0,568],[-1079,568],[-1070,Y0],[X1,Y0],[X1,Y1],[X0,Y1]],16),mat.land,-16);
 M.A.forEach(([k,a])=>flat(pairs(a),k==='w'?mat.sea:k==='g'?mat.park:mat.res,k==='w'?.9:k==='g'?.6:.3));
 const strip=(p,w,y)=>{const v=[];for(let i=1;i<p.length;i++){const[a,b]=[p[i-1],p[i]],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*w/2,ny=dx/l*w/2,ex=dx/l*w*.2,ey=dy/l*w*.2,q=[[a[0]-ex+nx,a[1]-ey+ny],[a[0]-ex-nx,a[1]-ey-ny],[b[0]+ex-nx,b[1]+ey-ny],[b[0]+ex+nx,b[1]+ey+ny]];for(const j of[0,1,2,0,2,3])v.push(q[j][0],y,-q[j][1])}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));const n=new Float32Array(v.length);for(let i=1;i<n.length;i+=3)n[i]=1;g.setAttribute('normal',new T.BufferAttribute(n,3));return g};
 add(join(M.R.filter(r=>!r[1]).map(r=>strip(pairs(r[2]),r[0],1.4))),mat.road);
 const hw=M.R.filter(r=>r[1]);if(hw.length){const m=add(join(hw.flatMap(r=>[18,15].map(y=>strip(pairs(r[2]),r[0]*.7,y)))),mat.hwy);m.castShadow=true}
 const inSite=p=>inside(p,M.B1)||inside(p,B2P)||(inside(p,M.R2)&&!inside(p,HOLE));
 add(join(M.B.map(b=>[b[0],pairs(b[1])]).filter(b=>b[1].every(on)&&!inSite(b[1][0])).map(b=>ext(b[1],b[0]))),mat.bld).castShadow=true;
 // 빈 땅. 남쪽이 열린 말발굽
 const below=p=>{for(let i=-290;i<0;i++)if(inside([p,i],M.R2))return i;return -290};
 const bl=[-72,below(-72)],br=[72,below(72)],top=HOLE.slice(1,-1);
 const ring=(()=>{let a=M.R2.slice();if(a.reduce((s,q,i)=>{const b=a[(i+1)%a.length];return s+q[0]*b[1]-b[0]*q[1]},0)<0)a.reverse();
  const out=a.filter(q=>!(q[0]>-72&&q[0]<72&&q[1]<0));let k=out.findIndex((q,i)=>{const b=out[(i+out.length-1)%out.length];return b[0]<=-72&&q[0]>=72&&b[1]<0&&q[1]<0});if(k<0)k=0;return[br,...out.slice(k),...out.slice(0,k),bl,...top]})();
 [ring,M.B1,B2P].forEach(p=>add(ext(p,2),mat.site,.2));flat([bl,...top,br],mat.park,1);
 const pond=add(new T.CircleGeometry(38,48).rotateX(-Math.PI/2),mat.sea,1.8);pond.scale.z=1.3;
 // 나무
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const ball=new T.IcosahedronGeometry(5,1);ball.translate(0,5.5,0);
 const forest=(ok,m,par)=>{const im=new T.InstancedMesh(ball,m,ok.length),mx=new T.Matrix4();ok.forEach((q,i)=>{const s=.65+rnd()*.75;mx.makeScale(s,s*(1+rnd()*.35),s);mx.setPosition(q[0],0,-q[1]);im.setMatrixAt(i,mx)});im.castShadow=true;im.receiveShadow=true;par.add(im)};
 {const ok=[],solid=M.B.map(b=>pairs(b[1]));M.A.filter(a=>a[0]==='g').map(a=>pairs(a[1])).forEach(p=>{const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),n=Math.min(420,(x1-x0)*(y1-y0)/420);for(let i=0;i<n;i++){const q=[x0+rnd()*(x1-x0),y0+rnd()*(y1-y0)];if(on(q)&&inside(q,p)&&!solid.some(s=>inside(q,s)))ok.push(q)}});
  for(let i=0;i<60;i++){const q=[-66+rnd()*132,-250+rnd()*320];if(inside(q,HOLE)&&inside(q,M.R2)&&Math.hypot(q[0],q[1]/1.3)>48)ok.push(q)}forest(ok,mat.tree,sc)}
 // 지하철: 건물에 가리면 옅게, 보이면 진하게
 const V=(a,b,y)=>{const q=LL(a,b);return new T.Vector3(q[0],y,-q[1])};
 const curve=a=>new T.CatmullRomCurve3(a.map(q=>V(q[0],q[1],4)),false,'centripetal');
 const cN=curve([[126.6261,37.4068],[126.6254,37.4082],[126.6250,37.41],[126.6249,37.4118],[126.6243,37.4132],[126.6232,37.4143],[126.6215,37.4147],[126.6193,37.4144],[126.6172,37.4138],[126.6156,37.413],[126.6147,37.4124]]),cO=curve([[126.6345,37.3934],[126.6305,37.3998],[126.6284,37.4031],[126.6261,37.4068]]);
 const mm=(o,dt)=>{const m=new T.MeshBasicMaterial({transparent:o<1,opacity:o,depthTest:dt,depthWrite:dt});metroM.push(m);return m},solid=mm(1,true),ghost=mm(.28,false),white=new T.MeshBasicMaterial({color:0xffffff});
 const rib=(c,a,b,w)=>{const p=[];for(let i=0;i<=8;i++){const v=c.getPointAt(a+(b-a)*i/8);p.push([v.x,-v.z])}return strip(p,w,4)};
 const metro=new T.Group(),oldG=new T.Group();sc.add(metro,oldG);
 const line=(gs,par)=>{const g=join(gs);par.add(new T.Mesh(g,solid));const h=new T.Mesh(g,ghost);h.renderOrder=5;par.add(h)};
 line(Array.from({length:12},(_,i)=>rib(cO,i/12,(i+1)/12,9)),oldG);line(Array.from({length:52},(_,i)=>rib(cN,i/52,(i+.62)/52,9)),metro);
 const dot=(p,par)=>{[[17,solid,0],[10,white,.6]].forEach(([r,m,y])=>{const a=new T.Mesh(new T.CylinderGeometry(r,r,5,40),m);a.position.set(p.x,5+y,p.z);par.add(a)})};
 const s0=V(126.6261,37.4068,4),s1=cN.getPointAt(.52),s2=cN.getPointAt(1);dot(s0,oldG);dot(V(126.6305,37.3998,4),oldG);dot(s1,metro);dot(s2,metro);
 const train=[0,1,2,3].map(()=>{const m=new T.Mesh(new T.BoxGeometry(11,10,24),white);const b=new T.Mesh(new T.BoxGeometry(11.4,3,24.2),solid);m.add(b);metro.add(m);return m});
 // 개발안
 const plan=new T.Group();plan.position.y=2.2;sc.add(plan);const FH=4.2;let grow=9,blocks=[],marks=[];
 const tag=(t,c,p)=>{const e=document.createElement('span'),b=document.createElement('b');b.textContent=t;e.className=c;e.append(b);$('tags').append(e);return{e,p,c}};
 function setPlan(anim){
  plan.children.slice().forEach(c=>{plan.remove(c);if(!c.isInstancedMesh)c.geometry.dispose()});marks.forEach(m=>m.e.remove());theme();
  const P=PLANS[S.plan],outs=P.b.map(outline);blocks=[];
  P.b.forEach((o,i)=>{const p=outs[i],f=floorsOf(o,S.dens),base=o.b?(P.b.filter(q=>!q.b&&inside([o.x,o.y],outline(q))).reduce((m,q)=>Math.max(m,floorsOf(q,S.dens)),0)||o.b)*FH:0;const m=add(ext(p,f*FH),mat.prop,base,plan);m.castShadow=true;m.userData={top:base+f*FH,d:(o.b?.25:0)+(i%9)*.06};blocks.push(m)});
  marks=LOOK[S.plan].l.filter(([,i])=>P.b[i]).map(([t,i])=>{const o=P.b[i],q=o.k==='u'?[-88,98]:[o.x,o.y];return tag(t,'bk',new T.Vector3(q[0],blocks[i].userData.top+4,-q[1]))});
  if(!P.b.length)marks=[['R2',[0,165]],['B1',[-195,285]],['B2',[40,318]]].map(([t,q])=>tag(t,'site',new T.Vector3(q[0],6,-q[1])));
  if(P.tree){seed=7;const ok=[];let n=0;while(ok.length<P.tree*1.5&&n++<30000){const q=[-320+rnd()*570,-285+rnd()*665];if(inSite(q)&&!P.b.some((o,i)=>inside(q,outs[i])||outs[i].some(v=>Math.hypot(v[0]-q[0],v[1]-q[1])<9)))ok.push(q)}forest(ok,mat.ptree,plan)}
  grow=anim&&!still?0:9;pose();metro.visible=S.rail}
 const pose=()=>{blocks.forEach(b=>{const k=Math.min(1,Math.max(0,(grow-b.userData.d)/.9));b.scale.y=Math.max(.001,1-Math.pow(1-k,4))});ren.shadowMap.needsUpdate=true};
 const places=[['송도달빛축제공원역','st',s0],['새 역 1 (예상)','st n',s1],['새 역 2 (예상)','st n',s2],['더샵 마리나베이','pn',V(126.6112,37.4107,108)],['e편한세상','pn',V(126.6172,37.4108,100)],['SK뷰','pn',V(126.6264,37.4131,130)],['호반써밋','pn',V(126.6258,37.4157,140)],['미송중','pn',V(126.6135,37.4159,20)],['인천대교 고속도로','pn',V(126.6165,37.4071,20)]].map(a=>tag(...a));
 let w=0,h=0;const size=()=>{w=el.clientWidth;h=el.clientHeight;ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()};
 const sizer=new ResizeObserver(size);sizer.observe(el);size();
 const CAM={site:['빈 땅',[420,900,1330],[-40,0,-70]],all:['전체',[750,2350,3250],[-250,0,-60]],metro:['지하철',[1250,1150,900],[-110,0,60]],walk:['낮게',[-420,110,900],[-20,30,-60]]};
 let fly=null,cur='site';const go=(k,now)=>{cur=k;const A=new T.Vector3(...CAM[k][1]),B=new T.Vector3(...CAM[k][2]),r=w/h;if(r<1.35)A.sub(B).multiplyScalar(Math.min(1.7,1.35/r)).add(B);if(now||still){cam.position.copy(A);ctl.target.copy(B)}else fly={t:0,a:cam.position.clone(),b:ctl.target.clone(),A,B};pressed()};
 $('cams').innerHTML=Object.keys(CAM).map(k=>`<button data-c="${k}">${CAM[k][0]}</button>`).join('');const pressed=()=>$('cams').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===cur));
 $('cams').onclick=e=>{if(e.target.dataset.c){ctl.autoRotate=false;go(e.target.dataset.c)}};
 ctl.addEventListener('start',()=>{fly=null;ctl.autoRotate=false;cur='';pressed()});
 const retheme=()=>{theme();panel()};matchMedia('(prefers-color-scheme: dark)').addEventListener('change',retheme);const themer=new MutationObserver(retheme);themer.observe(root,{attributes:true,attributeFilter:['data-theme']});
 setPlan(true);const hv=location.hash.slice(1);go(Object.keys(CAM).includes(hv)?hv:'site',true);
 let seen=true;const eye=new IntersectionObserver(e=>seen=e[0].isIntersecting);eye.observe(el);
 const v=new T.Vector3();let last=0;
 const frame=t=>{requestAnimationFrame(frame);const dt=Math.min(.1,(t-last)/1000);last=t;if(!seen)return;
  if(grow<2.2){grow+=dt;pose()}
  if(fly){fly.t=Math.min(1,fly.t+dt*.8);const k=1-Math.pow(1-fly.t,4);cam.position.lerpVectors(fly.a,fly.A,k);ctl.target.lerpVectors(fly.b,fly.B,k);if(fly.t>=1)fly=null}
  if(S.rail){const u=still?.2:(1-Math.cos(t/11000*Math.PI))/2;train.forEach((c,i)=>{const s=Math.min(1,u*.95+i*.0155),p=cN.getPointAt(s),q=cN.getTangentAt(s);c.position.set(p.x,11,p.z);c.lookAt(p.x+q.x,11,p.z+q.z)})}
  ctl.update();ren.render(sc,cam);
  const put=[];[...marks,...places].forEach(o=>{v.copy(o.p).project(cam);const x=(v.x+1)/2*w,y=(1-v.y)/2*h,bw=o.w=o.w||o.e.offsetWidth,bh=o.c==='site'?42:38;let ok=v.z<1&&bw>0&&x>bw/2+4&&x<w-bw/2-4&&y>bh+26&&y<h-70&&(!o.c.includes(' n')||S.rail)&&(o.c!=='bk'||grow>1);
   if(ok&&put.some(p=>Math.abs(p[0]-x)<(p[2]+bw)/2+6&&Math.abs(p[1]-y)<30))ok=false;if(ok)put.push([x,y,bw]);o.e.style.opacity=ok?1:0;o.e.style.transform=`translate(${(x-bw/2).toFixed(1)}px,${(y-bh).toFixed(1)}px)`})};
 requestAnimationFrame(frame);document.fonts?.ready.then(()=>[...marks,...places].forEach(o=>o.w=0));
 return{plan:setPlan};
}
function boot(d){if(d&&PLANS[d.plan])Object.assign(S,d);$('dens').value=S.dens;$('rail').checked=S.rail;panel();
 try{scene3d=start3d()}catch(e){console.error(e);$('view').querySelector('canvas')?.remove();const f=$('fail')||document.createElement('div');f.id='fail';f.textContent='이 기기에서는 3D 모형을 열 수 없어요. 비교 숫자는 그대로 볼 수 있어요.';$('view').append(f)}}
const hot=window.claude?.hot;hot?.ready?hot.ready(boot):boot(hot?.data);
}
