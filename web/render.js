// Rendu WebGL 2 : ciel, terrain, instances préparées par Blood, ombres portées et halo.
const LAND = 641, CARD = 12, WATER = -0.7;
// Places dans l'image et numéros de modèles : donnés par Blood (`g_layout`) au chargement.
let HEADER, STRIDE, MODELS, FIRST_COUNT, STOCK, PLAYER, POSE, FAR_SUN, TALLY, RESERVES, EXTRA, PUFF, GUN, GRASS, BEACON, ATMO, ITEM_CAP;
// Familles de modèles : feuillage, petits et grands repères de carte, véhicules.
let LEAFY, LINES, MACHINES, VEHICLES;
function readLayout(v) {
  [HEADER, STRIDE, MODELS, FIRST_COUNT, STOCK, PLAYER, POSE, FAR_SUN, TALLY, RESERVES, EXTRA, PUFF, GUN, GRASS, BEACON, ATMO, ITEM_CAP] = v;
  const flags = Array.from(v.subarray(v.length - MODELS));
  [LEAFY, LINES, MACHINES, VEHICLES] = [1, 2, 4, 8].map((bit) => flags.flatMap((f, id) => (f & bit ? [id] : [])));
}

const COMMON = `#version 300 es
precision highp float; precision highp sampler2DShadow;
const float WL=-.7;
// Ciel et lumière de l'image, remplis par game/atmosphere.blood (même ordre, même sens).
// Puis les lumières de game/lights.blood : leur nombre, les lampes proches et le faisceau des phares.
layout(std140) uniform Sky{ vec4 key,keyc,sunv,moonv,horizon,middle,zenith,halo,ambu,ambd,envu,envd,cloudd,cloudl,cloudg,fall,litv,lamps[32],beam,beamc,beamd; };
#define SUN key.xyz
#define SUNC keyc.rgb
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 air(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(horizon.rgb,middle.rgb,1.-exp(-h*5.5));
  c=mix(c,zenith.rgb,1.-exp(-h*1.5));
  float s=max(dot(d,sunv.xyz),0.);
  return c+halo.rgb*(pow(s,6.)*.16+pow(s,40.)*.22); }
vec3 sky(vec3 d){ return air(d)+mix(vec3(1.,.42,.12),vec3(1.,.85,.6),smoothstep(0.,.35,sunv.y))*smoothstep(.9994,.9998,dot(d,sunv.xyz))*14.*sunv.w; }
uniform float wet;
// Brume plus dense au ras du sol. Sous l'eau, tout se fond vite dans le bleu.
vec3 haze(vec3 c,vec3 d,float dist){
  if(wet>.5) return mix(c*vec3(.42,.80,.92),mix(vec3(.015,.10,.16),vec3(.10,.42,.50),clamp(d.y*.8+.35,0.,1.))*keyc.w,1.-exp(-dist*.045));
  float density=middle.w*.72+middle.w*.28*smoothstep(.003,.009,middle.w);
  float k=1.-exp(-pow(dist*density,1.35)*(1.-.55*clamp(d.y*3.,0.,1.)));
  k=mix(k,1.,smoothstep(600.,870.,dist));
  return mix(c,air(normalize(vec3(d.x,abs(d.y)*.4+.04,d.z))),k); }
`;
const SHADE = `
uniform highp sampler2DShadow shadow,shadow2; uniform mat4 sun,sun2; uniform vec3 eye;
uniform sampler2D surf,bump;
float tap(sampler2DShadow m,vec3 s,float bias){
  float r=0.; for(int i=0;i<9;i++){ vec2 o=vec2(i%3,i/3)-1.; r+=texture(m,vec3(s.xy+o*1.15/float(SHADOW),s.z-bias)); } return r/9.; }
float lit(vec3 p,vec3 n){
  if(keyc.r==0.) return 1.;
  vec3 s=(sun*vec4(p+n*.03,1.)).xyz*.5+.5,t=(sun2*vec4(p+n*.16,1.)).xyz*.5+.5;
  vec2 e=abs(s.xy-.5),g=abs(t.xy-.5); float a=smoothstep(.42,.49,max(e.x,e.y)),b=smoothstep(.40,.49,max(g.x,g.y));
  float r=1.;
  if(b<1.&&a>0.) r=mix(tap(shadow2,t,.0009),1.,b);
  if(a<1.) r=mix(tap(shadow,s,.0004),r,a);
  return r; }
vec3 around(vec3 r,float rough){
  float k=.08+rough*.7; vec3 up=mix(air(normalize(vec3(r.x,max(r.y,.02),r.z))),envu.rgb,rough*.8);
  return mix(envd.rgb,up,smoothstep(-k,k,r.y)); }
// Éclairage physique : diffus, reflet du soleil (GGX) et reflet du ciel.
vec3 shade(vec3 base,float rough,float metal,vec3 n,vec3 v,float sh,float ao){
  float nl=max(dot(n,SUN),0.),nv=max(dot(n,v),.03); vec3 h=normalize(SUN+v); float nh=max(dot(n,h),0.);
  vec3 f0=mix(vec3(.04),base,metal),dif=base*(1.-metal);
  float a=max(rough*rough,.006),a2=a*a,q=nh*nh*(a2-1.)+1.;
  float D=a2/(q*q),V=.25/((nl*(1.-a*.5)+a*.5)*(nv*(1.-a*.5)+a*.5)+.0001);
  vec3 F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);
  vec3 c=(dif+min(D*V,60.)*F)*SUNC*nl*sh;
  vec3 amb=mix(ambd.rgb,ambu.rgb,n.y*.5+.5);
  vec4 k=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float w=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y; vec2 ab=vec2(-1.04,1.04)*w+k.zw;
  return c+dif*amb*ao+around(reflect(-v,n),rough)*(f0*ab.x+ab.y)*mix(ao,1.,.25); }
// Lampes et phares : lumière ponctuelle sans ombre, fondue jusqu'au bout de sa portée.
vec3 lamplight(vec3 p,vec3 n,vec3 base,float metal){
  vec3 sum=vec3(0);
  // Borne fixe : avec une borne venue de l'uniforme, le shader est moitié plus lent, même sans lampe.
  for(int i=0;i<16;i++){ if(i>=int(litv.x)) break; vec3 l=lamps[2*i].xyz-p; float q=dot(l,l)/(lamps[2*i].w*lamps[2*i].w); if(q>=1.) continue;
    sum+=lamps[2*i+1].rgb*max(dot(n,normalize(l))*.8+.2,0.)*(1.-q)*(1.-q)/(1.+q*9.); }
  if(beamc.w>0.){ vec3 l=beam.xyz-p; float q=dot(l,l)/(beam.w*beam.w);
    if(q<1.){ vec3 L=normalize(l); sum+=beamc.rgb*smoothstep(beamd.w,beamd.w+.16,dot(-L,beamd.xyz))*max(dot(n,L)*.7+.3,0.)*(1.-q)*(1.-q)/(1.+q*3.); } }
  return sum*base*(1.-.6*metal); }
vec3 weights(vec3 n){ vec3 w=pow(abs(n),vec3(5.)); return w/(w.x+w.y+w.z); }
vec4 tri(sampler2D t,vec3 p,vec3 w){ return texture(t,p.zy)*w.x+texture(t,p.xz)*w.y+texture(t,p.xy)*w.z; }
// Relief fin projeté sur trois plans : pentes de la roche (rg) ou de la terre (ba).
vec3 rocky(vec3 p,vec3 n,vec3 w,float k){
  vec2 x=texture(bump,p.zy).rg-.5,y=texture(bump,p.xz).rg-.5,z=texture(bump,p.xy).rg-.5;
  return normalize(n+k*(vec3(0.,x.y,x.x)*w.x+vec3(y.x,0.,y.y)*w.y+vec3(z.x,z.y,0.)*w.z)); }
`;
const WATER_VS = COMMON + `
layout(location=0) in vec3 p; uniform mat4 vp; uniform float time; out vec3 P; out float D;
void main(){ D=WL-p.y; P=vec3(p.x,WL+.05*sin(p.x*.35+time*1.3)+.05*sin(p.z*.42+time*1.1),p.z); gl_Position=vp*vec4(P,1); }`;
const WATER_FS = COMMON + SHADE + `
in vec3 P; in float D; uniform float time; out vec4 o;
void main(){ if(D<-.12) discard;
  vec3 v=eye-P; float d=length(v); v/=d; float fine=exp(-d*.018);
  vec2 q=P.xz;
  // Deux houles de relief qui se croisent, à trois échelles.
  vec2 g=(texture(bump,q*.031+time*.006).ba-.5)*.9+(texture(bump,q*.047-time*.008).ba-.5)*.8;
  g+=fine*((texture(bump,q*.13+vec2(time*.022,0)).ba-.5)*.8+(texture(bump,q*.19-vec2(0,time*.027)).ba-.5)*.7);
  float h=texture(surf,q*.06+time*.008).r;
  // Pluie : un rond par case d'eau, qui s'élargit et s'efface.
  if(envu.w>0.){ vec2 a=q*1.4,id=floor(a); float t=fract(time*1.3+hash(id));
    vec2 o2=fract(a)-.5-(vec2(hash(id+3.),hash(id+9.))-.5)*.4; float l=length(o2),x=l-t*.45;
    g+=o2/max(l,.01)*sin(x*42.)*smoothstep(.09,0.,abs(x))*(1.-t)*envu.w*fine*1.7; }
  vec3 n=normalize(vec3(g.x*(.35+.5*fine),1.,g.y*(.35+.5*fine)));
  if(wet>.5){ float s=pow(max(dot(-v,SUN),0.),6.); o=vec4(mix(vec3(.10,.45,.55),vec3(.75,1.,.95),.35*h+s*.6)*keyc.w,.55); return; }
  float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);
  vec3 deep=mix(vec3(.11,.46,.44),vec3(.010,.085,.15),smoothstep(0.,6.5,D));
  vec3 r=reflect(-v,n); r.y=abs(r.y); float sh=lit(P,vec3(0,1,0));
  vec3 c=mix(deep*(.55+.75*sh)*keyc.w,air(r),fr)+SUNC*(pow(max(dot(r,SUN),0.),900.)*9.+pow(max(dot(r,SUN),0.),90.)*.25)*sh;
  c+=lamplight(P,n,vec3(.10,.17,.19),0.);
  float lace=texture(surf,q*.35+vec2(time*.012,-time*.009)).a;
  float edge=smoothstep(.75,.0,D+.5*h-.2),foam=edge*smoothstep(.55*edge+.05,.0,lace-.35*edge)+smoothstep(.16,.02,D)*.6;
  c=mix(c,vec3(.92,.95,.93)*(.45+.95*sh)*keyc.w,clamp(foam,0.,1.)*.8);
  o=vec4(haze(c,-v,d),clamp(mix(.30,.97,smoothstep(0.,3.6,D))+fr*.5+foam*.5,0.,1.)*smoothstep(-.12,.02,D)); }`;
