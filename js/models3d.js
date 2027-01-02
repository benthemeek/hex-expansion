/*
MODULE: models3d.js
ROLE: Library (used by view3d.js)
PURPOSE: The 3D pieces of the map: hex blocks, castles, armies (round columns), ships, trees, mountains, farms, barracks, harbours, watchtowers, ruins and clouds, built from a few simple solid shapes. Also the material that gives stone and grass their texture and makes flags wave, trees sway and ships rock (done by the graphics card).
INPUT: window.Models3D(THREE) -> {shapes, material, clock, ball ({value: 1} on a globe), tile(t) -> parts, high(t), tint(colour, mist, dark) -> [r, g, b], SIDE, DARK (territory borders), PALE, LAND (colours)}. t = {x, z, s: "v" seen / "m" remembered / "h" hidden, l land, o owner 0-5, t terrain or "", u building, f building not ready, c city, g capital, a army's seat, b ship's seat, n cut off, d starving, w: "" or a 1 or 0 per edge (1 = the outside of a territory, see frontier.js)}.
OUTPUT: window.Models3D. A part = {kind, m: 16 numbers (place), c: [r, g, b], v: [movement kind, x, y, z], w: "army" | "build" | ""}; high(t) = the height of the hex's top.
DEPENDENCIES: lib/three.min.js (passed in); no page elements.
*/
window.Models3D = (THREE) => {
"use strict";
const SIDE=[0,"#2f7bff","#ff4646","#ff951a","#a04df2"],DARK=[0,"#143a86","#8c1616","#944a04","#4c1f96"],PALE=[0,"#9dbdf0","#f0adad","#f2cf9d","#d3b6ef"];
const LAND={plain:"#5f9f3c",hill:"#8f9448",forest:"#3f8038",ruins:"#869a5e"},CALM=.62;   // CALM: how strong the colours are (1 = full)
// Every solid shape is one of these few, each drawn in a single go however many copies there are.
const hex=(r,b)=>{const s=new THREE.Shape();for(let i=0;i<6;i++){const a=Math.PI/3*i+Math.PI/6;s[i?"lineTo":"moveTo"](r*Math.cos(a),r*Math.sin(a))}s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:1-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:1});g.rotateX(-Math.PI/2);g.translate(0,b-1,0);return g};   // top at y=0, one unit deep
const roof=()=>{const s=new THREE.Shape();s.moveTo(-.5,0);s.lineTo(.5,0);s.lineTo(0,1);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);return g};
const hull=()=>{const s=new THREE.Shape();s.moveTo(-.5,-.22);s.lineTo(.2,-.22);s.quadraticCurveTo(.48,-.12,.6,0);s.quadraticCurveTo(.48,.12,.2,.22);s.lineTo(-.5,.22);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.18,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2});g.rotateX(-Math.PI/2);return g};
const tri=()=>{const s=new THREE.Shape();s.moveTo(0,0);s.lineTo(1,0);s.lineTo(0,1);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false});return g};
const up=g=>{g.translate(0,.5,0);return g};
const G={tile:hex(.93,.05),cap:hex(.8,.03),box:up(new THREE.BoxGeometry(1,1,1)),rod:up(new THREE.CylinderGeometry(.5,.5,1,14)),cone:up(new THREE.ConeGeometry(.5,1,14)),peak:up(new THREE.ConeGeometry(.5,1,6)),ball:new THREE.SphereGeometry(.5,18,12),dome:new THREE.SphereGeometry(.5,16,8,0,Math.PI*2,0,Math.PI/2),roof:roof(),hull:hull(),tri:tri(),cloth:(()=>{const g=new THREE.BoxGeometry(1,1,1,10,1,1);g.translate(.5,0,0);const P=g.attributes.position;for(let i=0;i<P.count;i++)P.setY(i,P.getY(i)*(1-P.getX(i)*.75));return g})(),ring:new THREE.TorusGeometry(.5,.07,6,20).rotateX(Math.PI/2)};

