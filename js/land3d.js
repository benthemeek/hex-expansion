/*
MODULE: land3d.js
ROLE: Library (used by view3d.js)
PURPOSE: The blurred, unplayable 3D landscape round the board (sea, shores, fields, mountains). Historical scenarios continue the real coastline; other maps get invented land that joins up with the edge hexes the viewer has seen (never with hidden ones, so nothing leaks out).
INPUT: window.Land3D(THREE, scene) -> {paint(tiles, grid, half), show(on)}. tiles as in models3d.js; grid = a scenario's {lon0, lat0, dlon, dlat} or null; half = [half width, half depth] of the board.
OUTPUT: window.Land3D; paint puts one ground mesh in the scene, replacing the last.
DEPENDENCIES: lib/three.min.js (passed in); geo-world.js (window.GEO_WORLD) for real coastlines.
*/
window.Land3D = (THREE, scene) => {
"use strict";
const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b);return(hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
const wavy=(x,y)=>noise(x,y)*.55+noise(x*2.1+7,y*2.1+3)*.3+noise(x*4.3+1,y*4.3+9)*.15,ease=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v)};
const N=320,sharp=document.createElement("canvas"),view2=document.createElement("canvas"),tiny=document.createElement("canvas");sharp.width=sharp.height=N;view2.width=view2.height=N;
const tex=new THREE.CanvasTexture(view2);tex.encoding=THREE.sRGBEncoding;let land=null,T=[],M={},half=[1,1];
const COL=[[-1,"#1c7fbd"],[-.35,"#2b9dd6"],[-.06,"#5cc4e8"],[0,"#f0dfa4"],[.07,"#93ad62"],[.3,"#6b9a4b"],[.52,"#4b8345"],[.72,"#a6a277"],[.9,"#a9adbd"],[1.1,"#f4f7fb"]].map(([v,c])=>[v,[1,3,5].map(i=>parseInt(c.substr(i,2),16))]);
const ramp=v=>{let i=1;while(i<COL.length-1&&COL[i][0]<v)i++;const[a,c]=COL[i-1],[b,d]=COL[i],k=Math.min(1,Math.max(0,(v-a)/(b-a)));const o=c.map((e,j)=>e+(d[j]-e)*k),s=.62,g=o[0]*.3+o[1]*.59+o[2]*.11;return o.map(e=>g+(e-g)*s)};
function coast(W,H){const c=document.createElement("canvas");c.width=c.height=N;const x=c.getContext("2d",{willReadFrequently:true}),G=M.grid,o=T[0];   // the real outlines, drawn on the scenery's own grid
 const X=l=>((l-G.lon0)/G.dlon*Math.sqrt(3)+o.x+W)/(2*W)*N,Y=l=>((G.lat0-l)/G.dlat*1.5+o.z+H)/(2*H)*N;
 const fill=(L,f)=>{x.fillStyle=f;for(const P of L){x.beginPath();P.forEach(([a,b],i)=>x[i?"lineTo":"moveTo"](X(a),Y(b)));x.fill()}};x.fillStyle="#000";x.fillRect(0,0,N,N);fill(window.GEO_WORLD.land,"#fff");fill(window.GEO_WORLD.lakes,"#000");
 const s=document.createElement("canvas");s.width=s.height=N/4;const y=s.getContext("2d");y.imageSmoothingQuality="high";y.drawImage(c,0,0,N/4,N/4);x.imageSmoothingQuality="high";x.drawImage(s,0,0,N,N);return x.getImageData(0,0,N,N).data}
function scenery(){if(land){scene.remove(land);land.geometry.dispose()}
 const W=half[0]+34,H=half[1]+34,real=M.grid?coast(W,H):null,px=sharp.getContext("2d"),img=px.createImageData(N,N),up=new Float32Array(N*N);
 // Distance to the nearest playable hex, and whether the seen edge nearby is land: looked up through a coarse grid of hexes.
 const cell=new Map();for(const t of T){const k=Math.round(t.x/3)+","+Math.round(t.z/3);(cell.get(k)||cell.set(k,[]).get(k)).push(t)}
 const near=(x,z)=>{let d=99,s=0,w=0;const a=Math.round(x/3),b=Math.round(z/3);for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const t of cell.get((a+i)+","+(b+j))||[]){const q=Math.hypot(t.x-x,t.z-z);if(q<d)d=q;if(q<5&&t.s!=="h"){const k=1/(q*q*q+.2);s+=(t.l?1:-1)*k;w+=k}}return[d,w?s/w:0,w>0]};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+.5)/N*2*W-W,z=(j+.5)/N*2*H-H,n=j*N+i,[d,edge,seen]=near(x,z);
  let v=real?real[n*4]/127.5-1:(wavy(x*.085+20,z*.085+40)-.47)*5;
  if(seen)v+=(edge-v)*(1-ease(1.2,4.8,d));
  const hill=wavy(x*.13+60,z*.13+10),e=v<0?Math.max(-1,v)*(.6+.4*ease(0,12,d)):.05+Math.min(1,v)*(.16+ease(.44,.72,hill)*1.15*ease(1.5,8,d));up[n]=d<1.1?-.6:e}
 for(let n=0;n<N*N;n++){const i=n%N,j=n/N|0,e=up[n],l=i&&j?(up[n-1]-e+(up[n-N]-e)):0,c=ramp(e+(hash(i,j)-.5)*.05),b=1-Math.max(-.16,Math.min(.16,l*(e>0?1.6:0)));
  const f=Math.max(Math.abs(i/N*2-1),0),g=Math.abs(j/N*2-1),a=1-ease(.62,1,Math.hypot(f**3,g**3)**(1/3));
  img.data[n*4]=c[0]*b;img.data[n*4+1]=c[1]*b;img.data[n*4+2]=c[2]*b;img.data[n*4+3]=255*a}
 px.putImageData(img,0,0);paint();
 const g=new THREE.PlaneGeometry(2*W,2*H,159,159);g.rotateX(-Math.PI/2);const P=g.attributes.position;
 for(let k=0;k<P.count;k++){const i=Math.min(N-1,Math.round((P.getX(k)+W)/(2*W)*N)),j=Math.min(N-1,Math.round((P.getZ(k)+H)/(2*H)*N)),e=up[j*N+i];P.setY(k,near(P.getX(k),P.getZ(k))[0]<1.5?-.85:-.42+Math.max(0,e)*2.1)}
 g.computeVertexNormals();land=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:tex,transparent:true}));land.receiveShadow=true;land.renderOrder=-1;scene.add(land)}
function paint(){const b=5,k=Math.round(N/(1+b*.55)),x=view2.getContext("2d");tiny.width=tiny.height=k;const y=tiny.getContext("2d");y.imageSmoothingQuality=x.imageSmoothingQuality="high";y.drawImage(sharp,0,0,k,k);x.clearRect(0,0,N,N);x.drawImage(tiny,0,0,N,N);tex.needsUpdate=true}


return{show(on){if(land)land.visible=on},paint(tiles,grid,h){T=tiles;M={grid:grid&&window.GEO_WORLD?grid:null};half=h;scenery()}};
};