const SKY_FS = COMMON + `
in vec2 uv; uniform vec3 f,r,u; uniform float time; uniform sampler2D surf; out vec4 o;
// L'image de travail n'a que 5 ou 6 bits de mantisse : ce tramage évite des bandes dans les dégradés du ciel.
vec3 grain(vec3 c){ vec2 p=gl_FragCoord.xy; return c+exp2(floor(log2(max(c,vec3(1e-4))))-vec3(6,6,5))*vec3(hash(p),hash(p+37.),hash(p+71.)); }
float cloud(vec2 q){ return texture(surf,q*.045+time*.0005).r*.62+texture(surf,q*.13+time*.0011).r*.27+texture(surf,q*.41-time*.0009).r*.11; }
// Étoiles fixes, et la lune avec ses mers et son halo.
vec3 night(vec3 c,vec3 d){
  if(horizon.w>0.&&d.y>0.){ vec2 q=d.xz/(d.y+.6)*130.,id=floor(q); float h=hash(id);
    if(h>.952){ vec2 at=id+.5+(vec2(hash(id+19.),hash(id+43.))-.5)*.6; float px=length(fwidth(q))*.8,k=(h-.952)/.048;
      c+=mix(vec3(.65,.75,1.),vec3(1.,.9,.75),hash(id+7.))*smoothstep(px+.05,0.,length(q-at))*(.12+1.5*k*k*k)*horizon.w*smoothstep(0.,.18,d.y); } }
  if(moonv.w>0.){ float m=dot(d,moonv.xyz); vec3 X=normalize(cross(moonv.xyz,vec3(0,1,0))),Y=cross(X,moonv.xyz);
    vec2 k=vec2(dot(d,X),dot(d,Y))/.024; float l=length(k),disc=smoothstep(1.,.92,l)*step(0.,m);
    if(disc>0.){ vec3 n=vec3(k,sqrt(max(0.,1.-l*l))); float lit=smoothstep(-.15,.4,dot(n,normalize(vec3(-.65,.25,.7))));
      c=mix(c,vec3(.78,.83,.95)*(.35+1.1*texture(surf,k*.19+.37).r)*(.08+1.15*lit),disc*moonv.w); }
    c+=vec3(.22,.30,.50)*(pow(max(m,0.),900.)*.22+pow(max(m,0.),50.)*.035)*moonv.w; }
  return c; }
void main(){ vec2 q=uv*2.-1.; vec3 d=normalize(f+r*q.x+u*q.y); vec3 c=sky(d);
  if(wet>.5){ o=vec4(grain(haze(vec3(0),d,400.)),1); return; }
  c=night(c,d);
  // Une géante à anneaux, voilée par l'atmosphère.
  vec3 P=normalize(vec3(-.72,.40,-.50)); float R=.125; vec3 X=normalize(cross(P,vec3(.25,1.,.1))),Y=cross(X,P);
  vec2 k=vec2(dot(d,X),dot(d,Y)); float front=step(0.,dot(d,P)); float l=length(k);
  vec2 e=vec2(k.x,k.y*4.2)*1.36; float ring=length(e);
  float band=smoothstep(.235,.245,ring)*smoothstep(.37,.355,ring)*(.45+.55*texture(surf,vec2(ring*2.3,.31)).b)*front;
  float disc=smoothstep(R,R-.002,l)*front*(1.-fall.y); vec3 n=vec3(k/R,sqrt(max(0.,1.-l*l/(R*R))));
  float sh=clamp(dot(n,normalize(vec3(.75,.35,.45))),0.,1.);
  float swirl=texture(surf,vec2(k.x*1.1+.2*texture(surf,k*3.).r,k.y*5.)).r;
  vec3 pc=mix(vec3(.72,.55,.44),vec3(.97,.90,.80),smoothstep(.3,.7,swirl));
  c=mix(c,c*.72+pc*(.02+.75*sh)*.62*ambu.w,disc);
  float hid=disc*step(0.,k.y); c+=vec3(.95,.88,.78)*band*.26*ambu.w*(1.-hid)*(1.-fall.y);
  // Nuages : épaisseur, face éclairée côté soleil, base grise.
  if(d.y>.015){ vec2 s=d.xz/(d.y+.09); float a=cloud(s*1.5),b=cloud(s*1.5+SUN.xz*.22);
    float m=smoothstep(.50-zenith.w,.66-zenith.w,a),t=clamp((a-b)*7.+.55,0.,1.);
    vec3 cc=mix(cloudd.rgb,cloudl.rgb,t)+cloudg.rgb*pow(max(dot(d,sunv.xyz),0.),12.)*.5*(1.-m);
    c=mix(c,mix(cc,air(d),.25),m*smoothstep(.015,.20,d.y)*.92); }
  o=vec4(grain(c),1); }`;
const LAND_VS = COMMON + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 ab; uniform mat4 vp; out vec3 P,N; out vec2 B;
void main(){ P=p; N=n; B=ab; gl_Position=vp*vec4(p,1); }`;
const LAND_FS = COMMON + SHADE + `
in vec3 P,N; in vec2 B; uniform vec3 cursor; uniform float time; out vec4 o;
void main(){ vec3 n=normalize(N); vec3 v=eye-P; float d=length(v); v/=d; float fine=exp(-d*.035);
  vec4 big=texture(surf,P.xz*.013),mid=texture(surf,P.xz*.083),small=texture(surf,P.xz*.46+.3);
  float a=big.r,b=mid.r,c=small.r,grain=mix(.5,texture(surf,P.xz*1.3).g,fine);
  // Climat : désert ou forêt sur un axe, neige ou marais sur l'autre.
  vec2 k=clamp(B+(b-.5)*.8*step(.02,abs(B)),-1.,1.);
  float sand=smoothstep(.25,.55,k.x),wood=smoothstep(.25,.6,-k.x),snow=smoothstep(.25,.50,k.y),mud=smoothstep(.25,.6,-k.y);
  vec3 lawn=mix(vec3(.070,.100,.027),vec3(.160,.155,.050),smoothstep(.35,.65,a*.6+b*.4));
  vec3 soil=mix(vec3(.17,.115,.070),vec3(.29,.21,.135),c);
  lawn=mix(lawn,vec3(.045,.085,.022),wood); soil=mix(soil,vec3(.055,.040,.024)*(.7+.7*c),wood);
  lawn=mix(lawn,vec3(.095,.100,.036),mud); soil=mix(soil,vec3(.070,.055,.036)*(.7+.7*c),mud);
  float bare=smoothstep(.50,.60,b*.6+a*.25+c*.15+.03*wood);
  vec3 g=mix(lawn*(.55+.9*grain)*(.7+.6*c),soil*(.75+.5*grain),bare);
  float rough=.95,rel=.55+.35*bare;
  // Sable : rides poussées par le vent. Neige : douce, bleutée dans les creux.
  float wave=P.x*.9+P.z*.35+6.*b,rip=sin(wave*3.2)*(1.-smoothstep(12.,60.,d));
  g=mix(g,mix(vec3(.42,.275,.145),vec3(.56,.395,.225),a*.6+c*.4)*(.88+.24*grain),sand); rel=mix(rel,.22,sand);
  g=mix(g,vec3(.62,.67,.74)*(.86+.20*c),snow); rel=mix(rel,.16,snow); rough=mix(rough,.55+.25*grain,snow);
  float beach=smoothstep(.05,-.30,P.y+.5*(b-.5))*(1.-mud*.7)*(1.-snow); g=mix(g,vec3(.56,.46,.31)*(.82+.32*grain),beach); rel=mix(rel,.2,beach);
  vec2 e=(texture(bump,P.xz*.31).ba-.5)*fine+(texture(bump,P.xz*.06).ba-.5)*.7;
  vec3 m=normalize(n+vec3(e.x,0.,e.y)*rel*1.5+vec3(.9,0.,.35)*cos(wave*3.2)*.10*sand*step(.001,abs(rip)));
  // Falaises : strates, cailloux et fissures.
  float cliff=smoothstep(.86,.72,n.y+.16*(c-.5)+.10*(b-.5));
  if(cliff>0.){ vec3 w=weights(n); vec4 r1=tri(surf,P*.10,w),r2=tri(surf,P*.43,w); float layer=texture(surf,vec2(P.y*.055+.05*a,.37+.02*r1.r)).r;
    vec3 rock=mix(vec3(.17,.145,.125),vec3(.40,.345,.285),clamp(layer*.75+r1.r*.45-.1,0.,1.))*(.62+.65*r2.r)*(.86+.14*smoothstep(.0,.10,r1.a));
    rock=mix(rock,rock*vec3(1.75,1.05,.62),sand); rock=mix(rock,rock*vec3(.80,.86,.98),snow);
    rock=mix(rock,lawn*1.1,smoothstep(.45,.75,n.y+.5*(r2.r-.5))*.5*(1.-sand)*(1.-snow)); rock=mix(rock,vec3(.62,.67,.74),snow*smoothstep(.42,.60,m.y+.4*(c-.5)));
    g=mix(g,rock,cliff); m=normalize(mix(m,normalize(rocky(P*.10,n,w,1.5)+rocky(P*.43,n,w,1.1*fine)),cliff)); rough=mix(rough,.85,cliff); }
  float moist=max(smoothstep(WL+.45,WL+.02,P.y),ambd.w*.65*(1.-snow));
  if(P.y<WL){ float t1=texture(surf,P.xz*.10+time*.010).a,t2=texture(surf,P.xz*.10-time*.009+.4).a; g*=.60+1.6*pow(1.-min(abs(t1+t2)*.9,1.),4.)*exp(P.y*.12); }
  else { g*=mix(1.,.52,moist); rough=mix(rough,.35,moist*.8); }
  vec3 col=shade(g,rough,0.,m,v,lit(P,n),.72+.28*smoothstep(.2,.6,c))+lamplight(P,m,g,0.);
  if(cursor.z>0.){ vec2 q=abs(fract(P.xz)-.5); float w=fwidth(P.x)+fwidth(P.z);
    float line=smoothstep(.5-.012-w*.7,.5,max(q.x,q.y)); float near=smoothstep(11.,2.,length(P.xz-cursor.xy-.5));
    float edge=step(abs(P.y),.02); col+=vec3(.55,.75,.65)*line*near*.45*edge; }
  o=vec4(haze(col,-v,d),1); }`;
// Placement commun au rendu et aux ombres : rotation, véhicules, vent, cartes de feuillage.
const PLACE_VS = `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 mu;
layout(location=3) in vec4 ps; layout(location=4) in vec4 cs; layout(location=5) in vec4 ce;
uniform mat4 vp,pose; uniform float time;
vec2 spun(vec2 v,float a){ return mat2(cos(a),sin(a),-sin(a),cos(a))*v; }
// Même rotation rigide pour la géométrie, les normales et les ombres.
vec3 vehicle(vec3 a, float point){
  if(mu.x>=32. && ce.w>=8.){
    vec3 hub=point*vec3(p.x>0.?.95:-.93,.43,sign(p.z)*.80);
    a-=hub;
    a.xy=spun(a.xy,(fract(ce.w)-.5)*6.2831853);
    if(p.x>0.) a.xz=spun(a.xz,(floor(ce.w)-64.)*.01);
    a+=hub;
  }
  a.xy=spun(a.xy,cs.z);
  a.zy=spun(a.zy,cs.w);
  return a;
}
vec3 place(vec3 a){
  // Rotor d'éolienne : tour complet autour de l'axe avant, à la hauteur cs.w.
  // Au-delà de 6,5, la pièce s'aplatit avant de tourner : un objet dressé en enseigne.
  if(ce.w>6.5 && ce.w<7.5) a.y*=.25;
  if(ce.w>5.5 && ce.w<7.5) a.yz=spun(a.yz-vec2(cs.w,0),cs.z)+vec2(cs.w,0);
  // Même inclinaison pour la carrosserie et son ombre portée.
  else if(ce.w>4.5) a=vehicle(a,1.);
  vec3 q=vec3(cs.x*a.x-cs.y*a.z,a.y,cs.y*a.x+cs.x*a.z)*ps.w;
  if(ce.w>.5&&ce.w<1.5){
    // Plante : le tronc ploie lentement, les feuilles frémissent.
    float s=min(q.y*q.y*.004,.22); if(mu.x>11.5&&mu.x<12.5) s+=min(q.y*q.y*.10,.05+.02*min(q.y,4.));
    if(mu.x<12.6&&mu.x>4.5) q.xz+=s*vec2(sin(time*1.6+ps.x*.35+ps.z*.2+p.y*.6),cos(time*1.25+ps.z*.4+p.x*.8)); }
  return q; }
