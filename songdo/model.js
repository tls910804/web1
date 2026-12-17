// 개발안과 계산식. 길이 단위 m, 원점은 R2 한가운데, x=동쪽 y=북쪽
const SITE={R2:158906,B1:32270,B2:19194};
const B2P=[[-63,372],[116,375],[149,266],[-41,262]];
const HOLE=(()=>{const a=[[-72,-300],[-72,10]];for(let i=1;i<24;i++){const t=Math.PI*(1-i/24);a.push([72*Math.cos(t),10+72*Math.sin(t)])}a.push([72,10],[72,-300]);return a})();
const USE={shop:['쇼핑·식당','#f2913d'],med:['병원·의원','#e8556d'],edu:['도서관·학원·주민시설','#f4c542'],cult:['공연·전시','#9a6bd0'],office:['사무실·연구소','#4f8fd6'],hotel:['호텔','#c98a5e']};
// 100㎡당 하루 방문, 일자리 (가정값)
const RATE={shop:[20,1.5],med:[10,2.5],edu:[12,1.2],cult:[8,.7],office:[6,4],hotel:[4,.8]};
const PARK=.03, CAR={off:.6,on:.45}, RAIL=.25, PERCAR=1.5;
const box=(u,f,x,y,w,d,r=0,b=0)=>({k:'box',u,f,x,y,w,d,r,b}), oval=(u,f,x,y,w,d,b=0)=>({k:'oval',u,f,x,y,w,d,r:0,b}), horse=(u,f,a,b,leg)=>({k:'u',u,f,r0:a,r1:b,leg,x:0,y:0,r:0,b:0});
const PLANS={
 now:{n:'지금',t:'아직 빈 땅이에요',s:'세 땅을 합치면 약 21만㎡예요. 축구장 29개쯤 되는 크기예요.',has:[],b:[],tree:0},
 life:{n:'생활 중심',t:'말발굽 쇼핑 거리 + 병원·학원',s:'말발굽을 따라 걷는 낮은 쇼핑 거리를 만들고, B1에는 병원과 학원, B2에는 마트와 주민시설을 둬요.',has:['마트·쇼핑','병원·의원','도서관·학원','공원·산책'],tree:170,
  b:[horse('shop',3,92,158,-150),box('med',9,-205,290,75,42,25),box('edu',6,-130,315,42,50,15),box('shop',3,0,318,70,70),box('edu',5,88,318,56,62),box('cult',4,146,159,60,42,-63),box('edu',3,-160,-205,40,24,-54)]},
 cult:{n:'공연·문화',t:'실내 공연장과 호텔이 있는 동네',s:'큰 공연장과 작은 공연장, 호텔, 식당가를 모아요. 공연이 있는 날 사람이 한꺼번에 몰리는 게 숙제예요.',has:['마트·쇼핑','공연·전시','공원·산책'],tree:150,
  b:[oval('cult',7,-158,-20,125,165),oval('cult',5,145,140,84,84),box('shop',2,-100,150,90,40,40),box('shop',3,125,20,42,110),box('shop',3,180,-20,40,120),box('cult',4,150,-150,90,60),box('hotel',21,-200,285,60,24,25,3),box('hotel',3,-190,290,95,50,25),box('shop',3,0,318,70,70),box('edu',4,88,318,56,62)]},
 park:{n:'공원·건강',t:'큰 공원 속 병원과 도서관',s:'R2는 대부분 숲과 잔디로 남기고, B1에 큰 병원, B2에 도서관을 지어요. 사업비를 누가 낼지가 숙제예요.',has:['병원·의원','도서관·학원','공원·산책'],tree:620,
  b:[box('med',9,-190,283,80,30,25,4),box('med',4,-178,275,110,62,25),box('edu',5,0,318,72,60),box('edu',3,88,318,50,60),oval('edu',2,-150,60,60,60),box('cult',2,0,175,80,34),oval('shop',1,160,20,40,40),box('shop',1,150,-150,60,18)]},
 work:{n:'일자리',t:'기업과 연구소가 모인 단지',s:'사무실 건물과 연구소를 세우고 1층마다 식당과 가게를 넣어요. 평일 낮에는 북적이고 주말엔 조용해요.',has:['마트·쇼핑','일자리'],tree:130,
  b:[[-165,-120,18],[-170,-30,26],[-165,65,32],[-95,165,24],[10,180,34],[110,180,28],[165,90,22],[165,-10,30],[165,-110,18]].flatMap(([x,y,f])=>[box('shop',2,x,y,74,66),box('office',f,x,y,40,40,0,2)]).concat([box('office',12,-205,290,90,36,25),box('office',8,-130,315,38,50,15),box('office',10,0,318,64,60),box('edu',4,88,318,56,62)])}
};
function outline(o){
 let p=[];
 if(o.k==='u'){const S=28;p=[[-o.r1,o.leg],[-o.r1,10]];for(let i=1;i<S;i++){const t=Math.PI*(1-i/S);p.push([o.r1*Math.cos(t),10+o.r1*Math.sin(t)])}p.push([o.r1,10],[o.r1,o.leg],[o.r0,o.leg],[o.r0,10]);for(let i=1;i<S;i++){const t=Math.PI*i/S;p.push([o.r0*Math.cos(t),10+o.r0*Math.sin(t)])}p.push([-o.r0,10],[-o.r0,o.leg]);return p}
 if(o.k==='oval')for(let i=0;i<40;i++){const t=i/40*Math.PI*2;p.push([o.w/2*Math.cos(t),o.d/2*Math.sin(t)])}
 else p=[[-o.w/2,-o.d/2],[o.w/2,-o.d/2],[o.w/2,o.d/2],[-o.w/2,o.d/2]];
 const c=Math.cos(o.r*Math.PI/180),s=Math.sin(o.r*Math.PI/180);return p.map(([x,y])=>[o.x+x*c-y*s,o.y+x*s+y*c])
}
const area=p=>Math.abs(p.reduce((s,q,i)=>{const a=p[(i+p.length-1)%p.length];return s+a[0]*q[1]-q[0]*a[1]},0))/2;
const inside=(q,p)=>{let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>q[1])!==(p[j][1]>q[1])&&q[0]<(p[j][0]-p[i][0])*(q[1]-p[i][1])/(p[j][1]-p[i][1])+p[i][0])r=!r;return r};
const floorsOf=(o,k)=>Math.max(1,Math.round(o.f*k/100));
function calc(id,k,rail){
 const tot=SITE.R2+SITE.B1+SITE.B2;let gfa=0,foot=0,visit=0,jobs=0;
 for(const o of PLANS[id].b){const a=area(outline(o)),g=a*floorsOf(o,k);gfa+=g;if(!o.b)foot+=a;visit+=g/100*RATE[o.u][0];jobs+=g/100*RATE[o.u][1]}
 if(id==='now')return{gfa:0,far:0,open:100,visit:0,jobs:0,car:0,rail:0};
 visit+=(tot-foot)*PARK;
 return{gfa,far:gfa/tot*100,open:(1-foot/tot)*100,visit,jobs,car:visit*(rail?CAR.on:CAR.off)/PERCAR,rail:rail?visit*RAIL:0}
}
// 안마다 색 하나. 쓰임은 건물 위 이름표로 알려요. [이름, b 배열 순번]
const LOOK={
 now:{c:['#8d9794','#a9b3b0'],l:[]},
 life:{c:['#d9502e','#ff8a63'],l:[['쇼핑 거리',0],['병원·의원',1],['학원',2],['마트',3],['주민시설',4],['작은 공연장',5],['도서관',6]]},
 cult:{c:['#8a3f8f','#d591da'],l:[['큰 공연장',0],['작은 공연장',1],['식당가',2],['쇼핑',3],['전시장',5],['호텔',6],['마트',8],['주민시설',9]]},
 park:{c:['#2f7d4f','#7fcf9b'],l:[['병원',0],['도서관',2],['학원',3],['어린이관',4],['온실 전시장',5],['카페',6]]},
 work:{c:['#1f7a86','#6cc7d3'],l:[['사무실 단지',8],['사무실 단지',2],['연구소',18],['업무동',20],['주민시설',21]]}
};
