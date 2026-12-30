/* Studio bonsite, page de démonstration « Le bon » : défilement, chorégraphie, formulaire.
   Tout ce qui bouge avec le défilement vient d'UNE timeline GSAP en pause, dont le temps est la position
   de défilement en pixels : elle se joue donc à l'identique dans les deux sens. */
(function(){
'use strict';
const MAQUETTE=true;                              // aucun envoi réel : la soumission est simulée
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const html=document.documentElement,serre=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,PI=Math.PI;
let anime=html.classList.contains('anime'),pause=false,scn=null,bon=null,suivi=null,tl=null,S=null;
const COUL={canari:'#F6D93F',rose:'#F5B3C4',papier:'#E4E8F2'};

/* ================= 1. Mise en page : actes superposés, épinglés ================= */
const actes=$$('.acte').map(el=>({el,id:el.id,pane:$('.pane',el),sol:COUL[el.dataset.sol]}));
const A=Object.fromEntries(actes.map(a=>[a.id,a]));
const DIRS=[0,PI-.13,PI/2+.09,.11,PI/2-.08,PI-.1,.08,-.1];   // sens de déroulement du papier, par transition
let vh=800,vw=1200,portrait=false,fini=0;
const etapesDe=()=>({accueil:portrait?.45:.6,services:portrait?2:2.3,realisations:2.5,methode:3.3,offres:portrait?1.8:.7,faq:.12,contact:.12,pied:0});
function mesure(){
  vw=html.clientWidth;portrait=vw<=900;
  const jauge=document.createElement('div');jauge.style.cssText='position:fixed;top:0;height:100lvh;width:1px;visibility:hidden';document.body.append(jauge);vh=jauge.offsetHeight||innerHeight;jauge.remove();
  html.style.setProperty('--vh',vh+'px');const E=etapesDe();let t=0;
  actes.forEach((a,i)=>{a.dur=E[a.id]*vh;a.T=t;const dern=i===actes.length-1;
    const h=Math.max(vh,a.pane.offsetHeight);a.h=h;
    const entree=i?vh:0,long=h>vh+1;
    /* acte court : la page reste en place pendant l'entrée ; acte long : son contenu monte avec le papier (marge haute d'un écran en CSS) */
    a.pane.style.top=Math.min(0,vh-h)+'px';a.repos=a.T+entree;const tient=long?a.dur:entree+a.dur;
    a.el.style.height=(h+tient+(dern?0:vh))+'px';a.sortie=a.T+(h-vh)+tient;t=a.sortie});
  fini=A.pied.repos;
}

/* Découpe d'un acte par le rouleau : le texte imprimé sur la table est recouvert ou découvert */
function demiPlan(poly,ax,ay,bx,by){ // garde le côté gauche de la droite a->b
  const cote=(x,y)=>(bx-ax)*(y-ay)-(by-ay)*(x-ax),out=[];
  for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],c=cote(...p),d=cote(...q);if(c>=0)out.push(p);if(c>=0!==d>=0){const t=c/(c-d);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}
  return out;
}
function droite(dec){ // projection à l'écran de la génératrice du rouleau, décalée de dec
  const c=Math.cos(S.rd),s=Math.sin(S.rd),f=S.front+dec,x=S.cx+c*f,y=(S.vcy??S.cy)+s*f,z=scn.RR,a=scn.versEcran(x-s*-1.2,y+c*-1.2,z,{}),b=scn.versEcran(x-s*1.2,y+c*1.2,z,{});return[a.x,a.y,b.x,b.y]}
const TOUT=()=>[[0,0],[vw,0],[vw,vh],[0,vh]];
function decoupe(a,poly,trou=[]){
  let v;if(poly===1)v='none';else if(poly===0)v='inset(0 0 100% 0)';
  else if(poly.length<3)v='inset(0 0 100% 0)';
  else{const top=a.pane.getBoundingClientRect().top;let q=poly;if(trou.length>2){ // le carnet passe devant : on retire sa silhouette, limitée à la partie visible
      let h=trou;const aire=l=>l.reduce((s,p,i)=>{const n=l[(i+1)%l.length];return s+p[0]*n[1]-n[0]*p[1]},0),sens=aire(poly)>0;for(let i=0;i<poly.length&&h.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];h=sens?demiPlan(h,a[0],a[1],b[0],b[1]):demiPlan(h,b[0],b[1],a[0],a[1])}
      if(h.length>2)q=[...poly,poly[0],...h,h[0],poly[0]]}
    v='polygon(evenodd,'+q.map(p=>p[0].toFixed(1)+'px '+(p[1]-top).toFixed(1)+'px').join(',')+')'}
  if(a.clip!==v){a.clip=v;a.pane.style.clipPath=v}
}

