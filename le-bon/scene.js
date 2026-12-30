/* La scène 3D : une table, un carnet à souche, ses feuillets, un stylo, un tampon, le mot BON.
   Unités : une feuille mesure 1 de large. La table est le plan z = 0, la caméra regarde d'en haut. */
window.creerScene=function(canvas,opts){
'use strict';
const T=THREE,{mobile}=opts;
const COUL={canari:'#F6D93F',rose:'#F5B3C4',papier:'#F5F7F8',table:'#E4E8F2',carbone:'#1D2A7A',stylo:'#12163A',tampon:'#B3182A'};
const HF=(1448-133)/1024,HS=133/1024,EP=.1,PI=Math.PI;       // hauteur de feuille, de souche, épaisseur du bloc

/* Ombres : on élargit l'échantillonnage de three (5 prises) à 12, plus doux et sans bruit visible */
if(!creerScene.ombre){creerScene.ombre=1;
  const k='shadowmap_pars_fragment',src=T.ShaderChunk[k],m=src.match(/shadow = \(\s*texture\( shadowMap[\s\S]*?\) \* 0\.2;/);
  /* quatre prises au bord du disque d'abord : si elles sont d'accord (pleine lumière ou pleine ombre), on s'arrête là */
  const N=mobile?6:8,pr=(a,b)=>'for(int i='+a+';i<'+b+';i++) shadow+=texture(shadowMap,vec3(shadowCoord.xy+vogelDiskSample(i,'+N+',phi)*radius,shadowCoord.z));';
  if(m)T.ShaderChunk[k]=src.replace(m[0],'shadow=0.; '+pr(N-4,N)+' if(shadow<.001||shadow>3.999) shadow*=.25; else { '+pr(0,N-4)+' shadow/='+N+'.; }')}

const R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
R.toneMapping=T.NoToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.setClearColor(COUL.canari);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1.6,.5,40);

/* Lumière : une surface à plat ressort exactement à sa couleur (soleil + ambiance = pi) */
const DIR=new T.Vector3(-.52,.5,.8).normalize(),AMB=1.36;
const soleil=new T.DirectionalLight(0xffffff,(PI-AMB)/DIR.z);soleil.castShadow=true;soleil.shadow.mapSize.setScalar(1024);soleil.shadow.bias=-.002;soleil.shadow.normalBias=.011;
const amb=new T.HemisphereLight(0xffffff,0xf3d9d2,AMB);amb.position.set(0,0,1);scene.add(soleil,soleil.target,amb);
/* Reflets de studio, générés une seule fois, pour le vernis et le métal */
let ENV;
(function(){const s=new T.Scene();s.background=new T.Color('#9a8f88');for(const[x,y,z,w,h,i]of[[-3,3,5,3,3,7],[4,1,4,1,5,4],[0,-4,3,6,1,2.5],[0,5,1,6,2,3],[-5,-1,1,2,4,1.5]]){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(i,i,i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)}
  const g=new T.PMREMGenerator(R);ENV=g.fromScene(s,.02,.1,50).texture;g.dispose()})();

const U={temps:{value:0},vent:{value:new T.Vector4(9,9,0,0)}};
function texture(c,srgb){const t=new T.CanvasTexture(c);t.anisotropy=Math.min(mobile?2:4,R.capabilities.getMaxAnisotropy());if(srgb)t.colorSpace=T.SRGBColorSpace;return t}

/* Matière mate dont l'ombre est teintée : dorée sur le canari, framboise sur le rose, lavande sur le blanc.
   Le soleil compense la teinte, si bien que la couleur à plat reste exacte. */
const TEINTE={canari:new T.Vector3(1.42,.98,.35),rose:new T.Vector3(1.3,.88,1.02),papier:new T.Vector3(.97,.96,1.14)};
function mat(couleur,teinte,o={}){const m=new T.MeshLambertMaterial({color:couleur,...o});m.teinte={value:teinte};
  m.ombrer=s=>{s.uniforms.uTeinte=m.teinte;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTeinte;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=uTeinte; reflectedLight.directDiffuse*=('+PI.toFixed(5)+'-'+AMB+'*uTeinte)/'+(PI-AMB).toFixed(5)+';')};
  m.onBeforeCompile=m.ombrer;return m}

/* ---------- Le papier ---------- */
const GLSL_PAPIER=`
uniform float uRayon,uAngle,uDecolle,uMax,uVague,uTemps,uEp,uPlie; uniform vec4 uOnde,uSouffle;
varying vec2 vQ; varying float vCote;
// Courbe à longueur conservée : plate, puis arc de rayon uRayon jusqu'à l'angle uMax, puis tangente.
vec3 feuille(vec2 q){
  vec2 u=vec2(cos(uAngle),sin(uAngle)), v=vec2(-u.y,u.x);
  float d=dot(q,u)-uDecolle, w=dot(q,v), z=0., l=d;
  if(d>0.){ float a=min(d/uRayon,uMax); l=uRayon*sin(a)+(d-a*uRayon)*cos(a); z=uRayon*(1.-cos(a))+(d-a*uRayon)*sin(a); }
  vec3 p=vec3(v*w+u*(l+uDecolle),z);
  float libre=smoothstep(0.,.55,-q.y);
  p.z+=uVague*libre*(.55+.45*sin(q.x*4.2+q.y*3.1+uTemps*1.1)*cos(q.y*4.6-uTemps*.7));
  p.z+=uPlie*pow(max(0.,-q.y)/1.284,2.);                                  // galbe d'ensemble
  float o=length(q-uOnde.xy)-uOnde.z; p.z+=uOnde.w*exp(-o*o*90.)*step(.001,uOnde.z);   // onde du coup de tampon
  vec2 s=q-uSouffle.xy; p.z+=uSouffle.z*exp(-dot(s,s)*7.)*libre;             // souffle de la souris
  return p;
}
void papier(out vec3 P,out vec3 N,vec3 pos,vec3 nor){
  vec2 q=pos.xy; float e=.004; vec3 P0=feuille(q),Tx=normalize(feuille(q+vec2(e,0.))-P0),Ty=normalize(feuille(q+vec2(0.,e))-P0),M=normalize(cross(Tx,Ty));
  N=normalize(Tx*nor.x+Ty*nor.y+M*nor.z); P=P0+M*pos.z*uEp; vQ=q; vCote=nor.z;
}`;
const GLSL_TROUS=`
  // perforations : 26 trous sur la largeur ; une fois arrachée, il reste des demi-lunes et des fibres
  { vec2 t=vec2((fract(vQ.x*26.)-.5)/26.,vQ.y); if(length(t)<.0088) discard;
    float fibre=fract(sin(floor(vQ.x*520.)*12.98)*43758.5); if(uArrache>.5 && vQ.y<=.0005 && vQ.y>-.0045*fibre) discard; }`;
const geoFeuille=(x0,x1,y0,y1,sx,sy)=>{const g=new T.BoxGeometry(x1-x0,y1-y0,1,sx,sy,1);g.translate((x0+x1)/2,(y0+y1)/2,0);return g};
const fin=mobile?.7:1,GF=geoFeuille(-.5,.5,-HF,0,Math.round(34*fin),Math.round(52*fin)),GS=geoFeuille(-.5,.5,0,HS,2,2);
const noir=texture(Object.assign(document.createElement('canvas'),{width:4,height:4}));
function fabriqueFeuille(couleur,copie,geo=GF){
  const teinte=couleur===COUL.rose?TEINTE.rose:couleur===COUL.canari?TEINTE.canari:TEINTE.papier;
  const u={uRayon:{value:.16},uAngle:{value:-.88},uDecolle:{value:9},uMax:{value:2.75},uVague:{value:0},uTemps:U.temps,uEp:{value:.0042},uPlie:{value:0},uOnde:{value:new T.Vector4()},uSouffle:{value:new T.Vector4()},
    uEncre:{value:noir},uPhoto:{value:noir},uPhotoOn:{value:0},uCopie:{value:copie},uArrache:{value:0},uTrans:{value:.42},
    uImprime:{value:new T.Color(COUL.carbone)},uCarbone:{value:new T.Color('#2A3BA6')},uStylo:{value:new T.Color(COUL.stylo)},uTampon:{value:new T.Color(COUL.tampon)}};
  const m=mat(couleur,teinte);
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);m.ombrer(s);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+GLSL_PAPIER)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal,posPapier;papier(posPapier,objectNormal,position,normal);').replace('#include <begin_vertex>','vec3 transformed=posPapier;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vQ;varying float vCote;uniform sampler2D uEncre,uPhoto;uniform float uPhotoOn,uCopie,uArrache,uTrans;uniform vec3 uImprime,uCarbone,uStylo,uTampon;`)
      .replace('#include <map_fragment>',GLSL_TROUS+`
  vec2 uvE=vec2(vQ.x+.5,(vQ.y+${HF.toFixed(5)})/${(HF+HS).toFixed(5)});
  float face=step(.5,vCote), dos=step(.5,-vCote);
  float grain=fract(sin(dot(floor(uvE*vec2(900.,1270.)),vec2(12.98,78.23)))*43758.5);
  vec2 g2=floor(uvE*vec2(60.,85.)); float nuage=fract(sin(dot(g2,vec2(41.3,17.7)))*9137.3);
  diffuseColor.rgb*=1.-.03*grain;
  if(uPhotoOn>.5) diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uPhoto,uvE).rgb*(1.-.05*grain),face);
  else {
    vec3 enc=texture2D(uEncre,uvE).rgb*(face+dos*.16);                 // au dos, l'encre se devine à travers
    float carbone=uCopie*smoothstep(.12,.85,enc.g*(.7+.5*grain));       // la copie prend un peu moins bien
    diffuseColor.rgb=mix(diffuseColor.rgb,uImprime,min(1.,enc.r*1.04));
    diffuseColor.rgb=mix(diffuseColor.rgb,uCopie>0.?uCarbone:uStylo,uCopie>0.?carbone*.86:enc.g);
    float prise=smoothstep(.0,.3,grain+.72-.35*nuage);
    diffuseColor.rgb=mix(diffuseColor.rgb,uTampon,min(1.,enc.b*prise*1.02));
  }
  diffuseColor.rgb*=1.-.05*dos;`)
      // papier translucide : la lumière qui vient de derrière traverse la feuille
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  { float tr=max(0.,-dot(normal,directionalLights[0].direction)); reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*RECIPROCAL_PI*tr*uTrans; }`)};
  const d=new T.MeshDepthMaterial();
  d.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+GLSL_PAPIER).replace('#include <begin_vertex>','vec3 transformed,nP;papier(transformed,nP,position,normal);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying float vCote;uniform float uArrache;').replace('#include <map_fragment>',GLSL_TROUS)};
  const o=new T.Mesh(geo,m);o.customDepthMaterial=d;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.u=u;return o;
}

/* ---------- La table et le grand papier qui se déroule ---------- */
const GLSL_FRONT=`uniform vec3 uFront;`;                       // direction (xy) et position du rouleau
const matTable=mat(COUL.canari,TEINTE.canari.clone());
const grainTable=s=>{s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vMonde;').replace('#include <map_fragment>',`
  { vec2 g=floor(vMonde.xy*420.); diffuseColor.rgb*=1.-.022*fract(sin(dot(g,vec2(12.98,78.23)))*43758.5); }`);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMonde;').replace('#include <project_vertex>','#include <project_vertex>\nvMonde=(modelMatrix*vec4(transformed,1.)).xyz;')};
matTable.onBeforeCompile=s=>{matTable.ombrer(s);grainTable(s)};
const table=new T.Mesh(new T.PlaneGeometry(40,30),matTable);table.receiveShadow=true;scene.add(table);
const RR=mobile?.15:.2,LONG=16,uR={uF:{value:-9},uRR:{value:RR}};
const VR=`uniform float uF,uRR; varying float vS;
void rouleau(out vec3 P,out vec3 N,vec3 q){ float s=q.x-uF; vS=s; if(s<=0.){P=vec3(q.xy,.002);N=vec3(0.,0.,1.);return;}
  float t=min(s,uRR*7.6), a=t/uRR, r=uRR*(1.-.022*a); P=vec3(uF+r*sin(a),q.y,.002+uRR-r*cos(a)); N=vec3(-sin(a),0.,cos(a)); }`;
const geoRouleau=(function(){const n=70,g=new T.BufferGeometry(),p=[],ix=[];for(let i=0;i<=n;i++){p.push(i,-7,0,i,7,0);if(i<n){const a=i*2;ix.push(a,a+2,a+1,a+1,a+2,a+3)}}g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3===2?1:0),3));g.setIndex(ix);return g})();
/* les 70 rangs de points se resserrent sur l'enroulement : le reste de la feuille est plat */
const VR2=VR.replace('float s=q.x-uF;','float k=q.x; q.x=k<1.?-20.:uF+(k-1.)/69.*uRR*7.6; float s=q.x-uF;');
const matRouleau=mat(COUL.rose,TEINTE.rose.clone(),{side:2});
matRouleau.onBeforeCompile=s=>{Object.assign(s.uniforms,uR);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VR2+'\n').replace('#include <beginnormal_vertex>','vec3 objectNormal,posR;rouleau(posR,objectNormal,position);').replace('#include <begin_vertex>','vec3 transformed=posR;')
  ;matRouleau.ombrer(s);grainTable(s);s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  { float tr=max(0.,-dot(normal,directionalLights[0].direction)); reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*RECIPROCAL_PI*tr*.35; }`)};