`;
const OBJ_VS = COMMON + PLACE_VS + `
out vec3 P,N,L,M,C; out vec3 T; flat out vec4 K;
void main(){ vec3 m=n; bool car=ce.w>4.5; vec4 k=cs;
  // Véhicule : tangage et roulis.
  if(ce.w>5.5 && ce.w<7.5){ if(ce.w>6.5) m.y*=4.; m.yz=spun(m.yz,cs.z); k.zw=vec2(1); }
  else if(car){ m=vehicle(n,0.); k.zw=vec2(1); }
  P=(pose*vec4(ps.xyz+place(p),1)).xyz; N=mat3(pose)*vec3(cs.x*m.x-cs.y*m.z,m.y,cs.y*m.x+cs.x*m.z);
  float material=mod(mu.x,32.);
  L=p; M=n; C=ce.rgb; T=vec3(mu.y,0.,ps.w); if(material>16.5) T.xy=vec2(mod(mu.y,2.),step(2.,mu.y));
  if(mu.x==12.||mu.x==16.) T.xy=vec2(floor(mu.y)*.001,fract(mu.y));
  K=vec4(material,k.z,k.w,car?0.:ce.w); gl_Position=vp*vec4(P,1); }`;
// Deux variantes : `CARDS` pour les cartes de feuillage découpées, l'autre pour les matières pleines. Sans `discard`,
// la carte graphique écarte d'elle-même les surfaces cachées avant de les calculer.
const OBJ_FS = COMMON + SHADE + `
in vec3 P,N,L,M,C; in vec3 T; flat in vec4 K; uniform float time,soft,belt; uniform sampler2D leafs; out vec4 o;
// Anticrénelage des motifs dans le repère de la pièce.
float stroke(float dist,float width,float px){ return 1.-smoothstep(width-px,width+px,abs(dist)); }
vec3 dashboard(vec2 uv,float power){
  vec2 p=uv*vec2(2.,1.),px=max(fwidth(p)*.65,vec2(.002));
  vec3 cyan=vec3(.11,1.35,1.28),amber=vec3(2.,.87,.15);
  vec2 q=p-vec2(.48,.49);
  float r=length(q),aa=max(px.x,px.y);
  float arc=stroke(r-.31,.034,aa)*smoothstep(-.28,-.24,q.y);
  float angle=atan(q.x,q.y+.00001);
  float ticks=stroke(r-.23,.028,aa)*smoothstep(.2,.8,cos(angle*20.));
  float level=.54+.24*clamp(power,0.,1.)+.09*sin(time*1.7);
  float gauge=arc*mix(.18,1.,1.-smoothstep(-aa,aa,angle-(level-.5)*4.7));
  vec2 grid=abs(fract(p*vec2(12.,10.))-.5);
  float lines=(1.-smoothstep(.01,.08,min(grid.x,grid.y)))*.07;
  float row=floor(p.y*6.);
  float bar=stroke(fract(p.y*6.)-.5,.24,min(.25,px.y*6.))*step(1.,row)*step(row,4.);
  float x=p.x-1.;
  bar*=smoothstep(-px.x,px.x,x)*(1.-smoothstep(.86-px.x,.86+px.x,x));
  float fill=.48+.22*sin(row*4.+time*.85)+power*.12;
  vec3 color=cyan*(lines+gauge+ticks*.48)+amber*stroke(r,.065,aa);
  color+=mix(cyan,amber,step(3.5,row))*bar*mix(.13,1.,1.-smoothstep(fill-px.x,fill+px.x,x));
  return mix(color,cyan*.18,smoothstep(.04,.18,aa))*(.67+.55*power);
}
void main(){ vec3 n=normalize(N),v=eye-P; float d=length(v); v/=d; int m=int(K.x+.5);
#ifndef CARDS
  if(soft>.5){ float nv=max(dot(n,v),0.),t=texture(surf,P.xy*.21+P.z*.13).r; vec3 c=C*(SUNC*.26*(.5+.5*dot(n,SUN))+vec3(.38,.44,.50)*keyc.w)*(.75+.5*t); o=vec4(haze(c,-v,d),K.z*1.15*smoothstep(.10,1.05,nv*nv*.95+(t-.5)*1.5)); return; }
#endif
  vec3 b=C,e=vec3(0); float rough=.5,metal=0.,alpha=1.,ao=1.,sh=-1.; bool plant=K.w>.5&&K.w<1.5;
#ifdef CARDS
    // Feuillage : découpe adoucie par l'anticrénelage, lumière qui traverse les feuilles.
    vec4 t=texture(leafs,T.xy); vec2 q=T.xy*1024.; float lod=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));
    float cut=t.a*(1.+lod*.32); alpha=clamp((cut-.5)/max(fwidth(cut),.05)+.5,0.,1.); if(alpha<.02) discard;
    bool needle=T.x>.5&&T.y<.5; float big=texture(surf,P.xz*.05).r;
    b=C*(.40+1.15*t.r)*mix(vec3(1.),vec3(1.45,1.12,.55),t.b*.55*(.4+big)); 
    if(T.x>.5&&T.y>.5){
      float height=smoothstep(.51,.91,T.y);
      b*=mix(vec3(.30,.39,.29),vec3(1.13,1.10,.88),height);
      b*=mix(vec3(.76,.97,1.),vec3(1.18,1.,.75),smoothstep(.34,.67,big));
    }
    if(T.x<.5&&T.y<.5){
      // Teintes des jeunes pousses, plus chaudes à la cime et sur les bords éclairés.
      float tip=smoothstep(.36,.86,t.r*.72+.28*n.y);
      b*=mix(vec3(.64,.81,.82),vec3(1.23,1.12,.79),tip);
    }
    if(needle){ float s=smoothstep(.52,.72,t.r*.62+big*.35+.22*n.y); b=mix(b,vec3(.62,.68,.76),s*.85); }
    ao=mix(.42,1.,smoothstep(-.4,.9,n.y))*(.55+.5*t.r); sh=lit(P,n*2.);
    float back=pow(max(dot(-v,SUN),0.),3.),wrap=clamp(dot(n,SUN)*.6+.4,0.,1.);
    vec3 c=b*SUNC*sh*wrap*.95+b*vec3(1.10,1.15,.50)*SUNC*sh*t.g*(.14+.34*back)+b*mix(ambd.rgb*vec3(.96,1.0233,.9375),ambu.rgb*vec3(1.,.9667,.925),n.y*.5+.5)*ao;
    c+=around(reflect(-v,n),.6)*.025*ao+lamplight(P,n,b,0.);
    if(K.w>1.5) c=C;
    o=vec4(haze(c,-v,d),alpha); }