let out=[],what="";const dummy=new THREE.Object3D(),base=new THREE.Object3D();dummy.rotation.order="YXZ";base.add(dummy);
let soft=0,dark=0,move=0,pivot=[0,0,0];const moving=(k,x,y,z)=>{move=k;pivot=k?new THREE.Vector3(x,y,z).applyMatrix4((base.updateMatrixWorld(true),base.matrixWorld)).toArray():[0,0,0]};
const paints=new Map();
function paint(color){const k=color+soft+"/"+dark;let c=paints.get(k);if(!c){const q=new THREE.Color(color);if(soft)q.lerp(new THREE.Color("#93a3a6"),soft);if(dark)q.lerp(new THREE.Color("#0c0f14"),dark);
  const g=q.r*.3+q.g*.59+q.b*.11;q.setRGB(g+(q.r-g)*CALM,g+(q.g-g)*CALM,g+(q.b-g)*CALM).convertSRGBToLinear();c=[q.r,q.g,q.b];paints.set(k,c)}return c}
function put(kind,color,x,y,z,sx=1,sy=sx,sz=sx,ry=0,rz=0){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,rz);base.updateMatrixWorld(true);
 out.push({kind,m:dummy.matrixWorld.toArray(),c:paint(color),v:[move,...pivot],w:what})}
const at=(x,y,z,turn=0,size=1)=>{base.position.set(x,y,z);base.rotation.set(0,turn,0);base.scale.setScalar(size)};
const rnd=(t,n)=>{const v=Math.sin(t.x*12.9898+t.z*78.233+(t.i||0)*4.717+n*37.719)*43758.5453;return v-Math.floor(v)};