const profR=new T.MeshDepthMaterial({side:2});profR.onBeforeCompile=s=>{Object.assign(s.uniforms,uR);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VR2).replace('#include <begin_vertex>','vec3 transformed,nR;rouleau(transformed,nR,position);')};
const rouleau=new T.Mesh(geoRouleau,matRouleau);rouleau.customDepthMaterial=profR;rouleau.castShadow=rouleau.receiveShadow=true;rouleau.frustumCulled=false;scene.add(rouleau);

/* ---------- Le mot BON ---------- */
const uFront={uFront:{value:new T.Vector3(1,0,-99)}};
function formes(cmds){const p=new T.ShapePath();for(const[k,...a]of cmds){if(k==='M')p.moveTo(...a);else if(k==='L')p.lineTo(...a);else if(k==='Q')p.quadraticCurveTo(...a);else if(k==='C')p.bezierCurveTo(...a);else if(k==='Z'&&p.currentPath)p.currentPath.closePath()}
  // le plus grand contour est la lettre, les autres sont ses contreformes
  const s=p.subPaths.map(q=>({q,a:Math.abs(T.ShapeUtils.area(q.getPoints(12)))})).sort((a,b)=>b.a-a.a);const f=new T.Shape();f.curves=s[0].q.curves;f.holes=s.slice(1).map(x=>x.q);return[f]}