/* ================= 2. État de la scène et chorégraphie ================= */
const feuille=o=>({x:0,y:0,z:0,rx:0,ry:0,rz:0,d:9,r:.14,a:-.88,m:2.75,v:0,p:0,...o});
function etatInitial(){
  const m=portrait,ratio=vw/vh;
  /* téléphone : le carnet se pose sous les boutons, quelle que soit la hauteur du texte */
  const act=$('#accueil .actions'),bas=m?(act.offsetTop+act.offsetHeight+($('.ac-texte').offsetParent===act.offsetParent?0:$('.ac-texte').offsetTop))/vh:0,ky0=m?-1.05-Math.max(0,bas-.64)*2.7:-.44;
  return{ch:m?2.62:2.35,cx:0,cy:0,cz:0,ct:m?.3:.42,ca:0,
    mot:1,motX:0,motY:m?.79:.525,motH:m?Math.min(1,.475/ratio):Math.min(1,1.64/ratio),lettres:[{z:0,rx:0,ry:0,rz:0},{z:0,rx:0,ry:0,rz:0},{z:m?.035:.135,rx:0,ry:m?.05:.2,rz:m?0:-.012}],
    kv:1,kx:m?.1:.275,ky:ky0,kz:.035,krx:0,kry:0,krz:m?-.1:-.15,ks:m?.77:.92,couv:1,
    B:feuille({d:.98,r:.15,v:.012}),O:feuille({d:1.1,r:.12}),J:feuille({d:1.2,r:.1}),P:[0,1,2].map(()=>feuille({d:.9,r:.09,a:-PI+.42})),L:[0,0,0,0,0,0],
    sv:1,sx:m?.6:.86,sy:m?-1.46:-1.0,sz:m?.2:.1,srx:0,sry:0,srz:m?.1:-1.12,sro:.4,
    tv:1,tx:m?3:-.02,ty:m?-.2:.5,tz:.01,trx:.12,trz:m?.5:.3,ts:m?.55:.8,
    V:[{x:m?-.27:1.09,y:m?ky0+.06:-.47,z:.012,rx:0,ry:0,rz:PI/2+(m?.13:-.09),e:m?.68:.86,d:1.02,r:.2,a:-2.2,m:2.2,v:.012,p:0},{x:m?-.3:1.2,y:m?ky0-.5:-.86,z:.004,rx:0,ry:0,rz:PI/2+(m?-.16:.1),e:m?.68:.86,d:9,r:.2,a:-.88,m:2.4,v:.006,p:0}],
    rp:0,rd:0,front:-9,sol:COUL.canari,solB:COUL.rose,jeu:'bon',temps:0,sousPhoto:true};
}
/* Position du tiers droit, etc. : f = fraction de la demi-largeur visible pour une hauteur de cadre ch */
const X=(f,ch)=>f*ch*vw/vh/2;
function construire(){
  S=etatInitial();tl&&tl.kill();tl=gsap.timeline({paused:true,defaults:{ease:'none'}});const m=portrait;
  const va=(cible,t0,t1,vals,e='sine.inOut')=>tl.to(cible,{...vals,duration:Math.max(1,(t1-t0)*vh),ease:e},base+t0*vh);
  let base;
  const ky0=S.ky;
  /* --- accueil : au premier geste, la feuille se soulève --- */
  base=0;const f0=A.accueil.dur/vh;
  va(S.B,0,f0,{d:.62,r:.19},'sine.out');va(S.O,.05,f0,{d:1.0});
  /* --- vers les services : le carnet quitte la table, culbute, le papier rose passe dessous --- */
  base=A.services.T;const sch=m?1.72:1.72,skx=m?X(1,sch)-.36:X(1,sch)-.26,dec=m?.17:.425;
  va(S,0,.45,{kz:m?.75:1,krx:-PI,kx:m?.1:.5,ky:m?-.42:-.36,krz:.1,ct:.3},'sine.in');va(S,.45,1,{kz:.02,krx:-2*PI,kx:skx,ky:m?-.42:-.075,krz:-.035,ch:sch,ct:m?.12:.3,ks:1},'sine.out');
  va(S,0,.6,{tx:3.6,ty:.4,tz:.9},'sine.in');va(S.V[0],.02,.5,{x:3.6,y:.35,z:1.3,ry:-.7,rz:PI/2-.7,d:.5,r:.5},'sine.in');va(S.V[1],.0,.42,{x:3.4,y:-.9,z:.8,rz:PI/2+.5,d:.6,r:.5},'sine.in');va(S,0,.5,{sz:1.1,sy:-.2,sx:m?.2:1,srz:-.5,srx:.6},'sine.in');
  va(S,.5,.8,{sx:skx,sz:m?1:1.15},'sine.out');va(S,.8,1,{sz:.3},'sine.inOut');
  va(S.B,.35,.7,{d:1.12,r:.13,v:.008});
  va(S.B,.6,1,{p:.07,v:.012});
  va(S.O,.62,1.02,{x:-dec,y:m?-.015:-.045,z:-.045,rz:.03,a:-PI+.88,d:1.13,r:.12,v:.018,p:.035},'back.out(1.15)');va(S.J,.68,1.08,{x:-dec*2,y:m?-.03:-.09,z:-.09,rz:.07,a:-PI+.88,d:1.05,r:.13,v:.018,p:.01},'back.out(1.15)');
  if(m)va(S,.45,1,{cy:-.74},'sine.out');else va(S,1,1+A.services.dur/vh,{cy:-.06,ca:.02});
  /* --- vers les réalisations : la liasse rentre, le carnet pivote d'un quart de tour, comme un chéquier --- */
  base=A.realisations.T;const rch=m?serre(1.41/(vw/vh),1.9,3.05):1.5,rkx=m?0:X(1,rch)-.79;
  va(S.B,0,.3,{p:0,v:0});va(S.O,0,.3,{x:0,y:0,z:0,rz:0,v:0,p:0,a:-.88});va(S.J,0,.3,{x:0,y:0,z:0,rz:0,v:0,p:0,a:-.88});
  va(S,.05,.5,{kz:.95,kry:PI,krz:.7,ct:.2,kx:m?0:X(.5,2.5),ch:m?3.1:2.5},'sine.in');va(S,.5,1,{kz:.02,kry:2*PI,krz:PI/2,kx:rkx,ky:m?-.62:-.045,ch:rch,ct:m?.05:.1,cy:m?-.62-.15*rch:0,ca:0},'sine.out');
  va(S,0,.45,{sx:X(1,1.7)+1.2,sz:1.2},'sine.in');
  const pas=A.realisations.dur/vh/3;
  /* trois feuillets, détachés l'un après l'autre : le coin se lève, les dents cèdent, la feuille s'envole */
  for(let i=0;i<3;i++){const p=S.P[i],t=1+pas*i;
    if(i<2||1){const d0=i<2?t+pas*.52:1+pas*3-.02,l=i<2?pas*.48:.75;
      va(p,d0,d0+l*.36,{d:.46,r:.17},'sine.in');va(p,d0+l*.36,d0+l*.68,{d:-.48,r:.24},'steps(26)');
      va(p,d0+l*.62,d0+l*1.05,{z:1.9,x:1.5,y:-1.5,rz:.12,d:-.9,r:.9,m:1.6},'sine.in')}}
  /* --- vers la méthode : sous la dernière capture, la feuille de suivi --- */
  base=A.methode.T;const mch=m?1.75:1.28,mkx=m?0:-X(1,mch)+.53,mcy=m?.0:.47;
  va(S,.35,.7,{kz:.85,krz:.75,ch:m?3:2.3,kx:m?0:-.3},'sine.in');va(S,.7,1.02,{kz:.02,krz:.035,kx:mkx,ky:0,ch:mch,ct:m?.42:.62,cy:mcy},'sine.out');
  va(S.B,.9,1.02,{d:1.2,r:.1});
  const mp=A.methode.dur/vh/4;for(let i=1;i<4;i++)va(S,1+mp*i-.22,1+mp*i+.12,{cy:mcy-.273*i});
  va(S,1,1+A.methode.dur/vh,{ca:m?0:-.05});
  /* --- vers les offres : la liasse s'ouvre en éventail --- */
  base=A.offres.T;const och=m?2.35:2.14,oy=m?-.26:-.215;
  va(S,0,.5,{kz:1,kry:3*PI,krz:.2,kx:0,ct:.25,cy:0,ch:2.6},'sine.in');va(S,.5,1,{kz:.02,kry:4*PI,krz:0,kx:0,ky:oy-.02,ch:och,ct:0,ca:0},'sine.out');
  if(!m){va(S.B,.6,1.05,{x:-1.0,y:-.03,z:-.06,rz:.065,d:1.22,r:.1},'back.out(1.1)');va(S.J,.66,1.1,{x:1.0,y:-.03,z:-.05,rz:-.065,d:1.22,r:.1},'back.out(1.1)');va(S.O,.6,1,{d:1.24,r:.09,z:.03})}
  else{const q=.6;S.oq=q;va(S.B,.5,.9,{d:1.26,r:.08});va(S.O,.5,.9,{d:1.26,r:.08});va(S.J,.5,.9,{d:1.26,r:.08});
    /* téléphone : une formule par écran, on tourne les feuillets */
    va(S.B,1+q-.25,1+q+.2,{x:-1.5,z:.35,rz:.35},'sine.in');va(S.O,1+q*2-.25,1+q*2+.2,{x:1.5,z:.35,rz:-.35},'sine.in')}
  /* --- vers les questions : l'annonce à languettes --- */
  base=A.faq.T;const fch=m?2.5:1.92,fkx=m?0:X(1,fch)-.72;
  va(S.B,.05,.4,{x:0,y:0,z:0,rz:0});va(S.J,.05,.4,{x:0,y:0,z:0,rz:0});va(S.O,.05,.4,{x:0,z:0,rz:0});
  va(S,.1,.55,{kz:1,krx:-3*PI,kx:m?0:X(.48,2.6),ct:.2,ch:2.6},'sine.in');va(S,.55,1,{kz:.02,krx:-4*PI,kx:fkx,ky:m?0:-.075,krz:m?-.04:-.055,ch:fch,ct:m?0:.24},'sine.out');
  /* --- vers le formulaire : le bon revient, rempli --- */
  base=A.contact.T;const cch=m?2.5:1.88,ckx=m?0:-X(1,cch)+.7;
  va(S,0,.5,{kz:1,kry:5*PI,krz:.15,ch:2.6},'sine.in');va(S,0,.3,{kx:m?0:X(.42,2.6)});va(S,.3,.7,{kx:ckx*1.1});va(S,.7,1,{kx:ckx});va(S,.5,1,{kz:.02,kry:6*PI,ky:m?0:-.08,krz:m?.03:.05,ch:cch,ct:m?0:.26},'sine.out');
  va(S.B,.3,.5,{d:1.08,r:.12,v:.01});va(S.O,.3,.5,{d:1.13,r:.11});va(S.J,.3,.5,{d:1.2,r:.1});
  va(S,.7,1,{sx:m?.35:ckx+.55,sy:m?-.7:-.66,sz:.19,srx:.14,srz:-.1},'sine.out');
  /* --- pied de page : le carnet se referme sur le mot BON --- */
  base=A.pied.T;const pch=m?2.62:2.35;tl.set(S,{motY:m?.5:.3},base);if(!m)tl.set(S.lettres[2],{z:.05,ry:.07},base);
  va(S,0,.5,{kz:1.2,krz:-.1,ct:.3,ch:m?3:2.9},'sine.in');va(S,.3,.9,{couv:0},'sine.inOut');va(S,.5,1,{kz:.035,kx:m?.1:.13,ky:m?(vh<720?.08:-.13):-.33,krz:-.16,ch:pch,ct:m?.3:.42,ks:m?(vh<720?.33:.45):.66},'sine.out');
  if(!m)va(S,0,.45,{sx:ckx+.2,sz:1.75},'sine.in');       // le stylo passe au-dessus du carnet, jamais sur le formulaire
  va(S,m?.3:.45,1,{sx:m?.42:1.12,sy:m?(vh<720?.02:-.2):-.46,sz:.075,srz:1.1,srx:0},'sine.out');va(S,.35,1,{tx:m?-.36:-.86,ty:m?(vh<720?.04:-.2):-.5,tz:.04,trz:-.35,trx:0},'sine.out');
  va(S.B,.2,.6,{d:9});va(S.O,.2,.6,{d:9});va(S.J,.2,.6,{d:9});
  tl.to({},{duration:1},fini+vh);
}

