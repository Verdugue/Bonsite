/* Le bon : tout ce qui est imprimé, écrit ou tamponné sur le papier.
   Un canvas par document. Canal rouge = imprimé, vert = stylo, bleu = tampon.
   Les trois feuillets lisent la même texture : la copie carbone est donc gratuite et toujours synchrone. */
(function(){
'use strict';
const L=1024,H=1448,TALON=133;               // 1 unité 3D = 1024 px ; perforation à 133 px du haut
const TITRE='"Archivo"',STYLO='"Playwrite FR Moderne"';

/* Dessin en mémoire vive : la première écriture ne fige plus la carte graphique */
function toile(l=L,h=H){const c=document.createElement('canvas');c.width=l;c.height=h;c.getContext('2d',{willReadFrequently:true});return c}
/* Archivo dans un canvas : la largeur passe par fontStretch (mots-clés), la graisse par font. */
function police(c,taille,graisse=500,largeur='normal'){c.font=`${graisse} ${taille}px ${TITRE}`;if('fontStretch' in c)c.fontStretch=largeur}
function opaque(t){const c=t.getContext('2d');c.globalCompositeOperation='destination-over';c.fillStyle='#000';c.fillRect(0,0,t.width,t.height);c.globalCompositeOperation='source-over';return t}
function rond(c,x,y,l,h,r){c.beginPath();c.roundRect(x,y,l,h,r)}
function symbole(c,x,y,t){c.save();c.translate(x,y);c.scale(t/100,t/100);c.fill(new Path2D(window.SYMBOLE.formes[0].d));c.restore()}

/* ---------- 1. La demande de devis (le fil rouge) ---------- */
const CHAMPS={                                // x, ligne de base, largeur maximale
  pour:[210,352,740],activite:[210,436,740],
  s0:[158,606,800],s1:[158,692,800],s2:[158,778,800],s3:[158,864,800],
  formule:[230,968,720],objectifs:[230,1052,740],budget:[230,1136,720],signature:[545,1330,400]
};
const LIGNE0=546,PAS=86;
const TAMPON=[272,1284,-.05];                 // la frappe finale prend la place du pavé « Devis gratuit », les réponses restent lisibles
function imprimeBon(){
  const t=toile(),c=t.getContext('2d');
  c.fillStyle=c.strokeStyle='#f00';
  // souche
  police(c,30,750,'extra-expanded');c.fillText('Studio bonsite',64,112);
  police(c,26,500,'condensed');c.textAlign='right';c.fillText('Souche à conserver',L-64,112);c.textAlign='left';
  // en-tête
  police(c,83,850,'ultra-expanded');if('letterSpacing' in c)c.letterSpacing='-3px';c.fillText('Demande de devis',58,250);if('letterSpacing' in c)c.letterSpacing='0px';
  c.lineWidth=2.5;police(c,29,650,'condensed');
  const ligne=(y,x0=64,x1=L-64)=>{c.beginPath();c.moveTo(x0,y);c.lineTo(x1,y);c.stroke()};
  c.fillText('Pour',64,352);ligne(372);c.fillText('Activité',64,436);ligne(456);
  // tableau des désignations
  c.fillRect(64,488,L-128,58);c.save();c.globalCompositeOperation='destination-out';police(c,30,700,'semi-expanded');c.fillText('Désignation',84,528);c.restore();
  c.lineWidth=2.5;c.strokeRect(64,LIGNE0,L-128,PAS*4);
  for(let i=0;i<4;i++){if(i)ligne(LIGNE0+PAS*i);c.lineWidth=4;c.strokeRect(86,LIGNE0+PAS*i+20,46,46);c.lineWidth=2.5}
  police(c,29,650,'condensed');
  c.fillText('Formule',64,968);ligne(988);c.fillText('Objectifs',64,1052);ligne(1072);c.fillText('Budget',64,1136);ligne(1156);
  // signature
  c.strokeRect(500,1190,L-564,190);c.fillText('Signature',520,1226);
  police(c,40,800,'expanded');c.fillText('Devis gratuit',64,1236);c.fillText('Prix ferme',64,1288);
  police(c,29,500,'condensed');c.fillText('Réponse sous 48 h',64,1338);c.fillText('07 68 01 97 19',64,1376);
  return t;
}
class Bon{
  constructor(){
    this.fond=opaque(imprimeBon());this.toile=toile();this.c=this.toile.getContext('2d');
    this.texte={pour:'votre commerce',activite:'',s0:'Site vitrine',s1:'Boutique en ligne',s2:'Refonte et SEO',s3:'Intégration IA',formule:'',objectifs:'',budget:'',signature:''};
    this.p={};for(const k in this.texte)this.p[k]=0;      // avancement de chaque ligne, 0..1
    this.croix=[0,0,0,0];this.trait=null;this.tampon=0;
    this.dessine();
  }
  taille(k){return k==='signature'?74:k==='pour'?56:52}
  /* Largeur écrite d'un champ, réduite si le texte dépasse la ligne */
  mesure(k){const c=this.c,m=CHAMPS[k];c.font=`400 ${this.taille(k)}px ${STYLO}`;const w=c.measureText(this.texte[k]).width;return{w:Math.min(w,m[2]),e:Math.min(1,m[2]/(w||1))}}
  /* Position de la pointe (px) pendant l'écriture : sert à poser le stylo 3D */
  pointe(k,p){
    if(k[0]==='x'){const i=+k[1],y=LIGNE0+PAS*i+43,q=p<.5?p*2:p*2-1;return p<.5?[84+q*52,y-26+q*52]:[134-q*52,y-26+q*52]}
    const m=CHAMPS[k],{w}=this.mesure(k);return[m[0]+w*p,m[1]-14+Math.sin(p*w*.16)*15];
  }
  /* Bande de papier à refaire depuis le dernier dessin : on ne retouche que les lignes en cours d'écriture */
  bande(){
    const e=[];for(const k in CHAMPS)e.push([this.p[k]+'|'+this.texte[k],CHAMPS[k][1]-92,CHAMPS[k][1]+62]);
    this.croix.forEach((p,i)=>e.push([''+p,LIGNE0+PAS*i+4,LIGNE0+PAS*(i+1)]));
    e.push([this.trait?this.trait.reduce((n,s)=>n+s.length,0)+'':'',1190,1390],[''+this.tampon,1150,1420]);
    const v=this.vu;this.vu=e.map(q=>q[0]);if(!v)return[0,H];
    let a=H,b=0;e.forEach((q,i)=>{if(q[0]!==v[i]){a=Math.min(a,q[1]);b=Math.max(b,q[2])}});return[a,b]}
  dessine(tout){
    if(tout)this.vu=null;const[y0,y1]=this.bande();if(y1<=y0)return;
    const c=this.c;c.globalCompositeOperation='source-over';c.save();c.beginPath();c.rect(0,y0,L,y1-y0);c.clip();c.drawImage(this.fond,0,y0,L,y1-y0,0,y0,L,y1-y0);
    c.globalCompositeOperation='lighter';c.fillStyle=c.strokeStyle='#0f0';
    for(const k in CHAMPS){const p=this.p[k],m=CHAMPS[k];if(p<=0||!this.texte[k]||m[1]+62<y0||m[1]-92>y1)continue;const{w,e}=this.mesure(k);
      c.save();c.beginPath();c.rect(m[0]-20,m[1]-90,(w+45)*p+(p>=1?40:0),150);c.clip();c.translate(m[0],m[1]);c.scale(e,1);c.fillText(this.texte[k],0,0);c.restore()}
    c.lineWidth=9;c.lineCap='round';
    this.croix.forEach((p,i)=>{if(p<=0)return;const y=LIGNE0+PAS*i+43,a=Math.min(1,p*2),b=Math.max(0,p*2-1);
      c.beginPath();c.moveTo(84,y-28);c.quadraticCurveTo(112,y-4,84+52*a,y-28+56*a);if(b>0){c.moveTo(138,y-30);c.quadraticCurveTo(108,y-6,138-56*b,y-30+58*b)}c.stroke()});
    if(this.trait){                              // signature dessinée au doigt ou à la souris
      c.lineWidth=6;c.lineJoin='round';for(const s of this.trait){c.beginPath();s.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](520+x*420,1236+y*130));c.stroke()}}
    if(this.tampon>0){const[x,y,a]=TAMPON;c.globalCompositeOperation='source-over';c.fillStyle='#000';c.fillRect(50,1172,444,226);frappe(c,x,y,a,['Démo',"rien n'a été envoyé"],.98)}
    c.restore();if(this.maj)this.maj(y0,y1);
  }
}