const matMot=mat(COUL.carbone,new T.Vector3(1,.95,1.15));
const coupe=s=>{Object.assign(s.uniforms,uFront);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vTable;').replace('#include <project_vertex>','#include <project_vertex>\nvTable=(modelMatrix*vec4(transformed,1.)).xy;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTable;'+GLSL_FRONT).replace('#include <map_fragment>',`if(dot(vTable,uFront.xy)<uFront.z) discard;
  { float g=fract(sin(dot(floor(vTable*300.),vec2(12.98,78.23)))*43758.5); diffuseColor.rgb*=.94+.1*g; }`)};
matMot.onBeforeCompile=s=>{matMot.ombrer(s);coupe(s)};const profMot=new T.MeshDepthMaterial();profMot.onBeforeCompile=coupe;
const mot=new T.Group(),jeu=window.LETTRES_BON[opts.portrait?'etroit':'large'],lettres=jeu.lettres.map(l=>{
  const g=new T.ExtrudeGeometry(formes(l.t),{depth:.03,bevelEnabled:true,bevelThickness:.006,bevelSize:.005,bevelSegments:2,curveSegments:mobile?16:28});
  g.translate(-l.x0-l.l/2,-.5,0);const m=new T.Mesh(g,matMot);m.customDepthMaterial=profMot;m.castShadow=m.receiveShadow=true;m.base=l.x+l.x0+l.l/2-jeu.largeur/2;m.position.x=m.base;m.l=l.l;mot.add(m);return m});
scene.add(mot);

/* ---------- Le carnet ---------- */
const carnet=new T.Group(),corps=new T.Group();corps.position.y=(HF-HS)/2;carnet.add(corps);scene.add(carnet);
{ // bloc de feuilles : 8 paquets légèrement décalés, tranche rayée blanc, rose, jaune
  const n=8,g=new T.BoxGeometry(.996,HF+HS-.004,EP/n*.97),m=mat('#fff',TEINTE.papier);
  m.onBeforeCompile=s=>{m.ombrer(s);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vZ;varying float vC;varying vec2 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 pz=instanceMatrix*vec4(position,1.);vZ=pz.z;vP=pz.xy;vC=abs(normal.z);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vZ;varying float vC;varying vec2 vP;').replace('#include <map_fragment>',`
    float f=vZ/.0042, i=mod(floor(f),3.); vec3 t=i<.5?vec3(.93,.95,.96):i<1.5?vec3(.91,.45,.55):vec3(.92,.69,.05);
    t*=mix(.72,1.,smoothstep(.0,.35,fract(f)))*(.93+.07*sin(floor(f)*7.+vP.x*9.+vP.y*7.)); diffuseColor.rgb=mix(t,vec3(.91,.93,.94),vC);`)};
  const b=new T.InstancedMesh(g,m,n),o=new T.Object3D();for(let i=0;i<n;i++){const r=k=>Math.sin(i*12.9*k+k)*1;o.position.set(r(1)*.0035,-(HF-HS)/2+r(2)*.0035,EP/n*(i+.5));o.rotation.z=r(3)*.0022;o.updateMatrix();b.setMatrixAt(i,o.matrix)}
  b.castShadow=b.receiveShadow=true;b.frustumCulled=false;corps.add(b);
}
function boiteRonde(l,h,e,r,b=.006){const s=new T.Shape(),x=l/2-b,y=h/2-b;r=Math.max(.001,r-b);s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
  const g=new T.ExtrudeGeometry(s,{depth:e-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:8});g.translate(0,0,b);return g}
/* dos toilé + deux agrafes */
const toileT=(function(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,128,128);for(let i=0;i<64;i++)for(let j=0;j<64;j++){const v=(i+j)%2?150+Math.random()*50:70+Math.random()*50;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(i*2,j*2,2,2)}const t=texture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5,5);return t})();
{ const m=new T.MeshStandardMaterial({color:COUL.carbone,roughness:.8,bumpMap:toileT,bumpScale:.8,envMapIntensity:.25});
  const g=boiteRonde(1.012,.078,EP+.046,.004,.008),d=new T.Mesh(g,m);d.position.set(0,HS-.036,-.004);d.castShadow=d.receiveShadow=true;corps.add(d);
  const fer=new T.MeshStandardMaterial({color:'#d9dce2',metalness:1,roughness:.24}),z=EP+.0455;
  const cb=new T.CatmullRomCurve3([[-.062,0,-.02],[-.062,0,-.004],[-.056,0,.004],[-.03,0,.0045],[.03,0,.0045],[.056,0,.004],[.062,0,-.004],[.062,0,-.02]].map(p=>new T.Vector3(...p)));
  const ga=new T.TubeGeometry(cb,40,.0052,8);for(const x of[-.27,.27]){const a=new T.Mesh(ga,fer);a.position.set(x,HS-.034,z);a.rotation.z=x>0?.03:-.02;a.castShadow=true;corps.add(a)} }
/* couverture : carton teinté dans la masse, charnière sur le dos du carnet */
const couv=(function(){const c=document.createElement('canvas');c.width=768;c.height=1086;const x=c.getContext('2d');x.fillStyle=COUL.carbone;x.fillRect(0,0,768,1086);x.fillStyle=COUL.canari;
  ENCRE.symbole(x,384-190,170,400);ENCRE.police(x,92,850,'ultra-expanded');x.textAlign='center';if('letterSpacing' in x)x.letterSpacing='-3px';x.fillText('Studio',384,790);x.fillText('bonsite',384,884);
  const m=new T.MeshStandardMaterial({color:COUL.carbone,roughness:.7,envMapIntensity:.3}),f=new T.MeshStandardMaterial({map:texture(c,1),roughness:.7,envMapIntensity:.3});
  const g=boiteRonde(1.008,HF+HS+.004,.014,.02,.003),o=new T.Mesh(g,m),h=new T.Mesh(new T.PlaneGeometry(.99,(HF+HS)*.99),f);h.position.z=.0143;h.receiveShadow=true;o.add(h);
  // au dos, le symbole seul : c'est lui qu'on voit quand le carnet culbute
  const c2=document.createElement('canvas');c2.width=768;c2.height=1086;const y=c2.getContext('2d');y.fillStyle=COUL.carbone;y.fillRect(0,0,768,1086);y.fillStyle=COUL.canari;ENCRE.symbole(y,124,268,550);
  const h2=new T.Mesh(h.geometry,new T.MeshStandardMaterial({map:texture(c2,1),roughness:.7,envMapIntensity:.3}));h2.rotation.y=PI;h2.position.z=-.0004;h2.receiveShadow=true;o.add(h2);o.castShadow=o.receiveShadow=true;corps.add(o);return o})();
const dosCarton=new T.Mesh(boiteRonde(1.006,HF+HS+.004,.012,.015,.003),mat('#c9ccd6',TEINTE.papier));dosCarton.position.set(0,-(HF-HS)/2,-.0125);dosCarton.castShadow=dosCarton.receiveShadow=true;corps.add(dosCarton);

/* la liasse : jaune dessous, rose, blanc dessus ; chaque feuillet a son talon, qui reste */
const liasse=[[COUL.canari,1,.0045],[COUL.rose,1,.0100],[COUL.papier,0,.0155]].map(([c,k,z])=>{const f=fabriqueFeuille(c,k),t=fabriqueFeuille(c,k,GS);t.u.uEncre=f.u.uEncre;f.z0=t.position.z=EP+z;corps.add(t);scene.add(f);f.talon=t;f.matrixAutoUpdate=false;return f});
const [fJaune,fRose,fBlanc]=liasse;
/* feuillets photo (réalisations) : même papier, autre impression */
const photos=[0,1,2].map(i=>{const f=fabriqueFeuille(COUL.papier,0),t=fabriqueFeuille(COUL.papier,0,GS);t.u.uPhoto=f.u.uPhoto;f.u.uPhotoOn.value=t.u.uPhotoOn.value=1;f.z0=t.position.z=EP+.0345-i*.0055;corps.add(t);scene.add(f);f.talon=t;f.matrixAutoUpdate=false;return f});
/* accueil : deux feuillets déjà détachés, où des sites sont imprimés. On voit d'emblée ce qui se commande ici. */
const sites=[1,2].map(i=>{const f=fabriqueFeuille(COUL.papier,0),g=new T.Group();f.u.uPhoto=photos[i].u.uPhoto;f.u.uPhotoOn.value=1;f.u.uArrache.value=1;f.u.uTrans.value=.3;f.position.set(0,HF/2,0);g.add(f);g.f=f;scene.add(g);return g});
/* annonce : le bas est découpé en six languettes indépendantes */
const YL=-(940-133)/1024,haut=fabriqueFeuille(COUL.papier,0,geoFeuille(-.5,.5,YL,0,20,24)),langues=[0,1,2,3,4,5].map(i=>{const x=-.5+i/6;return fabriqueFeuille(COUL.papier,0,geoFeuille(x+.0035,x+1/6-.0035,-HF,YL,4,22))});
const annonce=new T.Group();[haut,...langues].forEach(f=>{f.position.z=EP+.0155;annonce.add(f);f.u.uAngle.value=-PI/2;f.u.uEncre=haut.u.uEncre});corps.add(annonce);

/* ---------- Le stylo ---------- */
const verni=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.2,envMapIntensity:.95,...o});
const tour=(pts,m,n=mobile?24:40)=>{const o=new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),n),m);o.castShadow=true;o.receiveShadow=true;return o};
const stylo=new T.Group();{const metal=new T.MeshStandardMaterial({color:'#e2e4ea',metalness:1,roughness:.2});
  const b=new T.Group();b.add(tour([[0,0],[.004,.004],[.0055,.02],[.013,.05],[.022,.085],[.024,.09]],metal));
  b.add(tour([[.024,.09],[.034,.16],[.037,.3],[.037,.34]],verni(COUL.canari)),tour([[.037,.34],[.0395,.343],[.0395,.36],[.037,.363]],metal),tour([[.037,.363],[.038,.7],[.035,.9],[.031,.92],[0,.92]],verni(COUL.carbone)),tour([[.014,.915],[.014,.965],[.011,.975],[0,.976]],metal));
  const cl=new T.Mesh(boiteRonde(.016,.27,.008,.006,.002),metal);cl.position.set(0,.76,.043);cl.castShadow=true;b.add(cl);b.rotation.x=0;stylo.add(b);stylo.b=b;scene.add(stylo)}

/* ---------- Le tampon : poignée en bois tourné verni, semelle en caoutchouc ---------- */
const boisT=(function(){const c=document.createElement('canvas');c.width=256;c.height=512;const x=c.getContext('2d');x.fillStyle='#b86a34';x.fillRect(0,0,256,512);
  for(let i=0;i<170;i++){const X=Math.random()*256,a=.05+Math.random()*.16;x.strokeStyle=Math.random()<.55?`rgba(84,34,10,${a})`:`rgba(246,186,112,${a})`;x.lineWidth=.6+Math.random()*3.4;x.beginPath();x.moveTo(X,0);const k=Math.random()*14;x.bezierCurveTo(X+k,170,X-k,340,X+k*.4,512);x.stroke()}
  const t=texture(c,1);t.wrapS=t.wrapT=T.RepeatWrapping;return t})();
const tampon=new T.Group();{const bois=new T.MeshStandardMaterial({map:boisT,roughness:.24,envMapIntensity:.95}),laiton=new T.MeshStandardMaterial({color:'#e7b659',metalness:1,roughness:.22});
  const g=new T.Mesh(boiteRonde(.45,.17,.026,.008,.003),new T.MeshStandardMaterial({color:'#7e1420',roughness:.75,envMapIntensity:.3}));
  const s=new T.Mesh(boiteRonde(.49,.205,.075,.022,.012),new T.MeshStandardMaterial({map:boisT.clone(),roughness:.24,envMapIntensity:.95}));s.material.map.repeat.set(1.2,2.6);s.material.map.rotation=PI/2;s.position.z=.024;
  const p=tour([[.0,0],[.062,0],[.066,.012],[.058,.028],[.046,.04],[.034,.075],[.032,.13],[.038,.18],[.058,.235],[.078,.285],[.088,.335],[.086,.385],[.072,.425],[.046,.452],[.018,.462],[0,.463]],bois),a=tour([[.06,.0],[.0665,.003],[.0665,.017],[.06,.02]],laiton);
  p.rotation.x=a.rotation.x=PI/2;p.position.z=.098;a.position.z=.122;a.scale.setScalar(.86);
  for(const m of[g,s])m.castShadow=m.receiveShadow=true;tampon.add(g,s,p,a);scene.add(tampon)}

/* ---------- Application de l'état ---------- */
const v1=new T.Vector3(),v2=new T.Vector3(),M=new T.Matrix4(),M2=new T.Matrix4(),q1=new T.Quaternion(),e1=new T.Euler(),un=new T.Vector3(1,1,1);
let larg=1,haut_=1,demi=1;                                 // demi = demi-largeur visible au niveau de la cible
function taille(l,h,dpr){larg=l;haut_=h;R.setPixelRatio(dpr);R.setSize(l,h,false);cam.aspect=l/h;cam.updateProjectionMatrix()}
/* Place un feuillet : attaché au carnet (libre=0) ou à sa propre pose */
function poseFeuille(f,s){
  M.copy(corps.matrixWorld);e1.set(s.rx||0,s.ry||0,s.rz||0);q1.setFromEuler(e1);v1.set(s.x||0,(s.y||0)-(HF/2),f.z0+(s.z||0));
  M2.compose(v1,q1,un);f.matrix.multiplyMatrices(M,M2);M2.makeTranslation(0,HF/2,0);f.matrix.multiply(M2);f.matrixWorldNeedsUpdate=true;
  const u=f.u;u.uDecolle.value=s.d??9;u.uRayon.value=s.r??.16;u.uAngle.value=s.a??-.88;u.uMax.value=s.m??2.75;u.uVague.value=s.v||0;u.uPlie.value=s.p||0;u.uArrache.value=f.talon.u.uArrache.value=s.arr?1:0;
}
const nomCoul=c=>c===COUL.canari?'canari':c===COUL.rose?'rose':'papier';
function rendre(S){
  // caméra : ch = hauteur visible au niveau de la cible, ct = inclinaison
  const d=S.ch/(2*Math.tan(cam.fov*PI/360));v1.set(Math.sin(S.ca)*Math.sin(S.ct),-Math.cos(S.ca)*Math.sin(S.ct),Math.cos(S.ct)).multiplyScalar(d);
  cam.position.set(S.cx,S.cy,S.cz).add(v1);cam.up.set(Math.sin(-S.ca),Math.cos(S.ca),0);cam.lookAt(S.cx,S.cy,S.cz);cam.updateMatrixWorld();
  demi=S.ch*cam.aspect/2;
  const portee=Math.max(demi,S.ch/2)*1.3+.35;soleil.target.position.set(S.cx,S.cy,0);soleil.position.copy(DIR).multiplyScalar(8).add(soleil.target.position);
  const o=soleil.shadow.camera;if(Math.abs(o.right-portee)>.01){o.left=o.bottom=-portee;o.right=o.top=portee;o.near=1;o.far=14;o.updateProjectionMatrix()}
  soleil.shadow.radius=(S.flou||.03)/(2*portee)*soleil.shadow.mapSize.x;
  // sol
  matTable.color.set(S.sol);matTable.teinte.value.copy(TEINTE[nomCoul(S.sol)]);R.setClearColor(S.sol);const roule=S.rp>0&&S.rp<1;rouleau.visible=roule;
  if(roule){matRouleau.color.set(S.solB);matRouleau.teinte.value.copy(TEINTE[nomCoul(S.solB)]);const lim=demi*1.25+S.ch*.7+.6;S.front=(S.rp*2-1)*lim;uR.uF.value=S.front;rouleau.rotation.z=S.rd;rouleau.position.set(S.cx,S.cy,0);
    /* le mot disparaît sous le papier déroulé ; au pied de page (motSur), il est au contraire imprimé dessus */
    const c=Math.cos(S.rd),s=Math.sin(S.rd),g=S.motSur?-1:1;uFront.uFront.value.set(g*c,g*s,g*(S.front+S.cx*c+S.cy*s))}
  else uFront.uFront.value.z=-99;
  // mot
  mot.visible=S.mot>0;if(mot.visible){const e=S.motE||demi*2*.966/jeu.largeur;mot.scale.set(e,e*(S.motH||1),1);mot.position.set(S.motX||0,S.motY,0);
    lettres.forEach((l,i)=>{const p=S.lettres[i];l.position.z=p.z;l.rotation.set(p.rx||0,p.ry||0,p.rz||0)})}
  // carnet
  carnet.visible=S.kv>0;carnet.position.set(S.kx,S.ky,S.kz+.03);carnet.rotation.set(S.krx,S.kry,S.krz,'ZXY');carnet.scale.setScalar(S.ks);
  const a=S.couv*2*PI,dd=(EP/2+.012+(1-S.couv)*.02)*Math.cos(a/2),L=-(HF+HS)/2;couv.rotation.x=-a;couv.position.set(0,HS+.004+L*Math.cos(a)+dd*Math.sin(a),EP/2+.012*(1-S.couv)-.004-L*Math.sin(a)+dd*Math.cos(a)-(S.couv>.5?.01:0));
  carnet.updateMatrixWorld(true);
  // feuillets
  const jeuL=S.jeu;liasse.forEach((f,i)=>{const s=[S.J,S.O,S.B][i];f.visible=carnet.visible&&jeuL!=='photo'&&jeuL!=='annonce'&&!s.cache||jeuL==='photo'&&i===2&&S.sousPhoto;if(f.visible)poseFeuille(f,s);f.talon.visible=jeuL==='formule'?i===(S.talon??1):true;f.u.uCopie.value=f.talon.u.uCopie.value=jeuL==='formule'||i===2?0:1});
  sites.forEach((g,i)=>{const s=S.V[i];g.visible=!!s&&!s.cache;if(!g.visible)return;g.position.set(s.x,s.y,s.z);g.rotation.set(s.rx,s.ry,s.rz,'ZXY');g.scale.setScalar(s.e);const u=g.f.u;u.uDecolle.value=s.d;u.uRayon.value=s.r;u.uAngle.value=s.a;u.uMax.value=s.m;u.uVague.value=s.v;u.uPlie.value=s.p});
  photos.forEach((f,i)=>{const s=S.P[i];f.visible=jeuL==='photo'&&!s.cache;f.talon.visible=jeuL==='photo';if(f.visible)poseFeuille(f,s)});
  annonce.visible=jeuL==='annonce';if(annonce.visible)langues.forEach((f,i)=>{const s=S.L[i];f.u.uDecolle.value=-YL+.02+(1-Math.min(1,s))*.42;f.u.uRayon.value=.13;f.u.uMax.value=.35+s*1.5;f.u.uVague.value=.012});
  // stylo, tampon
  stylo.visible=S.sv>0;if(stylo.visible){stylo.position.set(S.sx,S.sy,S.sz);stylo.rotation.set(S.srx,S.sry,S.srz,'ZYX');stylo.b.rotation.y=S.sro||0}
  tampon.visible=S.tv>0;if(tampon.visible){tampon.position.set(S.tx,S.ty,S.tz);tampon.rotation.set(S.trx,S.try_||0,S.trz,'ZXY');const k=S.tec||0;tampon.scale.set(S.ts*(1+k*.05),S.ts*(1+k*.05),S.ts*(1-k*.12))}
  U.temps.value=S.temps;
  R.render(scene,cam);
}
/* Outils pour l'interface */
function versEcran(x,y,z,out={}){v2.set(x,y,z).project(cam);out.x=(v2.x*.5+.5)*larg;out.y=(-v2.y*.5+.5)*haut_;return out}
const rc=new T.Raycaster(),pl=new T.Plane(new T.Vector3(0,0,1),0);
function versTable(px,py,z=0){rc.setFromCamera({x:px/larg*2-1,y:1-py/haut_*2},cam);pl.constant=-z;return rc.ray.intersectPlane(pl,new T.Vector3())}
/* Silhouette du carnet à l'écran (enveloppe convexe) : le texte HTML est « imprimé sur la table », il doit donc
   disparaître derrière le carnet quand celui-ci passe devant. */
const coins=[];for(const x of[-.505,.505])for(const y of[-HF-.003,HS+.004])for(const z of[-.014,EP+.045])coins.push(new T.Vector3(x,y,z));
function silhouette(){if(!carnet.visible)return[];const p=[];for(const c of coins){v1.copy(c).applyMatrix4(corps.matrixWorld);const q=versEcran(v1.x,v1.y,v1.z);p.push([q.x,q.y])}
  if(couv.visible)for(const x of[-.504,.504])for(const y of[-(HF+HS)/2,(HF+HS)/2]){v1.set(x,y,0).applyMatrix4(couv.matrixWorld);const q=versEcran(v1.x,v1.y,v1.z);p.push([q.x,q.y])}
  p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const tour2=l=>{const h=[];for(const q of l){while(h.length>1){const a=h[h.length-2],b=h[h.length-1];if((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])<=0)h.pop();else break}h.push(q)}h.pop();return h};
  return tour2(p).concat(tour2(p.slice().reverse()))}
/* Un objet passe-t-il sous la barre de navigation ? (h = hauteur de la barre en px) */
function sousBarre(h){const t=[];if(stylo.visible)for(const y of[0,.3,.6,.97])t.push(v1.set(0,y,0).applyMatrix4(stylo.matrixWorld).clone());if(tampon.visible)for(const z of[0,.55])t.push(v1.set(0,0,z).applyMatrix4(tampon.matrixWorld).clone());
  return t.some(v=>{const q=versEcran(v.x,v.y,v.z);return q.x>-20&&q.x<larg+20&&q.y>-40&&q.y<h})}
/* px de l'encre -> monde, sur un feuillet supposé plat à cet endroit */
function encreVersMonde(f,x,y,z=0){const p=new T.Vector3(x/1024-.5,(133-y)/1024,z);return p.applyMatrix4(f.matrixWorld)}
function souffle(x,y,force){ // la souris soulève le papier là où elle passe
  for(const f of[...liasse,...photos,...sites.map(g=>g.f),haut,...langues]){if(!f.visible||!f.parent.visible)continue;v2.set(x,y,0);M.copy(f.matrixWorld).invert();v2.applyMatrix4(M);f.u.uSouffle.value.set(v2.x,v2.y,force,0)}}
/* N'envoie à la carte graphique que la bande modifiée, pas la feuille entière */
const bandeT=document.createElement('canvas');bandeT.width=1024;bandeT.height=16;const bandeC=bandeT.getContext('2d',{willReadFrequently:true});
function envoieBande(t,toile,a,b){const h=b-a,H=toile.height,tx=R.properties.get(t).__webglTexture;if(!tx||h>H*.6||t.version!==R.properties.get(t).__version)return false;
  if(bandeT.height!==h)bandeT.height=h;bandeC.globalCompositeOperation='copy';bandeC.drawImage(toile,0,a,1024,h,0,0,1024,h);
  const gl=R.getContext(),P=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ALIGNMENT],av=P.map(k=>gl.getParameter(k));
  R.state.activeTexture(gl.TEXTURE0);R.state.bindTexture(gl.TEXTURE_2D,tx);gl.pixelStorei(P[0],true);gl.pixelStorei(P[1],false);gl.pixelStorei(P[2],4);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,H-b,gl.RGBA,gl.UNSIGNED_BYTE,bandeT);gl.generateMipmap(gl.TEXTURE_2D);P.forEach((k,i)=>gl.pixelStorei(k,av[i]));return true}
const lies=new Map();
function encreDe(doc){let t=lies.get(doc);if(!t){t=texture(doc.toile||doc);lies.set(doc,t);if(doc.toile)doc.maj=(a,b)=>{if(b===undefined||!envoieBande(t,doc.toile,a,b))t.needsUpdate=true;api.sale=true}}return t}
function encre(f,doc){const t=encreDe(doc);if(f.u.uEncre.value!==t)f.u.uEncre.value=t}
const texteChange=doc=>{const t=lies.get(doc);if(t)t.needsUpdate=true};
/* envoie d'avance toutes les textures à la carte graphique, pour ne pas saccader au premier passage */
function prepare(docs){docs.forEach(d=>R.initTexture(encreDe(d)));photos.forEach(f=>f.u.uPhoto.value&&R.initTexture(f.u.uPhoto.value));scene.traverse(o=>{if(o.material&&o.material.map)R.initTexture(o.material.map)});
  const caches=[];scene.traverse(o=>{if(!o.visible){caches.push(o);o.visible=true}});R.render(scene,cam);caches.forEach(o=>o.visible=false)}
/* passe un document à la carte graphique tout de suite (compile au passage ce qu'il faut pour le dessiner) */
function chauffe(doc){const t=encreDe(doc);t.needsUpdate=true;R.initTexture(t)}
/* choisit la finesse d'après le temps réel d'un rendu sur cette machine (cible en ms) */
function finesse(dpr,cible){const gl=R.getContext(),px=new Uint8Array(4),t=[];for(let i=0;i<12;i++){const a=performance.now();R.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);t.push(performance.now()-a)}
  const m=t.slice(3).sort((a,b)=>a-b)[2];api.cout=m;return m<=cible?dpr:Math.max(1,Math.round(dpr*Math.sqrt(cible/m)*8)/8)}
scene.traverse(o=>{const m=o.material;if(m&&m.envMapIntensity>0&&m.isMeshStandardMaterial)m.envMap=ENV});
/* Ordre de dessin : ce qui est devant d'abord, la table en dernier. Les pixels cachés ne sont pas calculés. */
[stylo,tampon].forEach(g=>g.traverse(o=>o.renderOrder=-9));photos.forEach((f,i)=>f.renderOrder=f.talon.renderOrder=-8+i);annonce.traverse(o=>o.renderOrder=-6);[fBlanc,fRose,fJaune].forEach((f,i)=>f.renderOrder=f.talon.renderOrder=-5+i);mot.traverse(o=>o.renderOrder=3);sites.forEach((g,i)=>g.f.renderOrder=4+i);rouleau.renderOrder=8;table.renderOrder=9;
const api={R,scene,cam,taille,rendre,versEcran,versTable,encreVersMonde,souffle,encre,prepare,chauffe,finesse,texte:texteChange,texture,liasse,fJaune,fRose,fBlanc,photos,sites,silhouette,sousBarre,haut,stylo,tampon,carnet,corps,mot,lettres,HF,HS,EP,COUL,RR,get demi(){return demi},sale:true};
return api;
};