/* ---------- Le stylo : une file d'écriture, une ligne à la fois ---------- */
const plume={file:[],x:0,y:0,z:0,k:null,p:0};
function ecrit(k,texte){ // lance l'écriture d'un champ du bon (croix : 'x0'...'x3')
  if(!bon)return;
  if(k[0]!=='x'){if(bon.texte[k]===texte&&bon.p[k]===1)return;
    const garde=bon.texte[k]&&texte.startsWith(bon.texte[k])?bon.mesure(k).w:0;bon.texte[k]=texte;const w=bon.mesure(k).w||1;bon.p[k]=texte?serre(garde/w):0;if(!texte){bon.dessine();return}}
  plume.file=plume.file.filter(j=>j.k!==k);plume.file.push({k,v:k[0]==='x'?2.6:950/Math.max(120,bon.mesure(k).w)});reveil();
}
function avancePlume(dt){
  const j=plume.file[0];if(!j)return false;const croix=j.k[0]==='x',i=+j.k[1];
  let p=croix?bon.croix[i]:bon.p[j.k];p=Math.min(1,p+dt*j.v);if(croix)bon.croix[i]=p;else bon.p[j.k]=p;plume.k=j.k;plume.p=p;bon.sale=true;if(p>=1)plume.file.shift();return true}

/* ---------- Arracher une feuille : t = tirage (coin, puis dents), v = envol ---------- */
const arr=[{t:0,v:0},{t:0,v:0},{t:0,v:0}];                // blanc, rose, jaune
const DENTS=26,SEUIL=.5;
function arrache(s,{t,v}){
  if(t<=0)return;
  if(t<SEUIL){const k=t/SEUIL;s.d=mix(s.d,.325,Math.pow(k,.9));s.r=mix(s.r,.19,k);s.a=mix(s.a,-.88,Math.min(1,k*4))}
  else{const n=(t-SEUIL)/(1-SEUIL)*DENTS,f=n-Math.floor(n),cran=Math.min(DENTS,Math.floor(n)+f*f*f);s.a=-.88;s.d=.325-.69*cran/DENTS;s.r=mix(.19,.3,cran/DENTS);s.arr=1;s.z+=.012*Math.sin(f*PI)}
  if(v>0){const e=v*v*(3-2*v);s.r=mix(.3,1.5,e);s.d=mix(-.365,-.9,e);s.m=mix(2.75,1.3,e);s.z+=1.7*e;s.y+=.9*v*v;s.x+=(portrait?.5:1.5)*v*v*v;s.rz-=.55*e;s.arr=1}
  s.cache=v>=1;
}
function lacher(i,fin,ok){ // fin : la feuille part ; sinon elle retombe
  const a=arr[i];gsap.killTweensOf(a);reveil(3000);
  if(!fin)return gsap.to(a,{t:0,duration:.7,ease:'elastic.out(1,.5)'});
  gsap.timeline({onComplete:ok}).to(a,{t:SEUIL,duration:Math.max(.05,(SEUIL-a.t)*1.0),ease:'power2.in'}).to(a,{t:1,duration:Math.max(.1,(1-Math.max(a.t,SEUIL))*1.9),ease:'none'}).to(a,{v:1,duration:1.05,ease:'power1.in'},'>-.02');
}

/* ---------- Le tampon ---------- */
const frappe={i:0,x:0,y:0,z:.5,rz:0,h:0,haut:0,ec:0,onde:0,file:[],occupe:false,fini:false};
function coup(i,action){frappe.occupe=true;frappe.i=i;reveil(2500);
  gsap.timeline({onComplete(){frappe.occupe=false}}).to(frappe,{haut:1,duration:.24,ease:'power2.out'}).to(frappe,{h:1,duration:.17,ease:'power4.in'}).add(()=>{action();frappe.onde=.001;gsap.fromTo(frappe,{onde:.02},{onde:.9,duration:.42,ease:'power1.out',onComplete(){frappe.onde=0}})}).to(frappe,{ec:1,duration:.04}).to(frappe,{ec:0,duration:.1},'+=.05').to(frappe,{h:0,duration:.3,ease:'back.out(1.6)'}).to(frappe,{haut:0,duration:.4,ease:'power2.inOut'},'<.12')}

/* ================= 3. Boucle ================= */
let encreA=0,geste=0,repos=false,tic=false,pos=0,avant=0,temps=0,jusqua=0,lent=0,nb=0,dpr=1,FIN=.9,retaille=false,etape={},enScene=false;
const souris={x:0,y:0,vx:0,f:0,on:false,px:0,py:0};
const reveil=(ms=1500)=>{jusqua=Math.max(jusqua,performance.now()+ms)};
function choisitEtape(nom,liste,i){if(etape[nom]===i)return;etape[nom]=i;liste.forEach((e,k)=>e.classList.toggle('actif',k===i))}
const listes={commande:$$('#commande>li'),projets:$$('#projets>article'),etapes:$$('#etapes>li'),feuillets:$$('#feuillets>.fl')};
const dans=(a,b=pos)=>b>a.T&&b<a.sortie+vh;