/* ---------- 2. Un coup de tampon ---------- */
function frappe(c,x,y,a,lignes,e=1){
  c.save();c.globalCompositeOperation='lighter';c.translate(x,y);c.rotate(a);c.scale(e,e);c.strokeStyle=c.fillStyle='#00f';
  const deux=lignes.length>1,h=deux?148:128;c.lineWidth=11;c.strokeRect(-205,-h/2,410,h);c.lineWidth=3.5;c.strokeRect(-218,-h/2-13,436,h+26);
  c.textAlign='center';let t=84;police(c,t,860,'ultra-expanded');const w=c.measureText(lignes[0]).width;if(w>370){t*=370/w;police(c,t,860,'ultra-expanded')}
  c.fillText(lignes[0],0,deux?6:t*.36);if(deux){police(c,30,650,'normal');c.fillText(lignes[1],0,50)}
  c.restore();
}

/* ---------- 3. La feuille de suivi (méthode) ---------- */
const ETAPES=['On en parle','Je dessine','Je construis','On met en ligne'];
const COUPS=[[735,408,-.07,['Reçu']],[650,590,.08,['Bon pour accord']],[745,755,-.05,['Dessiné']],[700,998,.06,['Construit']],[725,1272,-.08,['En ligne']]];
class Suivi{
  constructor(){
    this.fond=toile();const c=this.fond.getContext('2d');c.fillStyle=c.strokeStyle='#f00';
    police(c,30,750,'extra-expanded');c.fillText('Studio bonsite',64,112);police(c,26,500,'condensed');c.textAlign='right';c.fillText('Exemplaire studio',L-64,112);c.textAlign='left';
    police(c,76,850,'ultra-expanded');if('letterSpacing' in c)c.letterSpacing='-3px';c.fillText('Suivi de votre site',58,244);
    c.lineWidth=2.5;
    for(let i=0;i<4;i++){const y=290+i*280;c.beginPath();c.moveTo(64,y);c.lineTo(L-64,y);c.stroke();
      c.globalAlpha=1;police(c,280,900,'ultra-expanded');c.fillText(i+1,46,y+236);
      if('letterSpacing' in c)c.letterSpacing='0px';police(c,34,650,'condensed');c.fillText(ETAPES[i],322,y+46);if('letterSpacing' in c)c.letterSpacing='-3px'}
    opaque(this.fond);this.toile=toile();this.c=this.toile.getContext('2d');this.coups=[0,0,0,0,0];this.dessine();
  }
  dessine(){const c=this.c;c.globalCompositeOperation='copy';c.drawImage(this.fond,0,0);
    this.coups.forEach((v,i)=>v&&frappe(c,...COUPS[i],i===1?.82:1.08));if(this.maj)this.maj()}
}