const flag=(x,y,z,c,h=.5)=>{const was=[move,pivot];if(move<0)moving(0);put("rod","#6b4a2b",x,y,z,.035,h,.035);if(!move)moving(2,x,y+h-.1,z);put("cloth",c,x,y+h-.11,z,.46,.2,.03);[move,pivot]=was};
const crown=(c,x,y,z,r,n)=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2+.4;put("box",c,x+Math.cos(a)*r,y,z+Math.sin(a)*r,.09,.1,.09,-a)}};
const DRAW={
castle(t){moving(-1,0,0,0);const w=t.g?"#dba21c":"#b9ab8d",d=t.g?"#a87410":"#8d7f65",c=SIDE[t.o]||"#8a8f9c",q=.42;
 for(const[x,z]of[[-q,-q],[q,-q],[-q,q],[q,q]]){put("rod",w,x,0,z,.28,.62,.28);put("rod",d,x,.62,z,.34,.07,.34);crown(w,x,.69,z,.13,5)}
 for(const s of[-1,1]){put("box",w,0,0,s*q,q*2,.4,.13);put("box",w,s*q,0,0,.13,.4,q*2);for(const k of[-.2,0,.2]){put("box",w,k,.4,s*q,.1,.09,.13);put("box",w,s*q,.4,k,.13,.09,.1)}}
 put("box","#6b4a2b",0,0,q+.06,.2,.2,.04);put("rod","#6b4a2b",0,.2,q+.045,.2,.001,.07);
 put("box",w,0,0,-.03,.4,.92,.4);put("box",d,0,.92,-.03,.47,.07,.47);for(const x of[-.18,0,.18])for(const z of[-.21,.15])put("box",w,x,.99,z,.1,.1,.1);
 put("box","#6b4a2b",0,.6,.175,.07,.15,.02);flag(0,.99,-.03,c,.62);moving(0)},
column(t){const c=SIDE[t.a],d="#"+new THREE.Color(c).multiplyScalar(.62).getHexString();
 put("rod","#ffffff",0,0,0,.64,.05,.64);put("rod",d,0,.05,0,.58,.46,.58);put("rod","#ffffff",0,.47,0,.64,.07,.64);put("rod",c,0,.5,0,.54,.06,.54);
 for(const s of[-1,1]){put("box","#ffffff",s*.085,.55,.0,.25,.03,.07,-s*.62);put("box","#ffffff",s*.075,.2,.285,.2,.06,.04,s*.27,-s*.6)}},
ship(t){const c=SIDE[t.b];moving(3,0,0,0);put("hull","#a8663a",0,-.06,0,1.15,1.1,1.15);put("box","#d99a5b",-.42,.16,0,.3,.14,.36);put("rod","#6b4a2b",.05,.1,0,.06,1.15,.06);
 put("box",c,.05,.42,.0,.05,.5,.74,.0);put("box","#fff",.085,.6,0,.02,.13,.74);put("rod","#6b4a2b",.05,.92,-.0,.05,.03,.05);put("tri","#fff6e0",.1,.34,-.02,.44,.62,.8);put("box",c,-.08,1.13,0,.26,.13,.03);moving(0)},
tree(t){moving(1,0,0,0);put("rod","#8a5a34",0,0,0,.13,.22,.13);put("cone","#1f9d55",0,.16,0,.62,.46,.62);put("cone","#27ae60",0,.4,0,.5,.42,.5);put("cone","#37c26f",0,.64,0,.36,.4,.36);moving(0)},
peak(t){put("peak","#a3abc4",0,0,0,1,1,1);put("peak","#ffffff",0,.655,0,.365,.365,.365)},
farm(t){for(let i=-2;i<=2;i++){put("box","#b9793c",0,0,i*.2,1.06-Math.abs(i)*.13,.04,.15);for(let k=-3;k<=3;k++)if(Math.abs(k)*.15<.52-Math.abs(i)*.06)put("ball",(k+i)&1?"#ffc61a":"#ffdb4d",k*.145,.09,i*.2,.13,.17,.12)}},
barracks(t){put("box","#e0a56a",0,0,0,.72,.3,.5);put("roof","#f4573b",0,.3,0,.62,.28,.84,Math.PI/2);put("box","#6b4a2b",-.14,0,.25,.16,.2,.03);put("box","#bfe8ff",.16,.1,.25,.13,.11,.03);flag(.3,.35,-.12,SIDE[t.o]||"#8a8f9c",.5)},
harbour(t){put("box","#d98f4f",-.1,0,-.1,.5,.36,.44);put("roof","#3a7fb5",-.1,.36,-.1,.56,.24,.58,Math.PI/2);put("box","#6b4a2b",-.1,0,.13,.15,.21,.03);
 put("box","#c98a52",.34,.03,.3,.34,.05,.62);for(const[x,z]of[[.2,.05],[.48,.05],[.2,.58],[.48,.58]])put("rod","#8a5a34",x,-.16,z,.07,.36,.07);put("box","#e8b04a",.34,.08,.2,.14,.13,.14,.3);put("rod","#e04b3a",-.42,0,.32,.16,.2,.16)},
tower(t){moving(-1,0,0,0);put("rod","#b9ab8d",0,0,0,.4,.85,.4);put("rod","#8d7f65",0,.85,0,.52,.09,.52);crown("#b9ab8d",0,.94,0,.21,7);put("box","#6b4a2b",0,0,.19,.13,.2,.04);put("box","#6b4a2b",0,.5,.19,.06,.15,.04);flag(0,.94,0,SIDE[t.o]||"#8a8f9c",.5);moving(0)},
ruins(t){moving(-1,0,0,0);const c="#98958a";put("box",c,0,0,-.38,.86,.38,.13);put("box",c,-.4,0,0,.13,.28,.7);put("box",c,.4,0,-.16,.13,.34,.4);put("box",c,-.27,0,.36,.3,.18,.13);put("box",c,.28,0,.36,.14,.12,.14,.5);put("rod",c,0,0,.05,.16,.34,.16);put("rod",c,.16,.05,.16,.14,.3,.14,.6,1.45);moving(0)}};