function image(now){
  requestAnimationFrame(image);if(!enScene)return;
  const y=scrollY;
  const bouge=Math.abs(y-pos)>.3;
  if(bouge||now<jusqua||intro.v<1||plume.file.length||frappe.occupe||scn.sale)geste=now;const calme=now-geste;
  if(calme>(pause?0:7000)&&now>jusqua){repos=true;return}                       // plus aucun geste : la carte graphique se repose
  if(calme>900&&(tic=!tic)){repos=true;return}                                   // au repos, une image sur deux suffit
  const ecart=(now-avant)/1000,dt=repos?Math.min(.034,ecart||.016):Math.min(.05,ecart||.016);avant=now;if(!pause)temps+=dt;
  pos=bouge?pos+(y-pos)*(1-Math.exp(-dt*16)):y;scn.sale=false;
  if(retaille){retaille=false;scn.taille(vw,vh,dpr)}      // jamais après le rendu : changer la taille efface l'image
  tl.time(pos);
  /* rouleau de papier en cours */
  let k=0;for(let i=1;i<actes.length;i++)if(pos>=actes[i].T)k=i;
  const a=actes[k],p=k?serre((pos-a.T)/vh):1;S.rd=DIRS[k];S.rp=k?p:0;S.sol=p>=1||!k?a.sol:actes[k-1].sol;S.solB=a.sol;S.motSur=k===actes.length-1;if(portrait)S.temps=0;
  const f=pos-a.T;
  /* quel papier est sur le carnet : les échanges se font pendant qu'il est retourné */
  const mi=n=>A[n].T+vh*.5;S.jeu=pos<mi('realisations')?'bon':pos<A.offres.T+vh*.5?'photo':pos<mi('faq')+vh*.05?'formule':pos<mi('contact')?'annonce':'bon';
  if(S.jeu==='photo'&&pos>A.methode.T+vh*.72)S.jeu='suivi';
  S.mot=pos<A.services.T+vh?1:pos>A.pied.T?1:0;
  const V={...S,B:{...S.B},O:{...S.O},J:{...S.J},P:S.P.map(q=>({...q})),L:S.L.slice(),V:S.V.map((q,i)=>({...q,cache:k>1||k===1&&p>.55,v:pause?q.v:q.v*(1+.6*Math.sin(temps*.9+i*2))})),lettres:S.lettres.map(q=>({...q}))};
  V.P.forEach((q,i)=>{q.arr=q.d<.455;q.cache=q.z>1.88});
  if(S.jeu==='suivi'||S.jeu==='photo'){V.J.d=V.O.d=1.24;V.J.r=V.O.r=.09}
  if(portrait&&S.jeu==='formule'){V.B.cache=V.B.x<-1.45;V.O.cache=V.O.x>1.45}
  /* encre portée par chaque feuillet */
  const doc=S.jeu==='suivi'||S.jeu==='photo'?suivi:bon;[scn.fBlanc,scn.fRose,scn.fJaune].forEach((f,i)=>scn.encre(f,S.jeu==='formule'?(listes.feuillets[i].dataset.v==='1'?docs.formules:docs.imprimees)[i]:doc));V.talon=portrait?(V.B.x>-.5?2:V.O.x<.5?1:0):1;
  /* respiration du papier */
  const r=pause?0:Math.sin(temps*1.3),r2=pause?0:Math.sin(temps*1.05+1);V.temps=temps;
  if(S.jeu!=='annonce'){V.B.d+=r*.018;V.O.d+=r2*.014;V.J.d-=r*.01}

  if(k===0||pos<A.services.T+vh){arrache(V.B,arr[0]);arrache(V.O,arr[1]);arrache(V.J,arr[2])}
  if(!k&&intro.v<1)intro.applique(V);
  if(k===1){if(p>.45&&arr[0].t)arr.forEach(q=>{gsap.killTweensOf(q);q.t=q.v=0})}
  scenes(V,k,p,f,dt);
  /* souffle de la souris */
  souris.f*=Math.exp(-dt*4);if(souris.on&&!portrait){const w=scn.versTable(souris.px,souris.py,.12);if(w)scn.souffle(w.x,w.y,pause?0:Math.min(.09,souris.f))}
  if(bon.sale&&(now-encreA>(portrait?48:30)||!plume.file.length&&calme>200)){encreA=now;bon.sale=false;bon.dessine()}   // l'encre suit la pointe à 30 images/s
  scn.rendre(V);S.front=V.front;S.vcy=V.cy;
  const passe=k>0&&p<1,ombre=passe&&!listes.feuillets.some(e=>e.dataset.v==='1')?scn.silhouette():[];
  poignees(V,k);bandeau(a,k,p,f,passe&&(ombre.some(q=>q[1]<62)||scn.sousBarre(62)));
  /* texte recouvert ou découvert par le papier */
  actes.forEach((b,i)=>{if(i===k)decoupe(b,p>=1||!k?1:p<=0?0:(()=>{const d=droite(-scn.RR*.95);return demiPlan(TOUT(),d[2],d[3],d[0],d[1])})(),ombre);
    else if(i===k-1&&p<1){const d=droite(scn.RR*1.05);decoupe(b,p<=0?1:demiPlan(TOUT(),d[0],d[1],d[2],d[3]),ombre)}else decoupe(b,0)});
  /* résolution adaptative : dès que la machine peine en mouvement, on réduit la finesse */
  if(bouge&&!repos&&ecart<.1&&document.visibilityState==='visible'){lent+=ecart;if(++nb===24){const m=lent/nb;nb=lent=0;if(m>.0205&&dpr>FIN){dpr=Math.max(FIN,dpr-(m>.028?.35:.15));retaille=true}}}
  repos=false;
}