/* ---------- 4. L'annonce à languettes (questions) ---------- */
function annonce(){
  const t=toile(),c=t.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,L,H);c.globalCompositeOperation='lighter';c.fillStyle=c.strokeStyle='#f00';
  police(c,30,750,'extra-expanded');c.fillText('Studio bonsite',64,112);
  police(c,146,860,'ultra-expanded');if('letterSpacing' in c)c.letterSpacing='-6px';['Encore','une','question ?'].forEach((l,i)=>{let s=146;police(c,s,860,'ultra-expanded');const w=c.measureText(l).width;if(w>900)police(c,s*900/w,860,'ultra-expanded');c.fillText(l,54,318+i*142)});
  if('letterSpacing' in c)c.letterSpacing='0px';police(c,46,600,'normal');c.fillText('Prenez mon numéro.',62,716);
  c.fillStyle='#0f0';c.font=`400 50px ${STYLO}`;c.fillText("C'est moi qui décroche.",62,830);c.fillStyle='#f00';
  const y0=940,l=L/6;c.lineWidth=2.5;c.beginPath();c.moveTo(0,y0-14);c.lineTo(L,y0-14);c.stroke();
  for(let i=0;i<6;i++){c.save();c.translate(l*(i+.5),(y0+H)/2);c.rotate(-Math.PI/2);c.textAlign='center';police(c,60,830,'expanded');c.fillText('07 68 01 97 19',0,4);police(c,32,600,'condensed');c.fillText('Studio bonsite, Eliott',0,48);c.restore()}
  return t;
}