const mat=new THREE.MeshStandardMaterial({roughness:.62,metalness:0}),clock={value:0},ball={value:0};   // ball = 1: pieces stand on a globe round 0,0,0, so "up" is different for each
// Movement is done by the graphics card: trees bend more toward the top, flags ripple more toward the free end, ships rock.
mat.onBeforeCompile=s=>{s.uniforms.uT=clock;s.uniforms.uBall=ball;s.vertexShader="attribute vec4 aMove;uniform float uT;uniform float uBall;varying vec4 vS;varying vec3 vW;\n"+s.vertexShader.replace("#include <project_vertex>",`vec4 w4=instanceMatrix*vec4(transformed,1.);
 vec3 up=vec3(0.,1.,0.),ex=vec3(1.,0.,0.),ez=vec3(0.,0.,1.);
 if(uBall>.5&&dot(aMove.yzw,aMove.yzw)>.01){up=normalize(aMove.yzw);if(abs(up.y)<.999)ex=normalize(cross(vec3(0.,1.,0.),up));ez=cross(ex,up);}
 vec3 q=w4.xyz-aMove.yzw;q=vec3(dot(q,ex),dot(q,up),dot(q,ez));   // the place seen from the piece's own foot
 float h=q.y,f=aMove.y*.55+aMove.w*.35;
 if(aMove.x>2.5){float a=sin(uT*1.5+f)*.07,b=sin(uT*1.1+f*1.7)*.05;q.x-=h*a;q.y+=q.x*a+sin(uT*1.3+f)*.035;q.z+=h*b;}
 else if(aMove.x>1.5){float d=max(0.,q.x);q.z+=sin(d*13.-uT*6.5+f)*d*.26;q.y+=sin(d*9.-uT*5.+f)*d*.12;}
 else if(aMove.x>.5){float k=max(0.,h);k=k*k*.16;q.x+=(sin(uT*1.4+f)+.4*sin(uT*3.1+f*2.))*k;q.z+=sin(uT*1.1+f*1.3)*k*.6;}
 if(aMove.x>.5)w4.xyz=aMove.yzw+ex*q.x+up*q.y+ez*q.z;
 vS=vec4(q,aMove.x);vec3 wn=mat3(instanceMatrix)*objectNormal;vW=vec3(dot(wn,ex),dot(wn,up),dot(wn,ez));
 vec4 mvPosition=modelViewMatrix*w4;gl_Position=projectionMatrix*mvPosition;`);
s.fragmentShader=`varying vec4 vS;varying vec3 vW;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
`+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
 if(vS.w<-2.5){}
 else if(vS.w<-1.5)diffuseColor.rgb*=.84+.2*vn(vS.xz*3.+20.)+.14*vn(vS.xz*11.);
 else if(vS.w<-.5){vec3 n=normalize(vW);float grime=.8+.2*smoothstep(0.,.5,vS.y);
  if(abs(n.y)>.7)diffuseColor.rgb*=.86+.22*vn(vS.xz*14.);
  else{vec2 u=vec2(abs(n.x)>abs(n.z)?vS.z:vS.x,vS.y)+3.;u/=vec2(.15,.085);float row=floor(u.y);u.x+=mod(row,2.)*.5;vec2 f=fract(u),w=fwidth(u)*.8;
   float gap=min(smoothstep(.0,.1+w.x,min(f.x,1.-f.x)),smoothstep(.0,.16+w.y,min(f.y,1.-f.y))),far=clamp(1.2-max(w.x,w.y)*1.6,0.,1.);
   diffuseColor.rgb*=mix(.93,(.55+.45*gap)*(.84+.3*hs(vec2(floor(u.x),row))),far)*grime;}}`).replace("#include <output_fragment>","if(vS.w<-2.5)outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.8+.25*vn(vS.xz*.9)),.68);\n#include <output_fragment>")};

const LIFT={hill:.5,forest:.18,ruins:.06},high=t=>t.s==="h"?.34:!t.l?-.3:(LIFT[t.t]||0)+(t.c?.16:0);
function tile(t){out=[];what="";const y=high(t);soft=t.s==="m"?.4:0;dark=t.d?.45:0;at(t.x,y,t.z);
 if(t.w&&!t.i)for(let i=0;i<6;i++)if(t.w[i]==="1"){const a=Math.PI/3*i;put("box",DARK[t.o],Math.cos(a)*.765,-.02,Math.sin(a)*.765,.2,.14,1.02,-a)}   // a low wall round the territory
 if(t.s==="h"){moving(-3,0,0,0);put("tile","#b4bec8",0,0,0,1,1.1,1);for(let i=0;i<4;i++)put("ball",i%2?"#ccd3da":"#c2cad2",(rnd(t,i)-.5)*1.1,rnd(t,i+9)*.12,(rnd(t,i+5)-.5)*1.1,1.15+rnd(t,i+2)*.7,.44+rnd(t,i+3)*.3,1.1+rnd(t,i+4)*.5);moving(0);return out}
 const own=t.o>0&&t.o<5,col=own?(t.n?PALE:SIDE)[t.o]:null;
 if(!t.l){put("tile",col||"#2fa9df",0,0,0,1.06,1,1.06);if(col)put("cap","#49bdec",0,.045,0,.93,1,.93);
  if(!t.b&&rnd(t,1)<.5)for(const[a,b]of[[-.15,-.2],[.2,.22]])put("box","#d8f4ff",a,.05,b,.46,.02,.05,.15);
  if(t.b){what="army";at(t.x,y+.1,t.z,-.5);DRAW.ship(t);what=""}return out}
 put("tile",col||"#d8b074",0,0,0,1,1.25,1);moving(-2,0,0,0);put("cap",t.o===5||own?LAND[t.t||"plain"]:"#c9b676",0,.05,0,own?1:1.1,1,own?1:1.1);moving(0);
 const g=y+.055,busy=t.a&&(t.c||t.u||t.t);
 if(t.c){at(t.x-(t.a?.16:0),g,t.z-(t.a?.16:0),0,t.a?.84:1);DRAW.castle(t)}
 if(t.t==="hill"){const k=t.u||t.a;at(t.x-(k?.28:.14),g,t.z-.2,rnd(t,1),k?.82:1);DRAW.peak(t);if(!t.u||!t.a){at(t.x+.4,g,t.z-(k?.42:-.1),1+rnd(t,2),k?.45:.62);DRAW.peak(t)}}
 if(t.t==="forest"){const all=[[-.42,-.28,.95],[.05,-.5,.8],[.45,-.3,.9],[-.45,.22,.75],[.05,0,1],[.42,.28,.8],[-.05,.5,.7]],some=t.u||t.a?all.slice(0,t.u&&t.a?2:4):all;some.forEach(([a,b,s],i)=>{at(t.x+a,g,t.z+b,rnd(t,i)*3,s*(.9+rnd(t,i+3)*.25));DRAW.tree(t)})}
 if(t.t==="ruins"){at(t.x-(busy?.1:0),g,t.z-(busy?.12:0),0,busy?.8:1);DRAW.ruins(t)}
 if(t.u&&DRAW[t.u]){const k=t.t||t.a,was=soft;if(t.f)soft=Math.max(soft,.5);what="build";at(t.x+(t.t&&!t.a?.2:t.a&&t.u!=="farm"?-.18:0),g,t.z+(t.t?.2:t.a&&t.u!=="farm"?-.16:0),0,k&&t.u!=="farm"?.82:1);DRAW[t.u](t);what="";soft=was}
 if(t.a){what="army";at(t.x+(busy?.4:0),g,t.z+(busy?.42:0),0,busy?.82:1.1);DRAW.column(t);what=""}
 return out}
const tint=(c,s,k)=>{soft=s;dark=k;const r=paint(c);soft=dark=0;return r};
return{shapes:G,material:mat,clock,ball,tile,high,tint,SIDE,DARK,PALE,LAND};
};