/* Ce qui dépend de l'acte en cours et du temps (stylo, tampon, texte collé au papier) */
function scenes(V,k,p,f,dt){
  const reel=actes[k].id,id=reel==='pied'&&p<.12?'contact':reel,reste=reel===id?(f-vh)/vh:1;if(reel!==id)p=1;                          // position après l'entrée, en écrans
  let but=null;
  if(id==='services'){
    const pas=(A.services.dur/vh)/4,e=serre(reste/pas,0,3.999),i=Math.floor(e);choisitEtape('commande',listes.commande,i);
    let ch=false;for(let n=0;n<4;n++){const q=serre((reste/pas-n+.12)/.55);if(Math.abs(bon.p['s'+n]-q)>.002){bon.p['s'+n]=q;ch=true}}if(ch)bon.sale=true;
    const q=bon.p['s'+i];if(p>.8)but=['s'+i,q,q>=1||q<=0?.05:0];
  }else if(k>1||(k===1&&p>=1)){for(let n=0;n<4;n++)if(bon.p['s'+n]!==1){bon.p['s'+n]=1;bon.sale=true}}
  else if(k===0)for(let n=0;n<4;n++)if(bon.p['s'+n]){bon.p['s'+n]=0;bon.sale=true}
  const actif=(id==='services'&&p>.8)||(id==='contact'&&p>.8)||(id==='accueil'&&intro.v>=1);
  if(avancePlume(dt)&&actif)but=[plume.k,plume.p,0];
  if(id==='contact'&&!but)but=['repos',0,.035];
  if(id==='contact'&&p<.8||id==='accueil'&&!plume.file.length)but=null;
  if(but){const f=but[0]==='repos'?scn.fJaune:scn.fBlanc,[x,y]=but[0]==='repos'?[1045,1290]:bon.pointe(but[0],but[1]),w=scn.encreVersMonde(f,x,y,.004),g=1-Math.exp(-dt*(but[2]?9:22));
    if(!plume.on){plume.on=true;plume.x=V.sx;plume.y=V.sy;plume.z=V.sz}
    const loin=Math.hypot(w.x-plume.x,w.y-plume.y);plume.x=mix(plume.x,w.x,g);plume.y=mix(plume.y,w.y,g);plume.z=mix(plume.z,w.z+but[2]+Math.min(.16,loin*.55),1-Math.exp(-dt*24));
    plume.t=serre((plume.t||0)+dt*4);plume.rx=mix(plume.rx??.95,but[0]==='repos'?.14:.95,1-Math.exp(-dt*8));plume.rz=mix(plume.rz??-.62,but[0]==='repos'?-.12:id==='services'?-.95:-.62,1-Math.exp(-dt*8));plume.tr=Math.sin(but[1]*60)*.02;
  }else plume.t=serre((plume.t||0)-dt*2.5);
  if(plume.t>0){const t=ease(plume.t);V.sx=mix(V.sx,plume.x,t);V.sy=mix(V.sy,plume.y,t);V.sz=mix(V.sz,plume.z,t);V.srx=mix(V.srx,plume.rx,t);V.srz=mix(V.srz,plume.rz+(plume.tr||0),t);V.sry=mix(V.sry,0,t)}else plume.on=false;
  if(id==='realisations')choisitEtape('projets',listes.projets,Math.floor(serre((reste)/(A.realisations.dur/vh/3)+.2,0,2.99)));
  /* méthode : les coups partent quand le défilement franchit leur seuil, et s'effacent si l'on remonte */
  if(id==='methode'||suivi.coups.some(Boolean)){
    const q=(pos-A.methode.repos)/(A.methode.dur/4),seuils=[.3,.86,1.42,2.36,3.36];if(id==='methode')choisitEtape('etapes',listes.etapes,Math.floor(serre(q+.02,0,3.99)));
    let ch=false,n=-1;seuils.forEach((s,i)=>{if(q>=s&&!suivi.coups[i])n=n<0?i:(suivi.coups[n]=1,ch=true,i);else if(q<s-.03&&suivi.coups[i]){suivi.coups[i]=0;ch=true}});
    if(n>=0&&!frappe.occupe)coup(n,()=>{suivi.coups[n]=1;suivi.dessine()});if(ch)suivi.dessine();
    if(id==='methode'&&p>.6){
      /* au repos, le tampon attend juste sous la dernière marque, pour la laisser lisible */
      const der=seuils.filter(s=>q>=s).length-1,C=ENCRE.COUPS,c=frappe.occupe?C[frappe.i]:der<0?[760,640,.05]:[C[der][0]+(portrait?40:20),C[der][1]+(der===4?390:der===1?275:320),C[der][2]*-.6],w=scn.encreVersMonde(scn.fBlanc,c[0],c[1],0),g=1-Math.exp(-dt*(frappe.occupe?20:7));
      if(!frappe.pret){frappe.pret=true;if(p<1||!frappe.vu){frappe.x=w.x+.1;frappe.y=w.y-1.2;frappe.rz=.5}frappe.vu=true}
      frappe.x=mix(frappe.x,w.x,g);frappe.y=mix(frappe.y,w.y,g);frappe.rz=mix(frappe.rz,-c[2]+V.krz,g);
      const h=frappe.h,l=frappe.haut,repos=mix(.13+(pause?0:Math.sin(temps*1.7)*.008),.34,l),couche=(der<0?.5:.92)*(1-l);
      V.tx=mix(frappe.x,w.x,Math.min(1,h*1.5));V.ty=mix(frappe.y,w.y,Math.min(1,h*1.5));V.tz=mix(w.z+repos+(1-serre((p-.6)/.4))*1.2,w.z+.002,h);V.trz=frappe.rz;V.trx=(.5*l+couche)*(1-h);V.try_=-.1*l*(1-h);V.tec=frappe.ec;V.ts=1.02;
    }else frappe.pret=false;
  }
  if(id==='offres'&&p>=1&&id!=='methode')V.tx=9;
  if((id==='offres'||id==='faq'||id==='contact')&&!frappe.fini)V.tv=0;
  if(id==='offres'&&p<.4&&frappe.vu&&!frappe.fini){const e=(p/.4)**2;V.tv=1;V.tx=frappe.x+e*.5;V.ty=frappe.y-e*2.4;V.tz=.31+e*.9;V.trz=frappe.rz-e*.7;V.trx=.92;V.try_=0;V.ts=1.02}   // le tampon s'en va par le bas
  if(frappe.fini){const l=frappe.haut,w=scn.encreVersMonde(scn.fRose,ENCRE.TAMPON[0],ENCRE.TAMPON[1],0);const q=frappe.parti||0;V.tv=q<1?1:0;V.tx=w.x-q*1.3;V.ty=w.y+q*.5;V.tz=mix(w.z+.35+(1-frappe.arrivee)*1.8,w.z+.002,frappe.h)+q*1.3;V.trz=V.krz+.05;V.trx=mix(.2,0,frappe.h);V.ts=.98;V.tec=frappe.ec;if(id!=='contact')V.tv=id==='pied'?1:0;if(id==='pied'){V.tx=S.tx;V.ty=S.ty;V.tz=S.tz;V.trz=S.trz;V.trx=0;V.ts=S.ts}}
  /* onde de choc dans le papier */
  const fo=frappe.occupe||frappe.onde>0,cible=id==='contact'?scn.fRose:scn.fBlanc;[scn.fBlanc,scn.fRose,scn.fJaune].forEach(g=>g.u.uOnde.value.set(0,0,0,0));
  if(fo&&frappe.onde>0&&(id==='methode'||(id==='contact'&&frappe.fini))){const c=id==='contact'?ENCRE.TAMPON:ENCRE.COUPS[frappe.i];for(const g of[cible,scn.fJaune])g.u.uOnde.value.set(c[0]/1024-.5,(133-c[1])/1024,frappe.onde,(g===cible?.035:.012)*(1-frappe.onde))}
  /* offres : le texte HTML suit exactement les feuillets (caméra à la verticale = similitude) */
  if(id==='offres'||(id==='faq'&&p<1))colle(V,p,id);
  if(id==='faq'&&p>=.5||id==='contact'&&p<.5){for(let i=0;i<6;i++){const v=languettes[i];V.L[i]=v.v+(pause?0:.03*Math.sin(temps*1.4+i*.9))}}
  /* téléphone : pendant les actes longs, le carnet suit sa place réservée dans la page (on passe de l'une à l'autre en douceur) */
  if(portrait&&k>4){const y=n=>{const r=$('[data-ancre='+n+']').getBoundingClientRect();return serre((r.top+r.height/2-vh/2)/vh,-1.6,1.6)*V.ch},q=serre((pos-actes[k].T)/vh);
    V.cy+=reel==='faq'?y('faq')*ease(serre((q-.15)/.45)):reel==='contact'?mix(y('faq'),y('contact'),ease(serre(q/.6))):y('contact')*(1-ease(serre((q-.22)/.48)))}
  if(id==='contact'||id==='pied'){ // feuillets du formulaire
    const e=ct.rose*(1-serre((pos-A.pied.T)/vh*3));if(e>0&&!arr[0].t){V.B.a=mix(V.B.a,-PI/2,e);V.B.d=mix(V.B.d,.335,e);V.B.r=mix(V.B.r,.2,e);V.B.v=0}
    if(id==='contact'||pos<A.pied.T+vh*.6)arrache(V.B,arr[0]);else if(arr[0].t){V.B.cache=true;V.B.arr=1}
  }
}
/* La barre se pose sur un bandeau de papier quand quelque chose passe dessous */
let bande='';
function bandeau(a,k,p,f,dessous){
  if(!dessous&&k>1&&p<.45&&(actes[k-1].h>vh+1||actes[k-1].id==='methode'))return; // fin d'un acte long : le bandeau reste jusqu'au départ du rouleau
  let on=p>=1&&k>0&&((portrait&&k<4)||(a.id==='methode')||(a.h>vh+1&&f>vh+24)||(a.id==='realisations'&&scn.photos.some(q=>q.visible&&S.P[scn.photos.indexOf(q)].d<.8)));
  /* pendant une transition : un objet passe sous la barre, elle garde la couleur de la table qui domine */
  if(dessous)on=true;const c=p<.5&&k?actes[k-1].sol:a.sol,v=on?c:'';if(v===bande)return;bande=v;const b=$('.barre');b.classList.toggle('sous',on);if(on)b.style.setProperty('--bande',c)}
/* La poignée HTML suit le coin de la feuille */
function poignees(V,k){for(const[b,n,i]of[[$('#priseAccueil'),'accueil',arr.findIndex(q=>q.t<1)],[$('#priseContact'),'contact',0]]){if(actes[k].id!==n||portrait)continue;
  const f=[scn.fBlanc,scn.fRose,scn.fJaune][Math.max(0,i)];if(arr[Math.max(0,i)].t>0)continue;const c=scn.encreVersMonde(f,950,1370,.03),e=scn.versEcran(c.x,c.y,c.z,{}),r=b.closest('.ancre3d,.pane').getBoundingClientRect();
  b.style.transform=`translate(${(e.x-r.left-75).toFixed(1)}px,${(e.y-r.top-75).toFixed(1)}px)`}}
const ct={rose:0};
const languettes=[0,1,2,3,4,5].map(()=>({v:0}));
function colle(V,p,id){
  const fs=[[scn.fBlanc,V.B],[scn.fRose,V.O],[scn.fJaune,V.J]],l0=vh/V.ch;
  let act=1;if(portrait){const q=(pos-A.offres.repos)/(.6*vh);act=Math.floor(serre(q+.12,0,2.99))}
  fs.forEach(([f,s],i)=>{const el=listes.feuillets[i],a=scn.encreVersMonde(f,0,133,0),b=scn.encreVersMonde(f,1024,133,0),c=scn.encreVersMonde(f,0,1448,0);
    const pa=scn.versEcran(a.x,a.y,a.z,{}),pb=scn.versEcran(b.x,b.y,b.z,{}),pc=scn.versEcran(c.x,c.y,c.z,{}),L=el.offsetWidth,H=L*scn.HF;
    const m=[(pb.x-pa.x)/L,(pb.y-pa.y)/L,(pc.x-pa.x)/H,(pc.y-pa.y)/H,pa.x,pa.y];
    el.style.transform='matrix('+m.map(v=>v.toFixed(4)).join(',')+')';
    const vis=(id==='faq'?p<.012:p>.985)&&V.kz<.25;let v=vis?1:0;if(portrait&&i!==act)v=0;const h=v?'1':'0';if(el.dataset.v!==h){el.dataset.v=h;el.classList.toggle('visible',!!v)}});
}