/* ---------- 5. Les trois formules : un croquis de l'étendue du site, le texte est en HTML par-dessus ---------- */
function formule(n,sans){                          // sans : pas de vignette (téléphone, place comptée)
  const t=toile(),c=t.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,L,H);c.globalCompositeOperation='lighter';c.fillStyle=c.strokeStyle='#f00';
  police(c,30,750,'extra-expanded');c.fillText('Studio bonsite',64,112);police(c,26,500,'condensed');c.textAlign='right';c.fillText('Formule '+['Vitrine','Pro','Boutique'][n],L-64,112);c.textAlign='left';
  c.lineWidth=3;c.strokeRect(26,133+26,L-52,H-133-52);c.lineWidth=5;
  const page=(x,y,l,h,f)=>{c.save();c.globalCompositeOperation='source-over';c.fillStyle='#000';c.fillRect(x,y,l,h);c.fillStyle=c.strokeStyle='#f00';c.strokeRect(x,y,l,h);c.fillRect(x,y,l,26);f&&f(x,y,l,h);c.restore()};
  const lignes=(x,y,l,n)=>{for(let i=0;i<n;i++)c.fillRect(x,y+i*24,l*(i===n-1?.6:1),8)};
  if(sans)return t;
  const y=1178,E=.68;
  c.save();c.translate(64,y);c.scale(E,E);c.translate(-64,-y);
  if(n===0)page(64,y,430,330,(x,y,l)=>{c.fillRect(x+30,y+60,l-60,110);lignes(x+30,y+200,l-160,4)});
  if(n===1){for(let i=3;i>=0;i--)page(64+i*150,y+i*0+ (i?36:0),i?300:430,i?258:330,(x,y,l)=>{c.fillRect(x+30,y+60,l-60,i?60:110);lignes(x+30,y+(i?146:200),l-(i?60:160),4)})}
  if(n===2){page(64,y,620,330,(x,y)=>{for(let i=0;i<8;i++){c.lineWidth=4;const a=x+32+(i%4)*142,b=y+58+(i>>2)*132;c.strokeRect(a,b,120,84);c.fillRect(a,b+96,70,9)}});
    c.lineWidth=11;c.lineCap=c.lineJoin='round';c.beginPath();c.moveTo(738,y+110);c.lineTo(778,y+110);c.lineTo(812,y+240);c.lineTo(930,y+240);c.lineTo(956,y+146);c.lineTo(789,y+146);c.stroke();for(const x of[832,912]){c.beginPath();c.arc(x,y+282,15,0,7);c.fill()}}
  c.restore();
  return t;
}

/* Copie imprimée du texte HTML d'une formule : pendant que le feuillet vole, c'est elle qu'on voit ; à l'arrêt, le vrai
   texte prend sa place, exactement au même endroit. Tout est mesuré dans la page, rien n'est recopié ici. */