#else
  vec3 w=weights(M),q=L*T.z; vec4 s=tri(surf,q*.55,w); float fine=exp(-d*.05),wear=T.x*step(.5,1.-abs(T.x-1.)),dirt=smoothstep(.40,.72,s.r)*(.35+.65*smoothstep(1.3,.0,L.y));
  bool painted=m==0||m==6||m==8||m==1;
  if(m==0){ b=C*(.86+.22*s.r); rough=.34+.22*s.r; }
  else if(m==1){ b=vec3(.040,.043,.047)*(.75+.6*s.r); rough=.48+.2*s.g; }
  else if(m==2){ float t=texture(surf,q.xz*.6+vec2(q.y,time*.10)).r; b=vec3(.05,.02,.01); e=vec3(1.,.30+.25*t,.05)*(K.y*(1.3+4.2*t*t+.4*sin(time*9.+P.x*3.))+.02); }
  else if(m==3){ b=vec3(.023,.026,.031)*(.8+.5*s.r); rough=.78; }
  else if(m==17||m==18){
    // Lames articulées, bord renforcé et flèches dans le sens de défilement.
    // 18 : convoyeur rapide, deux fois plus vite, à doubles chevrons clairs.
    bool quick=m==18; float x=T.x-time*belt*(quick?2.:1.),y=abs(T.y-.5),px=max(fwidth(x),.001),py=max(fwidth(y),.001);
    float seam=fract(x*4.+.5)-.5;
    float joint=stroke(seam,.048,px*3.);
    float edge=smoothstep(.40-py,.40+py,y);
    float arrow=stroke(fract(x+y*.36+.5)-.5,.034,px+py*.36)*(1.-smoothstep(.19,.21,y));
    if(quick) arrow=max(arrow,stroke(fract(x+y*.36+.66)-.5,.034,px+py*.36)*(1.-smoothstep(.19,.21,y)));
    float trim=stroke(y-.435,.012,py);
    b=mix(vec3(.049,.057,.066),vec3(.018,.021,.024),edge)*(.78+.46*s.r);
    b=mix(b,quick?vec3(.16,.55,.85):vec3(.68,.42,.09),(.67*arrow+.51*trim)*fine);
    b*=1.-.73*joint*fine;
    rough=.65+.22*joint;
    vec3 along=dFdx(P)*dFdx(T.x)+dFdy(P)*dFdy(T.x);
    n=normalize(n-along/max(length(along),.000001)*sign(seam)*stroke(abs(seam)-.07,.031,px*3.)*.36*fine);
  }
  else if(m==16){ b=vec3(.004,.012,.017); e=dashboard(T.xy,K.y); rough=.19; }
  else if(m==4){ b=vec3(.50,.51,.52)*(.82+.3*s.b); metal=1.; rough=.26+.26*s.b*(.6+.8*s.r); b=mix(b,vec3(.13,.085,.055),dirt*.45); metal-=dirt*.5; rough+=dirt*.25; }
  else if(m==5){ vec3 z=vec3(q.x*.9,q.y*.28,q.z*.9); vec4 t=tri(surf,z,w); vec2 r=vec2(q.y*.10,.31); float a=texture(surf,vec2(r.x,q.z*r.y)).b*w.x+texture(surf,vec2(r.x,q.x*r.y)).b*(w.z+w.y),g=texture(surf,vec2(r.x*.4,q.z*.07)).b*w.x+texture(surf,vec2(r.x*.4,q.x*.07)).b*(w.z+w.y);
    float k=smoothstep(.30,.70,a*.5+g*.5); b=mix(vec3(.075,.054,.040),vec3(.310,.240,.180),k*.75+t.r*.25)*(.75+.5*t.r); rough=.95; n=normalize(rocky(z,n,w,1.2*fine+.2)); ao*=.6+.4*k; }
  else if(m==6){ b=vec3(.72,.69,.62)*(.84+.24*s.r); rough=.40+.2*s.r; if(plant) b*=vec3(.95,.88,.72); }
  else if(m==7){ float g=step(.30,fract(L.y*26.)),r=step(.42,texture(surf,vec2(floor((L.x+L.z)*30.)*.017,floor(L.y*26.)*.031+floor(time*1.5)*.013)).g); b=vec3(.006,.02,.022); e=vec3(.07,.62,.55)*(g*r*.9+.16)*(.22+.95*K.y); rough=.08; }
  else if(m==9){ b=C*(.55+.8*s.r)*(.7+.3*clamp(L.y,0.,1.)); rough=.62; }
  else if(m==10){ float t=s.r; b=C*(.45+.5*t); rough=.28; e=C*K.y*(.30+.55*pow(1.-max(dot(n,v),0.),2.)+.35*smoothstep(.5,.7,t)); }
  else if(m==11){ vec3 r=reflect(-v,n);
    float horizon=smoothstep(-.09,.07,r.y);
    b=mix(vec3(.005,.017,.024),vec3(.026,.12,.17),horizon);
    e=air(r)*(.045+.16*horizon)+vec3(.13,.21,.25)*stroke(r.y-.13,.026,.02);
    rough=.13; metal=.32; }
  else if(m==13){
    vec4 t=tri(surf,q*.9,w),r=tri(surf,q*.28,w); n=rocky(q*.55,n,w,1.5); n=rocky(q*1.7,n,w,.7*fine);
    float crack=smoothstep(.0,.14,r.a);
    if(plant){ b=C*(.40+1.05*t.r)*(.88+.12*crack); rough=.86;
      float top=smoothstep(.42,.72,n.y+.7*(r.r-.5)+.3*(t.r-.5));
      if(K.y>1.5) b=mix(b,vec3(.62,.68,.75),top); else if(K.y>.95) b=mix(b,mix(vec3(.055,.085,.022),vec3(.15,.17,.05),t.r),top*.85); }
    else { // Minerai : gangue sombre, veines colorées qui accrochent la lumière.
      float vein=smoothstep(.425,.535,t.r*.65+r.r*.4);
      float fleck=smoothstep(.54,.72,t.g)*vein;
      b=mix(vec3(.070,.059,.055)*(.6+.8*t.r),C*(.65+.74*t.g),.14+.86*vein);
      b*=.62+.38*crack; b+=vec3(.22,.19,.14)*fleck;
      metal=vein*.58; rough=mix(.91,.42,vein)-.18*fleck; } }
  else if(m==14){ b=min(C*1.25,vec3(1.))*(.80+.32*s.b); metal=1.; rough=.24+.25*s.b; }
  else if(m==15){ b=vec3(.9); e=vec3(2.6,2.0,1.25); rough=.2; }
  else { float x=(L.x+L.y+L.z)*3.2,f=1.-stroke(fract(x)-.5,.25,min(.5,fwidth(x)*.6+.004)); b=mix(vec3(.035),vec3(.80,.47,.035),f)*(.8+.3*s.r); rough=.45; }
  if(painted&&!plant){
    if((m==0||m==6)&&T.x<.5&&T.z>.9){
      // Tôles assemblées : joints creux et rivets de part et d'autre.
      vec2 h=w.x>.5?L.zy:w.y>.5?L.xz:L.xy; vec2 g=abs(fract(h*1.55+.5)-.5)/1.55,px=fwidth(h)+.0015; vec2 j=smoothstep(px+.004,px*.2,g);
      float near=exp(-d*.07),riv=(g.x<.05?smoothstep(.013,.008,length(vec2(g.x-.032,fract(h.y*9.)/9.-.055))):0.)+(g.y<.05?smoothstep(.013,.008,length(vec2(g.y-.032,fract(h.x*9.)/9.-.055))):0.);
      b*=1.-.62*max(j.x,j.y)*near; b*=1.+.22*riv*near; b=mix(vec3(dot(b,vec3(.3,.5,.2))),b,.90);
    }
    // Peinture écaillée sur les arêtes, poussière et coulures en bas.
    float chip=wear*smoothstep(.56,.71,s.r*.58+s.g*.42)*(m==1?.45:1.); chip=max(chip,smoothstep(.735,.76,s.r*.72+s.g*.32)*.7*(m==1?0.:1.));
    b=mix(b,vec3(.42,.41,.40),chip); metal=chip*.9; rough=mix(rough,.36,chip);
    b=mix(b,vec3(.12,.090,.062),dirt*.28); rough=mix(rough,.85,dirt*.6); }
  // Microrelief solidaire de la pièce, même sur les outils et véhicules mobiles.
  if((painted&&!plant)||m==4||m==14){
    vec3 dx=dFdx(P),dy=dFdy(P),a=cross(dy,n),bumpY=cross(n,dx);
    float det=dot(dx,a),height=(s.g-.5)*(painted?.00065:.0015)*fine;
    vec3 grad=a*dFdx(height)+bumpY*dFdy(height);
    n=normalize(n-grad*sign(det)/max(abs(det),1e-10));
    rough=clamp(rough+.12*(s.g-.5)-.065*wear,.19,.92);
  }
  // La nuit, voyants, écrans et foyers ressortent davantage.
  e*=1.+.8*halo.w;
  if(!plant||m==13) ao*=.55+.45*smoothstep(-.02,.55,L.y); else ao*=.6+.4*smoothstep(0.,1.2,L.y);
  if(dot(n,v)<0.&&(m==0||m==6||m==11)) n=-n;
  if(K.w>2.5){
    // Matérialisation : le bâtiment se remplit de bas en haut derrière un front lumineux.
    float t=K.w-3.,y=t*t*4.9; if(L.y>y){ float g=step(.93,fract(L.y*7.))+step(.94,fract((L.x+L.z)*4.)); o=vec4(vec3(1.5,.75,.2),.10+.28*g+.4*pow(1.-max(dot(n,v),0.),2.)); return; }
    e+=vec3(2.6,1.2,.3)*smoothstep(.16,0.,y-L.y);
  } else if(K.w>1.5){ float f=pow(1.-abs(dot(n,v)),2.); vec3 c=mix(shade(b,.6,0.,n,v,1.,1.),C*1.3,.75)+C*f*.9+C*step(.93,fract(P.y*9.-time*.6))*.35; o=vec4(c,K.z); return; }
  sh=lit(P,normalize(N)); rough*=1.-.4*ambd.w;
  o=vec4(haze(shade(b,clamp(rough,.04,1.),clamp(metal,0.,1.),n,v,sh,ao)+e+lamplight(P,n,b,clamp(metal,0.,1.))*ao,-v,d),K.z); }