/* ---------- Entrée : les lettres se posent, le carnet tombe, le stylo écrit ---------- */
const intro={v:0,applique(V){const t=this.v,q=(a,b)=>serre((t-a)/(b-a));
  V.lettres.forEach((l,i)=>{const e=q(.05+i*.09,.2+i*.09);l.z+=(1-e*e*e)*(1.6);l.rx=(l.rx||0)+(1-e)*.5});
  const c=q(.3,.62),e=1-Math.pow(1-c,1);V.kz+=(1-e*e)*2.6;V.krz+=(1-e)*.5;V.couv=ease(q(.34,.66));V.kv=t>.28?1:0;const cl=q(.62,.74);V.B.v+=.05*Math.sin(cl*PI);V.B.d=mix(9,V.B.d,ease(q(.66,.95)));V.O.d=mix(9,V.O.d,ease(q(.7,1)));V.J.d=mix(9,V.J.d,ease(q(.72,1)));
  const s=q(.55,.8);V.tz+=(1-s*s)*2;V.sz+=(1-q(.6,.85)**2)*2;
  V.V.forEach((s,i)=>{const e=q(.24+i*.07,.52+i*.07),r=1-(1-e)*(1-e);s.z+=(1-r)*2.4;s.x+=(1-r)*.8;s.ry+=(1-r)*-.6;s.rz+=(1-r)*.5;s.v+=.09*(1-r);s.cache=e<=0});if(t>=1)html.classList.add('entre')}};

/* ================= 4. Démarrage de la scène ================= */
let docs=null;
/* Le navigateur prépare chaque sorte de dessin (texte découpé, dentelure, bandeau) à sa première apparition, ce qui fige
   l'image un instant. On les lui montre donc une fois, presque transparents, pendant le chargement. */
async function chauffePage(){
  const pause2=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),b=$('.barre'),y=scrollY;if(y>50)return;
  b.style.setProperty('--bande',COUL.canari);b.classList.add('sous');
  for(const a of actes.slice(1)){const s=a.pane.style,avantS=s.cssText;s.cssText='position:fixed;top:0;left:0;right:0;opacity:.012;z-index:1';
    const li=$$('#commande>li,#projets>article,#etapes>li,#feuillets>.fl',a.el),v=li.map(e=>e.className);
    for(let i=0;i<(li.length?2:1);i++){li.forEach((e,n)=>e.classList.toggle('actif',n===i));listes.feuillets.forEach(e=>e.classList.toggle('visible',a.id==='offres'));
      s.clipPath='polygon(evenodd,0 0,'+(vw*.8+i*9)+'px 0,'+vw*.6+'px '+vh+'px,0 '+vh+'px,0 0,'+vw*.2+'px '+vh*.2+'px,'+vw*.5+'px '+vh*.3+'px,'+vw*.4+'px '+vh*.8+'px,'+vw*.2+'px '+vh*.2+'px)';await pause2()}
    li.forEach((e,n)=>e.className=v[n]);s.cssText=avantS;a.clip=null}
  b.classList.remove('sous');b.style.removeProperty('--bande');await pause2()}
async function demarre(){
  await Promise.all(['850 60px Archivo','400 40px "Playwrite FR Moderne"'].map(f=>document.fonts.load(f)));
  if(!window.CAPTURES||!window.THREE)throw 0;
  const imgs=await Promise.all(['easyfly','ailleurs','velane'].map(n=>new Promise((o,x)=>{const i=new Image;i.onload=()=>o(i);i.onerror=x;i.src=CAPTURES[n]})));
  mesure();bon=new ENCRE.Bon();suivi=new ENCRE.Suivi();
  scn=creerScene($('#scene'),{mobile:portrait,portrait});
  docs={formules:[0,1,2].map(i=>ENCRE.formule(i,portrait)),annonce:ENCRE.annonce()};docs.imprimees=docs.formules.map((d,i)=>ENCRE.imprimeTexte(d,listes.feuillets[i]));
  scn.encre(scn.haut,docs.annonce);scn.photos.forEach((f,i)=>{f.u.uPhoto.value=scn.texture(ENCRE.projet(imgs[i],['EasyFly','Ailleurs','Vélane'][i],['Projet fictif','','Projet fictif'][i],['Réservation, web app','Voyage, web app','E-commerce, cinq directions artistiques'][i]),true)});
  dpr=Math.min(devicePixelRatio||1,1.5);scn.taille(vw,vh,dpr);construire();
  await Promise.all([scn.R.compileAsync?scn.R.compileAsync(scn.scene,scn.cam).catch(()=>{}):0,chauffePage()]);
  {const p={...bon.p};for(const k in bon.p)bon.p[k]=.5;bon.croix=[.7,.7,.7,.7];bon.tampon=1;bon.trait=[[[0,0],[.5,.5],[1,0]]];bon.dessine();scn.chauffe(bon);bon.p=p;bon.croix=[0,0,0,0];bon.tampon=0;bon.trait=null;bon.dessine();
    const s=suivi.coups.slice();suivi.coups=s.map(()=>1);suivi.dessine();scn.chauffe(suivi);suivi.coups=s;suivi.dessine()}
  scn.prepare([bon,suivi,...docs.formules,...docs.imprimees,docs.annonce]);
  FIN=Math.min(dpr,portrait?1.25:1);dpr=Math.max(FIN,scn.finesse(dpr,9.5));scn.taille(vw,vh,dpr);
  $('#scene').addEventListener('webglcontextlost',e=>{e.preventDefault();fige()});
  pos=scrollY;enScene=true;html.classList.add('pret');
  const ecritPour=()=>{html.classList.add('entre');setTimeout(()=>ecrit('pour','votre commerce'),0)};
  if(pos>50||pause){html.classList.add('entre');intro.v=1;bon.p.pour=1;bon.sale=true}else gsap.to(intro,{v:1,duration:1.9,ease:'none',onComplete:ecritPour});
  if(location.hash)setTimeout(()=>aller(location.hash.slice(1),false),60);
  ['pointermove','pointerdown','keydown','touchstart','focusin'].forEach(e=>addEventListener(e,()=>{geste=performance.now()},{passive:true}));
  requestAnimationFrame(t=>{avant=geste=t;image(t)});
  window.__bon={get S(){return S},scn,get pos(){return pos},A,get vh(){return vh},arr,bon,suivi,intro,saute(y){scrollTo(0,y);pos=y}};
}
function fige(){enScene=false;anime=false;html.classList.remove('anime','pret');actes.forEach(a=>{a.el.style.height=a.pane.style.top=a.pane.style.clipPath=''});listes.feuillets.forEach(e=>e.style.transform='')}
if(anime){mesure();demarre().catch(e=>{console.warn('Scène 3D indisponible, page simple affichée.',e);fige()});
  let tr,lw=innerWidth;addEventListener('resize',()=>{clearTimeout(tr);tr=setTimeout(()=>{if(!enScene||(innerWidth===lw&&portrait))return;lw=innerWidth;remesure()},120)});
  if(window.ResizeObserver){const o=new ResizeObserver(()=>{if(enScene)remesure(true)});$$('.long .colonne,.ct-form').forEach(e=>o.observe(e))}}
/* Recalcule tout en gardant le visiteur au même endroit de la page */
function remesure(doux){
  const y=scrollY;let k=0;actes.forEach((a,i)=>{if(y>=a.T)k=i});const r=actes[k],dy=y-r.T,av=actes.map(a=>a.T+a.h).join();
  const px=portrait;mesure();if(px!==portrait&&!doux){location.reload();return}
  if(doux&&av===actes.map(a=>a.T+a.h).join())return;
  scn.taille(vw,vh,dpr);docs.imprimees.forEach((d,i)=>{d.getContext('2d').clearRect(0,0,d.width,d.height);d.getContext('2d').drawImage(ENCRE.imprimeTexte(docs.formules[i],listes.feuillets[i]),0,0);scn.texte(d)});construire();const ny=r.T+dy;if(Math.abs(ny-scrollY)>1)scrollTo({top:ny,behavior:'instant'});pos=ny;scn.sale=true;
}