function imprimeTexte(fond,el){
  const t=toile(),c=t.getContext('2d');c.drawImage(fond,0,0);const tr=el.style.transform;el.style.transform='none';
  const o=el.getBoundingClientRect(),s=L/o.width,X=v=>(v-o.left)*s,Y=v=>TALON+(v-o.top)*s;c.globalCompositeOperation='lighter';
  const largeurs=[[80,'condensed'],[93,'semi-condensed'],[106,'normal'],[118,'semi-expanded'],[137,'expanded']];
  for(const b of el.querySelectorAll('.bouton')){const r=b.getBoundingClientRect();c.fillStyle='#f00';c.fillRect(X(r.left),Y(r.top),r.width*s,r.height*s);c.save();c.globalCompositeOperation='destination-out';for(let y=r.top+6.5;y<r.bottom;y+=13){c.beginPath();c.arc(X(r.right),Y(y),4.3*s,0,7);c.fill()}c.restore()}
  for(const li of el.querySelectorAll('li')){const r=li.getBoundingClientRect(),e=parseFloat(getComputedStyle(li).fontSize);c.fillStyle='#f00';c.beginPath();c.arc(X(r.left+4.5),Y(r.top+e*.42+4.5),4.5*s,0,7);c.fill()}
  const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),g=document.createRange();
  while(w.nextNode()){const n=w.currentNode,pa=n.parentElement;if(pa.closest('.sr')||!n.data.trim())continue;const cs=getComputedStyle(pa),lignes=[];
    for(const m of n.data.matchAll(/\S+/g)){g.setStart(n,m.index);g.setEnd(n,m.index+m[0].length);const r=g.getBoundingClientRect(),d=lignes[lignes.length-1];if(d&&Math.abs(d.y-r.top)<3){d.t+=' '+m[0];d.x1=r.right}else lignes.push({t:m[0],x:r.left,x1:r.right,y:r.top})}
    const fs=parseFloat(cs.fontSize)*s,bleu=cs.color==='rgb(29, 42, 122)',bt=pa.closest('.bouton');c.save();c.font=cs.fontWeight+' '+fs+'px '+cs.fontFamily;if('fontStretch' in c){const v=parseFloat(cs.fontStretch);c.fontStretch=largeurs.find(([k])=>v<k)?.[1]||'ultra-expanded'}
    if('letterSpacing' in c)c.letterSpacing=(parseFloat(cs.letterSpacing)||0)*s+'px';if(bt)c.globalCompositeOperation='destination-out';c.fillStyle=bleu?'#f00':'#0f0';
    for(const l of lignes){const m=c.measureText(l.t);c.setTransform((l.x1-l.x)*s/m.width,0,0,1,X(l.x),Y(l.y)+m.fontBoundingBoxAscent);c.fillText(l.t,0,0)}c.restore()}
  el.style.transform=tr;c.globalCompositeOperation='destination-over';c.fillStyle='#000';c.fillRect(0,0,L,H);return t;
}

/* ---------- 6. Les réalisations, imprimées en paysage (carnet tourné d'un quart de tour) ---------- */
function projet(img,nom,mention,note){
  const t=toile(),c=t.getContext('2d');c.fillStyle='#F5F7F8';c.fillRect(0,0,L,H);
  c.setTransform(0,1,-1,0,L,0);                   // repère paysage : 1448 × 1024, souche à gauche
  c.fillStyle='#1D2A7A';c.save();c.translate(104,L-60);c.rotate(-Math.PI/2);police(c,30,750,'extra-expanded');c.fillText('Studio bonsite',0,0);c.textAlign='right';police(c,26,500,'condensed');c.fillText('Souche',L-120,0);c.restore();
  const x=166,l=1256,y=36,h=593,r=Math.max(l/img.width,h/img.height),sw=l/r,sh=h/r;
  c.drawImage(img,(img.width-sw)/2,0,sw,sh,x,y,l,h);
  police(c,168,880,'ultra-expanded');if('letterSpacing' in c)c.letterSpacing='-7px';c.fillText(nom,x-8,812);if('letterSpacing' in c)c.letterSpacing='0px';
  police(c,40,560,'normal');c.fillText(note,x+4,908);
  if(mention){c.save();c.translate(1206,908);c.rotate(-.09);c.strokeStyle=c.fillStyle='#B3182A';c.globalAlpha=.94;c.lineWidth=9;c.strokeRect(-180,-52,360,104);c.lineWidth=3;c.strokeRect(-191,-63,382,126);c.textAlign='center';police(c,44,850,'extra-expanded');c.fillText(mention,0,16);c.restore()}
  c.setTransform(1,0,0,1,0,0);return t;
}
window.ENCRE={L,H,TALON,Bon,Suivi,annonce,formule,imprimeTexte,projet,COUPS,TAMPON,police,symbole};
})();