#endif
`;
// Pluie, neige et sable : des éclats sans sommets, calculés à partir de leur numéro, dans une boîte qui
// suit la caméra. Ils restent en place dans le monde et reviennent par la face opposée.
const FALL_VS = COMMON + `
uniform mat4 vp; uniform vec3 eye,mid,box; uniform float time,calm; out vec2 Q; out vec4 C;
void main(){
  int i=gl_VertexID/6,k=gl_VertexID%6; float sort=fall.x,n=float(i);
  Q=vec2(k==1||k==2||k==4?1.:-1.,k==2||k==4||k==5?1.:-1.);
  vec3 s=vec3(hash(vec2(n,1.7)),hash(vec2(n,9.2)),hash(vec2(n,4.4)));
  bool rain=sort<1.5,snow=!rain&&sort<2.5;
  vec3 vel=(rain?vec3(1.6,-17.,.8):snow?vec3(.8,-1.5,.4):vec3(12.,-.6,4.5))*(1.-.55*calm)*(.8+.4*hash(vec2(n,6.)));
  vec3 p=mid+(fract(s+(vel*time-mid)/box)-.5)*box;
  if(!rain) p+=(1.-calm)*(snow?.5:.2)*vec3(sin(time*1.1+s.x*40.),sin(time*2.+s.y*30.)*(snow?0.:1.),cos(time*.9+s.z*40.));
  vec3 d=p-eye; float l=length(d);
  // En drone la boîte est grande : les éclats grossissent avec elle pour rester lisibles.
  float big=max(1.,box.x/45.),len=(rain?.34:snow?.028:.32)*big,wide=(rain?.006:snow?.028:.015)*big,thin=max(wide,l*.0011);
  vec3 along=snow?vec3(0,1,0):normalize(vel),across=normalize(cross(along,d));
  if(snow){ along=normalize(cross(d,across)); len=thin; }
  vec3 tint=rain?horizon.rgb*.9+ambu.rgb*.7+.08*keyc.w:snow?ambu.rgb*.9+horizon.rgb*.6+.30*keyc.w:horizon.rgb*vec3(1.45,1.25,.95)+.05*keyc.w;
  // Ni contre l'œil, ni sous l'eau, ni au bord de la boîte.
  vec2 rim=abs(p.xz-mid.xz)/box.xz;
  float a=(rain?.55:snow?.9:.7)*sqrt(wide/thin)*smoothstep(.5,2.2,l)*(1.-smoothstep(.38,.5,max(rim.x,rim.y)))*step(WL,p.y)*min(1.,fall.y*2.);
  C=vec4(tint,a); gl_Position=vp*vec4(p+across*Q.x*thin+along*Q.y*len,1); }`;
const FALL_FS = COMMON + `
in vec2 Q; in vec4 C; out vec4 o;
void main(){ float a=fall.x>1.5&&fall.x<2.5?smoothstep(1.,.35,length(Q)):(1.-abs(Q.x))*(1.-Q.y*Q.y); o=vec4(C.rgb,C.a*a); }`;
const DEPTH_VS = COMMON + PLACE_VS + `
out vec2 T;
void main(){ T=mu.x>11.5&&mu.x<12.5?vec2(floor(mu.y)*.001,fract(mu.y)):vec2(-1); gl_Position=ce.w>1.5&&ce.w<4.5?vec4(0,0,9,1):vp*vec4(ps.xyz+place(p),1); }`;
const LEAF_DEPTH_FS = `#version 300 es
precision highp float; in vec2 T; uniform sampler2D leafs; void main(){ if(T.x>=0.&&texture(leafs,T).a<.35) discard; }`;
const DEPTH_FS = `#version 300 es
precision highp float; in vec2 T; void main(){}`;
const QUAD_VS = `#version 300 es
out vec2 uv; void main(){ uv=vec2(gl_VertexID<<1&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,1,1); }`;
const BLUR_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; uniform vec2 dir; uniform float cut; out vec4 o;
void main(){ vec3 s=vec3(0); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)*.07); s+=min(max(texture(tex,uv+dir*float(i)).rgb-cut,0.),4.)*k; w+=k; } o=vec4(s/w,1); }`;
// Occlusion ambiante : les creux et les pieds des machines s'assombrissent.
const AO_FS = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; uniform sampler2D deep; uniform vec3 eye,f,r,u; uniform vec2 size; out vec4 o;
float far(float z){ return 2.*.08*900./(900.08-(z*2.-1.)*899.92); }
// Toujours au centre d'un point de l'image : à côté, la profondeur lue ne correspond plus et des rayures naissent.
vec2 snap(vec2 q){ return (floor(q*size)+.5)/size; }
vec3 at(vec2 q,float z){ q=q*2.-1.; return (f+r*q.x+u*q.y)*z; }
void main(){ vec2 c0=snap(uv); float z0=texture(deep,c0).r; if(z0<.05||z0>.99995){ o=vec4(1); return; }
  float z=far(z0); vec3 p=at(c0,z); if(p.y+eye.y<-.69||z>130.){ o=vec4(1); return; }
  vec2 e=1./size; vec3 a=at(c0+vec2(e.x,0),far(texture(deep,c0+vec2(e.x,0)).r))-p,b=p-at(c0-vec2(e.x,0),far(texture(deep,c0-vec2(e.x,0)).r));
  vec3 c=at(c0+vec2(0,e.y),far(texture(deep,c0+vec2(0,e.y)).r))-p,d=p-at(c0-vec2(0,e.y),far(texture(deep,c0-vec2(0,e.y)).r));
  vec3 n=normalize(cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(d,d)?c:d)); if(dot(n,p)>0.) n=-n;
  ivec2 c4=ivec2(gl_FragCoord.xy)&3; float turn=float((c4.x*5+c4.y*7+((c4.x^c4.y)&1)*8)&15)*.3927,R=clamp(z*.05,.45,2.2),sum=0.;
  vec2 k=R/(z*2.*vec2(length(r),length(u)));
  for(int i=0;i<12;i++){ float t=(float(i)+.5)/12.,g=turn+float(i)*2.4; vec2 q=snap(c0+vec2(cos(g),sin(g))*k*t); float s=texture(deep,q).r; if(s<.05) continue;
    vec3 w=at(q,far(s))-p; float l=dot(w,w); sum+=max(dot(w,n)-.15*sqrt(l)-.003*z-.01,0.)/(l+.02)*smoothstep(R*R*1.6,0.,l)*R; }
  o=vec4(vec3(mix(clamp(1.-sum*.21,0.,1.),1.,smoothstep(70.,130.,z))),1); }`;
// Moyenne de 4 x 4 points de l'occlusion, en quatre lectures filtrées. Le résultat est décalé d'un demi-point.
const MEAN_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; uniform vec2 size; out vec4 o;
void main(){ vec2 e=1./size,q=uv-.5*e; o=vec4((texture(tex,q+vec2(-e.x,-e.y)).r+texture(tex,q+vec2(e.x,-e.y)).r+texture(tex,q+vec2(-e.x,e.y)).r+texture(tex,q+e).r)*.25); }`;
const FINAL_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex,glow,dark; uniform vec2 size; uniform float ao,time,exposure; out vec4 o;
void main(){ vec3 c=texture(tex,uv).rgb;
  if(ao>.5){ float s=texture(dark,uv+.5/size).r; c*=mix(vec3(s*.94+.06,s*.96+.04,s),vec3(1),.12); }
  c=(c+texture(glow,uv).rgb*.42)*.47*exposure; vec2 q=uv-.5; c*=1.-dot(q,q)*.38;
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  // Étalonnage : ombres un peu froides, hautes lumières chaudes, grain discret.
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.06); c+=mix(vec3(-.006,.0,.012),vec3(.012,.004,-.010),l);
  c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5)-.5)*.004; o=vec4(c,1); }`;

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function makeRenderer(canvas, game) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("Ce navigateur ne propose pas WebGL 2. Essayez une version récente de Chrome, Firefox ou Safari.");
  // Les icônes ont besoin d'une couche alpha ; l'image du jeu non, et tient dans moitié moins de mémoire.
  const float = !!gl.getExtension("EXT_color_buffer_float"), ICON = float ? gl.RGBA16F : gl.RGBA8, LIGHT = float ? gl.R11F_G11F_B10F : gl.RGBA8;
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));

  const lite = coarse, SHADOW = lite ? 1024 : 2048;
  const UNIT = { shadow: 0, shadow2: 1, surf: 2, bump: 3, leafs: 4 };
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src.replaceAll("SHADOW", SHADOW));
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i);
      u[name] = gl.getUniformLocation(p, name);
    }
    gl.useProgram(p);
    for (const k in UNIT) if (u[k]) gl.uniform1i(u[k], UNIT[k]);
    const block = gl.getUniformBlockIndex(p, "Sky");
    if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
    return { p, u };
  }
  const skyP = program(QUAD_VS, SKY_FS), landP = program(LAND_VS, LAND_FS), objP = program(OBJ_VS, OBJ_FS), cardP = program(OBJ_VS, OBJ_FS.replace("#version 300 es\n", "#version 300 es\n#define CARDS\n")), waterP = program(WATER_VS, WATER_FS);
  const fallP = program(FALL_VS, FALL_FS), depthP = program(DEPTH_VS, DEPTH_FS), leafDepthP = program(DEPTH_VS, LEAF_DEPTH_FS), aoP = program(QUAD_VS, AO_FS), blurP = program(QUAD_VS, BLUR_FS), meanP = program(QUAD_VS, MEAN_FS), finalP = program(QUAD_VS, FINAL_FS);
  // Le ciel et les lumières de l'image : un seul envoi par image, partagé par tous les programmes.
  const skyBuffer = gl.createBuffer(), skyFloats = HEADER - ATMO;
  gl.bindBuffer(gl.UNIFORM_BUFFER, skyBuffer);
  gl.bufferData(gl.UNIFORM_BUFFER, skyFloats * 4, gl.DYNAMIC_DRAW);
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, skyBuffer);
  const shine = (f) => { gl.bindBuffer(gl.UNIFORM_BUFFER, skyBuffer); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, f, ATMO, skyFloats); };
  // Les icônes sont dessinées avant la première image : sous le soleil de midi d'une partie neuve.
  shine(game.draw(1));
  const attrib = (loc, size, stride, offset, div = 0) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(loc, div);
  };
  /** Fusionne les sommets identiques. `keep` : les flottants à garder parmi les 8 de chaque sommet. */
  function weld(data, keep) {
    const raw = new Uint32Array(data.buffer, data.byteOffset, data.length), count = data.length / 8, k = keep.length, seen = new Map();
    const order = new Uint32Array(count), out = new Float32Array(count * k);
    let used = 0;
    for (let i = 0; i < count; i++) {
      let key = "";
      for (const j of keep) key += String.fromCharCode(raw[i * 8 + j] & 65535, raw[i * 8 + j] >>> 16);
      let at = seen.get(key);
      if (at === undefined) { seen.set(key, (at = used++)); for (let j = 0; j < k; j++) out[at * k + j] = data[i * 8 + keep[j]]; }
      order[i] = at;
    }
    return { vertices: out.slice(0, used * k), order };
  }
  const store = (kind, data) => { gl.bindBuffer(kind, gl.createBuffer()); gl.bufferData(kind, data, gl.STATIC_DRAW); };
  /**
   * Range en tête les triangles des volumes fermés, tournés vers l'extérieur : leur face arrière ne se voit jamais.
   * Un volume est fermé si chacune de ses arêtes est parcourue autant de fois dans un sens que dans l'autre.
   * Renvoie le nombre de sommets de ces triangles ; les tôles et pièces ouvertes, qui se voient des deux côtés, suivent.
   */
  function closedFirst(data, solid) {
    const n = solid.length / 3, points = new Map(), at = new Uint32Array(solid.length), up = [];
    const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < solid.length; i++) {
      const key = [0, 1, 2].map((k) => Math.round(data[solid[i] * 8 + k] * 5000)).join();
      let p = points.get(key);
      if (p === undefined) { points.set(key, (p = up.length)); up.push(p); }
      at[i] = p;
    }
    const edges = new Map(), volume = new Float64Array(up.length), open = new Uint8Array(up.length);
    for (let t = 0; t < n; t++) {
      const [a, b, c] = [0, 1, 2].map((k) => solid[t * 3 + k] * 8), d = (i, j, k) => data[i + k] - data[j + k];
      const cross = [0, 1, 2].map((k) => { const x = (k + 1) % 3, y = (k + 2) % 3; return d(b, a, x) * d(c, a, y) - d(b, a, y) * d(c, a, x); });
      if (cross.reduce((s, x, k) => s + x * (data[a + 3 + k] + data[b + 3 + k] + data[c + 3 + k]), 0) < 0) {
        [solid[t * 3 + 1], solid[t * 3 + 2]] = [solid[t * 3 + 2], solid[t * 3 + 1]];
        [at[t * 3 + 1], at[t * 3 + 2]] = [at[t * 3 + 2], at[t * 3 + 1]];
      }
      up[root(at[t * 3 + 1])] = root(at[t * 3]);
      up[root(at[t * 3 + 2])] = root(at[t * 3]);
      for (let k = 0; k < 3; k++) {
        const i = at[t * 3 + k], j = at[t * 3 + ((k + 1) % 3)], key = Math.min(i, j) * up.length + Math.max(i, j);
        if (i !== j) edges.set(key, (edges.get(key) ?? 0) + (i < j ? 1 : -1));
      }
    }
    for (const [key, sum] of edges) if (sum) open[root(key % up.length)] = 1;
    for (let t = 0; t < n; t++) {
      const [a, b, c] = [0, 1, 2].map((k) => data.subarray(solid[t * 3 + k] * 8, solid[t * 3 + k] * 8 + 3));
      volume[root(at[t * 3])] += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
    const shut = [], rest = [];
    for (let t = 0; t < n; t++) { const r = root(at[t * 3]); (!open[r] && volume[r] > 0 ? shut : rest).push(solid[t * 3], solid[t * 3 + 1], solid[t * 3 + 2]); }
    shut.concat(rest).forEach((v, i) => { solid[i] = v; });
    return shut.length;
  }
  const isCard = (m) => m > CARD - 0.5 && m < CARD + 0.5;

  // Terrain découpé en carrés : seuls ceux que voit la caméra, ou le soleil, sont dessinés.
  const TILE = 16, TILES = (LAND - 1) / TILE;
  const landVao = gl.createVertexArray(), waterVao = gl.createVertexArray(), landBuffer = gl.createBuffer(), waterIndex = gl.createBuffer();
  const land = { first: [], count: [], box: new Float32Array(TILES * TILES * 6) }, sea = { first: [], count: [], box: land.box };
  gl.bindBuffer(gl.ARRAY_BUFFER, landBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, LAND * LAND * 32, gl.STATIC_DRAW);
  for (const vao of [landVao, waterVao]) { gl.bindVertexArray(vao); attrib(0, 3, 8, 0); attrib(1, 3, 8, 3); attrib(2, 2, 8, 6); }
  const idx = new Uint32Array((LAND - 1) * (LAND - 1) * 6);
  for (let t = 0, o = 0; t < TILES * TILES; t++) {
    land.first.push(o);
    for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) { const a = (Math.floor(t / TILES) * TILE + j) * LAND + (t % TILES) * TILE + i, b = a + LAND; idx.set([a, b, a + 1, a + 1, b, b + 1], o); o += 6; }
    land.count.push(o - land.first[t]);
  }
  gl.bindVertexArray(landVao);
  store(gl.ELEMENT_ARRAY_BUFFER, idx);
  function shapeLand() {
    const v = game.terrain(), wet = new Uint32Array(idx.length), low = (i) => v[i * 8 + 1] < WATER + 0.13;
    gl.bindBuffer(gl.ARRAY_BUFFER, landBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, v);
    let o = 0;
    for (let t = 0; t < TILES * TILES; t++) {
      const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      sea.first[t] = o;
      for (let i = land.first[t]; i < land.first[t] + land.count[t]; i += 3) {
        for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { const x = v[idx[i + k] * 8 + c]; if (x < box[c]) box[c] = x; if (x > box[c + 3]) box[c + 3] = x; }
        // Hors de l'eau, la surface serait effacée point par point : autant ne pas l'envoyer.
        if (low(idx[i]) || low(idx[i + 1]) || low(idx[i + 2])) { wet[o] = idx[i]; wet[o + 1] = idx[i + 1]; wet[o + 2] = idx[i + 2]; o += 3; }
      }
      sea.count[t] = o - sea.first[t];
      // La surface de l'eau se trouve parfois au-dessus du fond : la boîte englobe les deux.
      if (sea.count[t]) { box[1] = Math.min(box[1], WATER - 0.1); box[4] = Math.max(box[4], WATER + 0.1); }
      land.box.set(box, t * 6);
    }
    gl.bindVertexArray(waterVao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, waterIndex);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wet.subarray(0, o), gl.STATIC_DRAW);
  }
  shapeLand();

  // Modèles : sommets fusionnés, matières pleines d'abord, cartes de feuillage ensuite. Les ombres
  // n'ont besoin ni des normales ni des matières, donc de bien moins de sommets.
  const models = Array.from({ length: MODELS }, (_, id) => {
    const data = game.model(id).slice(), n = data.length / 8, solid = [], cards = [];
    let low = 1e9, high = -1e9, reach = 0;
    for (let i = 0; i < n; i++) { (isCard(data[i * 8 + 6]) ? cards : solid).push(i); low = Math.min(low, data[i * 8 + 1]); high = Math.max(high, data[i * 8 + 1]); }
    const shut = closedFirst(data, solid), mid = (low + high) / 2;
    for (let i = 0; i < n; i++) reach = Math.max(reach, Math.hypot(data[i * 8], data[i * 8 + 1] - mid, data[i * 8 + 2]));
    const build = (keep, place) => {
      const vao = gl.createVertexArray(), { vertices, order } = weld(data, keep);
      gl.bindVertexArray(vao);
      store(gl.ARRAY_BUFFER, vertices);
      place();
      store(gl.ELEMENT_ARRAY_BUFFER, Uint32Array.from([...solid, ...cards], (i) => order[i]));
      for (let k = 3; k < 6; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); }
      return vao;
    };
    return {
      vao: build([0, 1, 2, 3, 4, 5, 6, 7], () => { attrib(0, 3, 8, 0); attrib(1, 3, 8, 3); attrib(2, 2, 8, 6); }),
      flat: build(cards.length ? [0, 1, 2, 6, 7] : [0, 1, 2, 6], () => { const k = cards.length ? 5 : 4; attrib(0, 3, k, 0); attrib(2, k - 3, k, 3); }),
      base: game.base(id), solid: solid.length, shut, cards: cards.length, mid, reach, leafy: LEAFY.includes(id),
    };
  });

  // Instances retenues pour chaque vue, rangées à la suite et envoyées en une fois. Trois tampons
  // tournent, pour ne jamais écrire dans celui que la carte graphique est en train de lire.
  let packed = new Float32Array(1 << 16), pack = 0, ring = 0;
  const rings = [0, 1, 2].map(() => ({ buffer: gl.createBuffer(), size: 0 }));
  const fixedEnd = game.base(MODELS), pool = HEADER + fixedEnd * STRIDE, objects = pool + 1 + ITEM_CAP;
  const capacities = models.map((m, i) => (models[i + 1]?.base ?? fixedEnd) - m.base);
  const cap = Math.max(ITEM_CAP, ...capacities);
  // Les objets arrivent dans l'ordre des bâtiments. Regrouper leurs indices par modèle sans
  // recopier les instances. Après le parcours à rebours, chaque curseur indique le début du groupe.
  const cursor = new Uint32Array(MODELS), indices = new Uint32Array(ITEM_CAP);
  function groupItems(f) {
    let end = 0;
    for (let id = 0; id < MODELS; id++) {
      if (!capacities[id]) cursor[id] = end += f[FIRST_COUNT + id];
    }
    for (let i = f[pool] - 1; i >= 0; i--) indices[--cursor[f[pool + 1 + i]]] = i;
  }
  // Numéros des instances retenues : caméra, aperçus transparents, puis les deux vues du soleil.
  const [inView, veiled, ...cast] = [0, 1, 2, 3].map(() => new Uint32Array(cap)), bucket = new Uint8Array(cap), starts = new Uint32Array(33);
  const lists = () => ({ first: new Uint32Array(MODELS), count: new Uint32Array(MODELS) });
  const near = lists(), mixed = lists(), dark = [lists(), lists()];
  const eyePlanes = new Float32Array(24), sunPlanes = [new Float32Array(24), new Float32Array(24)];
  /** Direction de l'astre qui éclaire, reprise de l'image. */
  const SUN = [0, 1, 0];
  /** Les six plans d'une vue, tirés de sa matrice, tournés vers l'intérieur. */
  function planes(m, out) {
    for (let k = 0; k < 6; k++) {
      const s = k & 1 ? -1 : 1, r = k >> 1, a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r], l = Math.hypot(a, b, c);
      out[k * 4] = a / l; out[k * 4 + 1] = b / l; out[k * 4 + 2] = c / l; out[k * 4 + 3] = d / l;
    }
  }
  const seen = (p, x, y, z, r) => { for (let k = 0; k < 24; k += 4) if (p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3] < -r) return false; return true; };
  /** Une ombre qui s'éloigne du champ de la caméra ne se verra pas. */
  const casts = (x, y, z, r) => { const p = eyePlanes; for (let k = 0; k < 24; k += 4) if (p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3] < -r && p[k] * SUN[0] + p[k + 1] * SUN[1] + p[k + 2] * SUN[2] >= 0) return false; return true; };
  function keep(list, id, kept, n, f, from, sorted) {
    list.count[id] = n;
    if (!n) return;
    if (packed.length < (pack + n) * STRIDE) { const old = packed; packed = new Float32Array(Math.max(old.length * 2, (pack + n) * STRIDE)); packed.set(old); }
    list.first[id] = pack;
    if (sorted) {
      // Du plus proche au plus lointain : ce qui est caché n'est pas calculé.
      starts.fill(0);
      for (let i = 0; i < n; i++) starts[bucket[i] + 1]++;
      for (let b = 1; b < 33; b++) starts[b] += starts[b - 1];
    }
    for (let i = 0; i < n; i++) {
      const a = from + kept[i] * STRIDE, b = (pack + (sorted ? starts[bucket[i]]++ : i)) * STRIDE;
      for (let k = 0; k < STRIDE; k++) packed[b + k] = f[a + k];
    }
    pack += n;
  }
  function sortOut(f) {
    for (let k = 0; k < 3; k++) SUN[k] = f[ATMO + k];
    planes(f.subarray(0, 16), eyePlanes);
    planes(f.subarray(20, 36), sunPlanes[0]);
    planes(f.subarray(FAR_SUN, FAR_SUN + 16), sunPlanes[1]);
    // Dans le carré central de lit() (0,42 de chaque côté), seule l’ombre proche est lue.
    // Les deux vues ont les mêmes axes. Garder une marge pour le décalage et les neuf lectures de tap.
    const shadowScale = Math.hypot(f[20], f[24], f[28]);
    pack = 0;
    groupItems(f);
    const ex = f[16], ey = f[17], ez = f[18];
    for (let id = 0; id < MODELS; id++) {
      const m = models[id], total = f[FIRST_COUNT + id], shared = !capacities[id];
      const from = shared ? objects : HEADER + m.base * STRIDE;
      const shady = !f[EXTRA + 43] && id !== PUFF && id !== GRASS && id !== BEACON, sorted = m.cards > 0;
      let n = 0, nv = 0, n0 = 0, n1 = 0;
      if (id === GUN) { if (total) inView[n++] = 0; } // dans le repère de la caméra : toujours visible
      else for (let j = 0; j < total; j++) {
        const i = shared ? indices[cursor[id] + j] : j;
        const o = from + i * STRIDE, size = f[o + 3], extra = f[o + 11], x = f[o], y = f[o + 1] + m.mid * size, z = f[o + 2];
        // Rayon englobant, avec de la marge pour le vent (0,5 m) et l'inclinaison des véhicules.
        const r = m.reach * size * (extra > 4.5 ? 1.7 : 1) + (extra > 0.5 && extra < 1.5 ? 0.55 : 0.02);
        const ghost = extra > 1.5 && extra < 4.5;
        if (seen(eyePlanes, x, y, z, r)) {
          if (ghost || (extra < 1.5 && f[o + 7] !== 1)) veiled[nv++] = i;
          else {
            if (sorted) bucket[n] = Math.min(31, Math.log2(1 + (x - ex) * (x - ex) + (y - ey) * (y - ey) + (z - ez) * (z - ez)) * 2);
            inView[n++] = i;
          }
        } else if (!shady || ghost || !casts(x, y, z, r + 0.6)) continue;
        if (!shady || ghost) continue;
        if (seen(sunPlanes[0], x, y, z, r)) cast[0][n0++] = i;
        const limit = 0.84 - (r + 0.7) * shadowScale;
        if (Math.abs(f[20] * x + f[24] * y + f[28] * z + f[32]) < limit &&
            Math.abs(f[21] * x + f[25] * y + f[29] * z + f[33]) < limit) continue;
        if (seen(sunPlanes[1], x, y, z, r)) cast[1][n1++] = i;
      }
      keep(near, id, inView, n, f, from, sorted);
      keep(mixed, id, veiled, nv, f, from, false);
      keep(dark[0], id, cast[0], n0, f, from, false);
      keep(dark[1], id, cast[1], n1, f, from, false);
    }
    ring = (ring + 1) % 3;
    const r = rings[ring];
    gl.bindBuffer(gl.ARRAY_BUFFER, r.buffer);
    if (r.size < packed.length) { r.size = packed.length; gl.bufferData(gl.ARRAY_BUFFER, r.size * 4, gl.DYNAMIC_DRAW); }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, packed, 0, pack * STRIDE);
  }
  const SOLID = 1, CARDS = 2, SHUT = 4, OPEN = 8;
  /** Dessine un modèle de la liste : ses matières pleines, ses cartes de feuillage, ou les deux. */
  function drawOne(list, id, parts, flat) {
    const n = list.count[id], m = models[id], first = parts & (SOLID | SHUT) ? 0 : parts & OPEN ? m.shut : m.solid;
    const count = (parts & SOLID ? m.solid : 0) + (parts & SHUT ? m.shut : 0) + (parts & OPEN ? m.solid - m.shut : 0) + (parts & CARDS ? m.cards : 0);
    if (!n || !count) return;
    gl.bindVertexArray(flat ? m.flat : m.vao);
    for (let k = 0; k < 3; k++) gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, STRIDE * 4, (list.first[id] * STRIDE + k * 4) * 4);
    gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4, n);
  }
  /** Dessine les carrés de terrain retenus par `test`, en regroupant ceux qui se suivent. */
  function drawTiles(vao, set, test) {
    gl.bindVertexArray(vao);
    let from = 0, count = 0;
    for (let t = 0; t < TILES * TILES; t++) {
      if (!set.count[t] || !test(set.box, t * 6)) continue;
      if (count && from + count !== set.first[t]) { gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4); count = 0; }
      if (!count) from = set.first[t];
      count += set.count[t];
    }
    if (count) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4);
  }
  /** La boîte `b[o…]` touche-t-elle la vue ? `cast` : son ombre compte aussi. */
  const boxSeen = (p, b, o, cast) => {
    for (let k = 0; k < 24; k += 4) {
      const x = p[k], y = p[k + 1], z = p[k + 2];
      if (x * b[o + (x > 0 ? 3 : 0)] + y * b[o + (y > 0 ? 4 : 1)] + z * b[o + (z > 0 ? 5 : 2)] + p[k + 3] < (cast ? -0.6 : 0) && !(cast && x * SUN[0] + y * SUN[1] + z * SUN[2] < 0)) return false;
    }
    return true;
  };
  const quad = gl.createVertexArray();

  // Textures calculées par Blood, avec leurs réductions successives.
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  [[UNIT.surf, 512], [UNIT.bump, 512], [UNIT.leafs, 1024]].forEach(([unit, n], which) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, game.texture(which, n));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (which === 2) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 6); }
    if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, lite ? 2 : 8);
  });
  // Deux cartes d'ombre : nette autour du joueur, large au loin.
  const shades = [UNIT.shadow, UNIT.shadow2].map((unit) => {
    const fbo = gl.createFramebuffer(), tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]);
    return fbo;
  });

  let W = 0, H = 0, scene, mips = [], quality = 1;
  // Les cibles se lisent sur les unités 5 à 7 ; les précédentes gardent leurs textures.
  const FREE = 5;
  function target(w, h, ms, deep, format = LIGHT) {
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    if (ms) {
      const color = gl.createRenderbuffer(), depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, color);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      return { fbo, w, h, free() { gl.deleteFramebuffer(fbo); gl.deleteRenderbuffer(color); gl.deleteRenderbuffer(depth); } };
    }
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + FREE);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let depth;
    if (deep) {
      depth = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, depth);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    }
    return { fbo, tex, depth, w, h, free() { gl.deleteFramebuffer(fbo); gl.deleteTexture(tex); if (depth) gl.deleteTexture(depth); } };
  }
  function wanted() {
    const k = Math.min(devicePixelRatio || 1, 2) * quality;
    return [Math.max(2, Math.round(canvas.clientWidth * k)), Math.max(2, Math.round(canvas.clientHeight * k))];
  }
  function resize() {
    const [w, h] = wanted();
    if (w === W && h === H) return;
    [W, H] = [canvas.width, canvas.height] = [w, h];
    scene?.free();
    mips.forEach((m) => m.free());
    scene = target(w, h, true);
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2);
    mips = [target(w, h, false, true), target(bw, bh), target(bw, bh), target(hw, hh, false, false, gl.R8), target(hw, hh, false, false, gl.R8)];
  }
  function pass(prog, dst, textures, set) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst?.fbo ?? null);
    gl.viewport(0, 0, dst?.w ?? W, dst?.h ?? H);
    gl.useProgram(prog.p);
    textures.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + FREE + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    if (dst) gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
    set(prog.u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Dessine un modèle en petit, de trois quarts, et renvoie l'image. */
  function icon(ids, color, glow = 0.6) {
    const N = 192, dir = [0.60, 0.52, 0.61], R = [0.713, 0, -0.701], U = [-0.3645, 0.8542, -0.3707];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let x0 = 99, x1 = -99, y0 = 99, y1 = -99;
    for (const id of ids) {
      const v = game.model(id);
      for (let i = 0; i < v.length; i += 8) {
        const p = [v[i], v[i + 1], v[i + 2]], x = dot(p, R), y = dot(p, U);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
    const k = 2 / (Math.max(x1 - x0, y1 - y0) * 1.08), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, z = -0.02;
    const vp = new Float32Array([R[0] * k, U[0] * k, dir[0] * z, 0, R[1] * k, U[1] * k, dir[1] * z, 0, R[2] * k, U[2] * k, dir[2] * z, 0, -cx * k, -cy * k, 0, 1]);
    const t = target(N, N, false, false, ICON), depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, N, N);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.viewport(0, 0, N, N);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const one = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, one);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 0, glow, 1, ...color, 0]), gl.STATIC_DRAW);
    for (const [prog, parts] of [[objP, SOLID], [cardP, CARDS]]) {
      gl.useProgram(prog.p);
      gl.uniformMatrix4fv(prog.u.vp, false, vp);
      gl.uniformMatrix4fv(prog.u.pose, false, IDENTITY);
      // Matrice d'ombre qui envoie tout hors de la carte : l'objet est en pleine lumière.
      for (const k of ["sun", "sun2"]) gl.uniformMatrix4fv(prog.u[k], false, new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 9, 9, 1]));
      gl.uniform3f(prog.u.eye, dir[0] * 9, dir[1] * 9, dir[2] * 9);
      for (const [name, v] of [["time", 0], ["soft", 0], ["wet", 0], ["belt", 1.5]]) if (prog.u[name]) gl.uniform1f(prog.u[name], v);
      for (const id of ids) drawOne({ first: { [id]: 0 }, count: { [id]: 1 } }, id, parts);
    }
    gl.deleteBuffer(one);
    const px = float ? new Float32Array(N * N * 4) : new Uint8Array(N * N * 4);
    gl.readPixels(0, 0, N, N, gl.RGBA, float ? gl.FLOAT : gl.UNSIGNED_BYTE, px);
    gl.deleteRenderbuffer(depth);
    t.free();
    const full = document.createElement("canvas"), small = document.createElement("canvas");
    full.width = full.height = N;
    small.width = small.height = N / 2;
    const image = new ImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4;
      for (let c = 0; c < 3; c++) { const v = (float ? px[a + c] : px[a + c] / 255) * 0.66; image.data[b + c] = 255 * Math.min(1, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)) ** (1 / 2.2); }
      image.data[b + 3] = px[a + 3] ? 255 : 0;
    }
    full.getContext("2d").putImageData(image, 0, 0);
    const g = small.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(full, 0, 0, N / 2, N / 2);
    return small.toDataURL();
  }

  // Un seul appel pour tout ce qui tombe ; « mouvements réduits » en montre moins, et plus lent.
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const FALLS = [0, 7000, 4500, 6000];
  function drop(f) {
    const at = ATMO + 15 * 4, sort = f[at], count = Math.round(FALLS[sort] * f[at + 1] * (lite ? 0.4 : 1) * (calm.matches ? 0.35 : 1));
    if (!count) return;
    const u = fallP.u, side = f[at + 2], reach = f[at + 3];
    gl.useProgram(fallP.p);
    gl.uniformMatrix4fv(u.vp, false, f.subarray(0, 16));
    gl.uniform3f(u.eye, f[16], f[17], f[18]);
    gl.uniform3f(u.mid, f[16] + f[60] * reach, f[17] + f[61] * reach, f[18] + f[62] * reach);
    gl.uniform3f(u.box, side, side * 0.55, side);
    gl.uniform1f(u.time, f[19]);
    gl.uniform1f(u.calm, calm.matches ? 1 : 0);
    gl.bindVertexArray(quad);
    gl.drawArrays(gl.TRIANGLES, 0, count * 6);
  }

  return {
    icon,
    /** Le terrain a changé : nouvelle partie ou sauvegarde rechargée. */
    reshape: shapeLand,
    // La résolution s'ajuste seule si la carte graphique ne suit pas.
    /** La fenêtre a-t-elle changé depuis la dernière image ? */
    resized() { const [w, h] = wanted(); return w !== W || h !== H; },
    lowerQuality() { if (quality > 0.5) quality *= 0.8; },
    render() {
      resize();
      const f = game.draw(W / H), wet = f[17] < WATER ? 1 : 0, wide = f.subarray(FAR_SUN, FAR_SUN + 16);
      sortOut(f);
      shine(f);
      const night = f[ATMO + 7 * 4 + 3];

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      const cave = f[EXTRA + 43];
      if (!cave) shades.forEach((fbo, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, SHADOW, SHADOW);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        for (const prog of [depthP, leafDepthP]) {
          gl.useProgram(prog.p);
          gl.uniformMatrix4fv(prog.u.vp, false, i ? wide : f.subarray(20, 36));
          gl.uniform1f(prog.u.time, f[19]);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, rings[ring].buffer);
        gl.useProgram(depthP.p);
        for (let id = 0; id < MODELS; id++) drawOne(dark[i], id, models[id].leafy ? SOLID : SOLID | CARDS, true);
        if (i || !lite) {
          gl.vertexAttrib4f(3, 0, 0, 0, 1); gl.vertexAttrib4f(4, 1, 0, 0, 1); gl.vertexAttrib4f(5, 0, 0, 0, 0);
          drawTiles(landVao, land, (b, o) => boxSeen(sunPlanes[i], b, o, false) && boxSeen(eyePlanes, b, o, true));
        }
        gl.useProgram(leafDepthP.p);
        for (const id of LEAFY) drawOne(dark[i], id, CARDS, true);
      });
      gl.disable(gl.POLYGON_OFFSET_FILL);

      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
      gl.viewport(0, 0, W, H);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const prog of [landP, objP, cardP, waterP]) {
        gl.useProgram(prog.p);
        gl.uniformMatrix4fv(prog.u.vp, false, f.subarray(0, 16));
        gl.uniformMatrix4fv(prog.u.sun, false, f.subarray(20, 36));
        gl.uniformMatrix4fv(prog.u.sun2, false, wide);
        gl.uniform3f(prog.u.eye, f[16], f[17], f[18]);
        gl.uniform1f(prog.u.wet, wet);
        gl.uniform1f(prog.u.time, f[19]);
        if (prog.u.pose) gl.uniformMatrix4fv(prog.u.pose, false, IDENTITY);
      }
      // Tout ce qui est opaque d'abord, sans mélange et du premier plan vers le fond : une surface
      // cachée n'est alors jamais calculée. Le ciel ne remplit que ce qui reste.
      gl.useProgram(objP.p);
      gl.uniform1f(objP.u.belt, f[PLAYER + 23]);
      gl.uniform1f(objP.u.soft, 0);
      if (near.count[GUN]) {
        // L'outil en main garde le devant de la scène, même contre un mur.
        gl.depthRange(0, 0.05);
        gl.uniformMatrix4fv(objP.u.pose, false, f.subarray(POSE, POSE + 16));
        drawOne(near, GUN, SOLID);
        gl.uniformMatrix4fv(objP.u.pose, false, IDENTITY);
        gl.depthRange(0, 1);
      }
      const plain = (parts) => { for (let id = 0; id < MODELS; id++) if (id !== GUN && id !== PUFF && id !== BEACON) drawOne(near, id, parts); };
      // Les volumes fermés ne montrent jamais leur face arrière ; les tôles et pièces ouvertes, si.
      gl.enable(gl.CULL_FACE);
      plain(SHUT);
      gl.disable(gl.CULL_FACE);
      plain(OPEN);
      gl.useProgram(cardP.p);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      for (const id of LEAFY) drawOne(near, id, CARDS);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.useProgram(landP.p);
      // La grille au sol sert aussi aux zones (mode en EXTRA + 32).
      gl.uniform3f(landP.u.cursor, f[57], f[58], f[36] + f[EXTRA + 32]);
      if (!cave) drawTiles(landVao, land, (b, o) => boxSeen(eyePlanes, b, o, false));

      gl.depthMask(false);
      gl.depthFunc(gl.LEQUAL);
      if (!cave) {
        gl.useProgram(skyP.p);
        gl.uniform3fv(skyP.u.f, f.subarray(60, 63));
        gl.uniform3fv(skyP.u.r, f.subarray(64, 67));
        gl.uniform3fv(skyP.u.u, f.subarray(68, 71));
        gl.uniform1f(skyP.u.time, f[19]);
        gl.uniform1f(skyP.u.wet, wet);
        gl.bindVertexArray(quad);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);

      // Puis ce qui se mélange : aperçus, chantiers, eau, balises et fumées.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, rings[ring].buffer);
      gl.useProgram(cardP.p);
      for (let id = 0; id < MODELS; id++) if (!models[id].leafy && models[id].cards) { drawOne(near, id, CARDS); drawOne(mixed, id, CARDS); }
      gl.useProgram(objP.p);
      for (let id = 0; id < MODELS; id++) if (id !== PUFF && id !== BEACON) drawOne(mixed, id, SOLID);
      gl.depthMask(false);
      gl.useProgram(waterP.p);
      if (f[EXTRA + 60]) drawOne(near, f[EXTRA + 60], SOLID);
      else if (!cave) drawTiles(waterVao, sea, (b, o) => boxSeen(eyePlanes, b, o, false));
      gl.useProgram(objP.p);
      drawOne(mixed, BEACON, SOLID);
      gl.uniform1f(objP.u.soft, 1);
      drawOne(near, PUFF, SOLID);
      drawOne(mixed, PUFF, SOLID);
      gl.uniform1f(objP.u.soft, 0);
      if (!wet) drop(f);
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(quad);
      // L'image anticrénelée ne sert plus une fois réduite : inutile de la garder en mémoire.
      const spent = () => gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, mips[0].fbo);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      const { w, h } = mips[1], ao = mips[4], shaded = !lite && quality > 0.6 && !wet;
      if (shaded) {
        gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        spent();
        pass(aoP, mips[3], [mips[0].depth], (u) => {
          gl.uniform1i(u.deep, FREE);
          gl.uniform3f(u.eye, f[16], f[17], f[18]);
          gl.uniform3fv(u.f, f.subarray(60, 63));
          gl.uniform3fv(u.r, f.subarray(64, 67));
          gl.uniform3fv(u.u, f.subarray(68, 71));
          gl.uniform2f(u.size, W, H);
        });
        pass(meanP, ao, [mips[3].tex], (u) => { gl.uniform1i(u.tex, FREE); gl.uniform2f(u.size, ao.w, ao.h); });
      } else spent();
      pass(blurP, mips[1], [mips[0].tex], (u) => { gl.uniform1i(u.tex, FREE); gl.uniform2f(u.dir, 1 / w, 0); gl.uniform1f(u.cut, 2.2 - 1.3 * night); });
      pass(blurP, mips[2], [mips[1].tex], (u) => { gl.uniform1i(u.tex, FREE); gl.uniform2f(u.dir, 0, 1 / h); gl.uniform1f(u.cut, 0); });
      pass(finalP, null, [mips[0].tex, mips[2].tex, ao.tex], (u) => {
        gl.uniform1i(u.tex, FREE); gl.uniform1i(u.glow, FREE + 1); gl.uniform1i(u.dark, FREE + 2);
        gl.uniform2f(u.size, ao.w, ao.h); gl.uniform1f(u.ao, shaded ? 1 : 0); gl.uniform1f(u.time, f[19] % 60); gl.uniform1f(u.exposure, f[ATMO + 3]);
      });
      return f;
    },
  };
}