/* ================= 5. Navigation ================= */
let voyage=null;
function aller(id,doux=true){
  const a=A[id];let y;
  if(anime&&enScene){y=!a||id==='accueil'?0:a.repos+(id==='methode'?A.methode.dur/4*.45:id==='realisations'?A.realisations.dur*.05:id==='services'?A.services.dur*.12:4)}
  else y=(document.getElementById(id)||document.body).getBoundingClientRect().top+scrollY-(id==='accueil'?200:0);
  voyage&&voyage.kill();
  if(doux&&anime&&!pause){const o={y:scrollY},d=serre(Math.abs(y-scrollY)/vh*.16,.7,1.9);voyage=gsap.to(o,{y,duration:d,ease:'power2.inOut',onUpdate(){scrollTo({top:o.y,behavior:'instant'})}})}
  else{scrollTo({top:y,behavior:'instant'});pos=y;if(scn)scn.sale=true}
  history.replaceState(null,'',location.pathname+location.search);
}
addEventListener('wheel',()=>voyage&&voyage.kill(),{passive:true});addEventListener('touchstart',()=>voyage&&voyage.kill(),{passive:true});
document.addEventListener('click',e=>{const l=e.target.closest('a[href^="#"]');if(!l||e.ctrlKey||e.metaKey)return;e.preventDefault();const id=l.getAttribute('href').slice(1);
  if(l.dataset.formule)choisitFormule(l.dataset.formule);menu(false);
  if(id==='contenu'){$('#contenu').focus({preventScroll:true});aller('accueil',false);return}
  aller(id);const h=$('#'+id+' h2,#'+id+' h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}});
/* Tabulation : si le focus entre dans un acte qui n'est pas affiché, on s'y rend */
document.addEventListener('focusin',e=>{if(!enScene||(voyage&&voyage.isActive()))return;const s=e.target.closest('.acte');if(!s||!e.target.matches('a,button,input,textarea,summary'))return;const a=A[s.id];
  const li=e.target.closest('#commande>li,#projets>article,#feuillets>.fl');
  if(li&&(s.id!=='offres'||portrait)&&e.target.matches(':focus-visible')){const n=[...li.parentNode.children].indexOf(li),nb=li.parentNode.children.length,d=s.id==='offres'?.6*vh:a.dur/nb,y=a.repos+d*(n+(s.id==='realisations'?.2:.3));if(scrollY<a.repos||Math.abs(scrollY-y)>d*.5){scrollTo({top:y,behavior:'instant'})}return}
  if(scrollY<a.repos-4||scrollY>a.sortie+4){if(!e.target.matches(':focus-visible'))return;aller(s.id,false);if(s.classList.contains('long'))e.target.scrollIntoView({block:'center',behavior:'instant'})}});
const menuEl=$('#menu'),burger=$('#burger');
function menu(o){burger.setAttribute('aria-expanded',o);burger.setAttribute('aria-label',o?'Fermer le menu':'Ouvrir le menu');html.classList.toggle('menu-ouvert',o)}
burger.addEventListener('click',()=>menu(burger.getAttribute('aria-expanded')!=='true'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&html.classList.contains('menu-ouvert')){menu(false);burger.focus()}});
document.addEventListener('click',e=>{if(html.classList.contains('menu-ouvert')&&!e.target.closest('.barre'))menu(false)});

$('#pause').addEventListener('click',e=>{pause=!pause;const b=e.currentTarget;b.setAttribute('aria-pressed',pause);html.classList.toggle('en-pause',pause);
  if(pause&&intro.v<1){gsap.killTweensOf(intro);intro.v=1;html.classList.add('entre');if(bon){bon.p.pour=1;bon.sale=true}}if(scn)scn.sale=true});

addEventListener('pointermove',e=>{if(!enScene||e.pointerType==='touch')return;const d=Math.hypot(e.clientX-souris.px,e.clientY-souris.py);souris.px=e.clientX;souris.py=e.clientY;souris.f=Math.min(.12,souris.f+d*.0011);souris.on=true},{passive:true});

/* Attraper une feuille : la poignée est un vrai bouton (clic ou clavier = arrachage automatique) */
function poignee(btn,indice,fin,permis=()=>true){
  let i=-1,x0,y0,glisse=false;
  const auto=()=>{i=indice();if(i<0||arr[i].t>0)return;if(!permis())return;lacher(i,true,()=>fin(i))};
  btn.addEventListener('pointerdown',e=>{i=indice();if(i<0||!enScene)return;x0=e.clientX;y0=e.clientY;glisse=false;btn.setPointerCapture(e.pointerId);gsap.killTweensOf(arr[i])});
  btn.addEventListener('pointermove',e=>{if(i<0||x0==null)return;const d=(x0-e.clientX)*.64+(y0-e.clientY)*.77;if(!glisse&&Math.abs(d)>8){glisse=true;btn.classList.add('tenue')}if(glisse){arr[i].t=serre(d/(vh*.62));reveil();if(arr[i].t>=.985)leve()}});
  const leve=()=>{if(x0==null)return;x0=null;btn.classList.remove('tenue');if(glisse){const j=i;if(arr[j].t>.62&&permis())lacher(j,true,()=>fin(j));else lacher(j,false)}i=-1};
  btn.addEventListener('pointerup',leve);btn.addEventListener('pointercancel',leve);
  btn.addEventListener('click',()=>{if(glisse){glisse=false;return}auto()});
}
poignee($('#priseAccueil'),()=>arr.findIndex(a=>a.t<1),i=>{if(i===2){const b=$('#priseAccueil');b.hidden=true;setTimeout(()=>{arr.forEach(q=>q.t=q.v=0);b.hidden=false;reveil()},1400)}});

/* ================= 6. Le bon et le formulaire ================= */
const form=$('#formulaire'),besoins=$$('[name=besoin]',form),ordre=['Créer mon premier site','Vendre en ligne','Refaire mon site actuel','Ajouter un assistant IA'];
const coches=n=>$$(`[name=${n}]:checked`,form).map(i=>i.value);
function synchro(){
  const b=coches('besoin');
  $$('.case').forEach(c=>c.setAttribute('aria-pressed',b.includes(c.dataset.besoin)));
  $('#ch-site').hidden=!b.includes('Refaire mon site actuel');
  if(bon)ordre.forEach((v,i)=>{const on=b.includes(v);if(on&&bon.croix[i]===0)ecrit('x'+i);else if(!on&&bon.croix[i]>0){plume.file=plume.file.filter(j=>j.k!=='x'+i);bon.croix[i]=0;bon.sale=true;reveil()}});
  /* mini-bon de la barre : une ligne se remplit par réponse */
  const n=[b.length,$('#formule').value,form.activite.value||coches('objectifs').length,coches('budget').length,form.nom.value].map(Boolean);
  $$('.mb-l path').forEach((p,i)=>p.classList.toggle('on',n[i]));const c=n.filter(Boolean).length;$('#miniEtat').textContent=c?`, bon rempli : ${c} ligne${c>1?'s':''} sur 5`:'';
}
$$('.case').forEach(c=>c.addEventListener('click',()=>{const i=besoins.find(b=>b.value===c.dataset.besoin);i.checked=!i.checked;synchro()}));
function choisitFormule(f){$('#formule').value=f;const p=$('#fmFormule');p.hidden=false;p.textContent='Formule notée : '+f;ecrit('formule',f);synchro()}
form.addEventListener('change',e=>{const n=e.target.name;synchro();if(n==='objectifs')ecrit('objectifs',coches('objectifs').map(v=>v.replace(' / RDV en ligne','').replace(' (IA)','')).join(', '));if(n==='budget')ecrit('budget',e.target.value);efface(e.target)});
let tSaisie;form.addEventListener('input',e=>{const n=e.target.name,v=e.target.value.trim();if(!['activite','nom'].includes(n))return efface(e.target);clearTimeout(tSaisie);tSaisie=setTimeout(()=>{if(n==='activite')ecrit('activite',v);if(n==='nom'){ecrit('pour',v||'votre commerce');if(!traits.length)ecrit('signature',v)}synchro()},220);efface(e.target)});

const pages=$$('.etape',form);let page=0;
function montre(n,focus=true){
  page=n;pages.forEach((p,i)=>p.classList.toggle('active',i===n));$('#fmEtape').textContent=`Étape ${n+1} sur 3, ${pages[n].dataset.titre}`;$$('.fm-feuillets li').forEach((l,i)=>l.classList.toggle('on',i<=n));
  $('#fmRetour').hidden=!n;$('#fmSuite').hidden=n===2;$('#fmEnvoi').hidden=n!==2;$('#priseContact').classList.toggle('visible',n===2);
  /* étape 2 : on relève l'exemplaire blanc, la copie rose apparaît dessous */
  gsap.to(ct,{rose:n===1?1:0,duration:pause||!anime?0:.9,ease:'power2.inOut'});reveil(2500);
  if(focus){const c=pages[n].querySelector('input,textarea');c&&c.focus({preventScroll:true});cadre($('.fm-tete'))}
}
/* Garde un élément visible sous la barre de navigation */
function cadre(el){
  if(!enScene){const r=el.getBoundingClientRect();if(r.top<20||r.top>innerHeight*.75)scrollTo({top:scrollY+r.top-60,behavior:'instant'});return}
  remesure(true);const a=A[el.closest('.acte').id],r=el.getBoundingClientRect();if(r.top>=88&&r.top<vh*.7&&scrollY>=a.repos-2&&scrollY<=a.sortie-4)return;
  const dans=r.top-a.pane.getBoundingClientRect().top;scrollTo({top:serre(a.T+dans-112,a.repos,a.sortie-4),behavior:'instant'})}
function erreur(champ,id,msg){const e=$('#'+id);e.textContent=msg;(champ.length?[...champ]:[champ]).forEach(c=>c.setAttribute('aria-invalid','true'));return champ.length?champ[0]:champ}
function efface(c){const f=c.closest('fieldset,.champ');if(!f)return;$$('[aria-invalid]',f).forEach(x=>x.removeAttribute('aria-invalid'));const e=$('.err',f);if(e)e.textContent=''}
function valide(n){
  let faute=null;
  if(n===0&&!coches('besoin').length)faute=erreur(besoins,'err-besoin','Cochez au moins un besoin. « Je ne sais pas encore » convient très bien.');
  if(n===1&&!coches('budget').length)faute=erreur($$('[name=budget]',form),'err-budget','Choisissez une tranche de budget, même approximative.');
  if(n===2){const m=form.email,v=m.value.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v))faute=erreur(m,'err-email',v?'Cet email semble incomplet. Exemple : jean@exemple.fr':'Il me faut votre email pour vous répondre.');
    if(!form.nom.value.trim())faute=erreur(form.nom,'err-nom','Indiquez votre nom, que je sache à qui je réponds.')}
  if(faute){faute.focus({preventScroll:true});cadre(faute.closest('fieldset,.champ'))}
  return !faute;
}
$('#fmSuite').addEventListener('click',()=>valide(page)&&montre(page+1));
$('#fmRetour').addEventListener('click',()=>montre(page-1));
form.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input')&&page<2){e.preventDefault();valide(page)&&montre(page+1)}});

/* Signature : dessinée ici, reportée en direct sur le bon */
const sig=$('#signature'),sc=sig.getContext('2d');let traits=[],trait=null;
function dessineSig(){sc.clearRect(0,0,840,260);sc.strokeStyle='#12163A';sc.lineWidth=6;sc.lineCap=sc.lineJoin='round';traits.forEach(s=>{sc.beginPath();s.forEach(([x,y],i)=>sc[i?'lineTo':'moveTo'](x*840,y*260));sc.stroke()});if(bon){bon.trait=traits.length?traits:null;if(traits.length){plume.file=plume.file.filter(j=>j.k!=='signature');bon.p.signature=0}bon.sale=true;reveil()}}
const pt=e=>{const r=sig.getBoundingClientRect();return[serre((e.clientX-r.left)/r.width),serre((e.clientY-r.top)/r.height)]};
sig.addEventListener('pointerdown',e=>{e.preventDefault();sig.setPointerCapture(e.pointerId);trait=[pt(e)];traits.push(trait)});
sig.addEventListener('pointermove',e=>{if(!trait)return;trait.push(pt(e));dessineSig()});
['pointerup','pointercancel'].forEach(n=>sig.addEventListener(n,()=>{if(trait&&trait.length<2)traits.pop();trait=null;dessineSig()}));
$('#sigEffacer').addEventListener('click',()=>{traits=[];dessineSig();if(form.nom.value.trim())ecrit('signature',form.nom.value.trim())});

/* Envoi : la feuille se détache dent par dent. Rien ne part sur le réseau. */
let envoye=false;
function envoi(){
  if(envoye)return;envoye=true;$('#fmEnvoi').disabled=true;const data=Object.fromEntries(new FormData(form));data.besoin=coches('besoin').join(', ');data.objectifs=coches('objectifs').join(', ');
  if(!MAQUETTE)throw new Error('Envoi réel non branché dans la maquette');
  exemplaire(data);
  if(!enScene){confirme();return}
  if(portrait)cadreScene();plume.file=[];
  setTimeout(()=>lacher(0,true,()=>{}),portrait?450:80);setTimeout(()=>{frappe.fini=true;frappe.parti=0;frappe.arrivee=0;frappe.i=0;gsap.to(frappe,{arrivee:1,duration:.55,ease:'power2.out',onComplete(){coup(0,()=>{bon.tampon=1;bon.sale=true});gsap.to(frappe,{parti:1,duration:.9,delay:1.25,ease:'power2.inOut'})}})},portrait?2700:2300);
  setTimeout(confirme,portrait?3700:1700);
}
function cadreScene(){const r=$('[data-ancre=contact]').getBoundingClientRect();const o={y:scrollY};gsap.to(o,{y:scrollY+r.top-90,duration:.5,onUpdate(){scrollTo({top:o.y,behavior:'instant'})}})}
function confirme(){form.hidden=true;$('#contact').classList.add('fait');$('#merci').hidden=false;$('#priseContact').classList.remove('visible');const n=form.nom.value.trim();$('#merciTitre').textContent=`C’est noté, ${n}.`;$('#merciTitre').focus({preventScroll:true});if(portrait&&enScene)remesure(true);else cadre($('#merciTitre'))}
form.addEventListener('submit',e=>{e.preventDefault();if(page<2){valide(page)&&montre(page+1);return}if(valide(2))envoi()});
poignee($('#priseContact'),()=>page===2&&!envoye?0:-1,()=>{},()=>{if(!valide(2))return false;envoi();return false});
$('#encore').addEventListener('click',()=>{form.reset();$('#formule').value='';$('#fmFormule').hidden=true;traits=[];envoye=false;$('#fmEnvoi').disabled=false;frappe.fini=false;arr.forEach(q=>q.t=q.v=0);
  if(bon){for(const k of['activite','formule','objectifs','budget','signature']){bon.texte[k]='';bon.p[k]=0}bon.texte.pour='votre commerce';bon.croix=[0,0,0,0];bon.tampon=0;bon.trait=null;bon.sale=true}dessineSig();
  $('#merci').hidden=true;form.hidden=false;$('#contact').classList.remove('fait');montre(0);synchro()});
/* « Garder mon exemplaire » : feuille d'impression dédiée */
function exemplaire(d){const L=[['Pour',d.nom],['Email',d.email],['Téléphone',d.telephone],['Activité',d.activite],['Site actuel',d.site],['Désignation',d.besoin],['Formule',d.formule],['Objectifs',d.objectifs],['Budget envisagé',d.budget],['Message',d.message]].filter(l=>l[1]);
  const x=$('#exemplaire');x.innerHTML='<img src="assets/logo-complet.svg" alt="" width="220"><h1>Demande de devis</h1><dl></dl><p class="ex-sig"></p><p>Démonstration : rien n’a été envoyé. Studio bonsite, 07 68 01 97 19, contact@studiobon.site</p>';
  const dl=$('dl',x);L.forEach(([a,b])=>{const v=document.createElement('div'),t=document.createElement('dt'),c=document.createElement('dd');t.textContent=a;c.textContent=b;v.append(t,c);dl.append(v)});
  if(traits.length){const i=new Image;i.src=sig.toDataURL();i.width=260;$('.ex-sig',x).append(i)}else $('.ex-sig',x).textContent=d.nom}
$('#garder').addEventListener('click',()=>print());

/* Questions : chaque réponse ouverte soulève une languette de l'annonce */
$$('#questions details').forEach((d,i)=>{d.addEventListener('toggle',()=>{gsap.to(languettes[i],{v:d.open?1:0,duration:pause?0:.8,ease:d.open?'back.out(1.8)':'power2.out',overwrite:true});reveil()});
  d.addEventListener('pointerenter',()=>{if(!d.open)gsap.to(languettes[i],{v:.28,duration:.35,overwrite:true});reveil()});d.addEventListener('pointerleave',()=>{if(!d.open)gsap.to(languettes[i],{v:0,duration:.5,overwrite:true});reveil()})});
montre(0,false);synchro();
})();
