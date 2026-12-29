(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();function pr(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=Math.imul(t^t>>>15,t|1);return(((e=e+Math.imul(e^e>>>7,e|61)^e)^e>>>14)>>>0)/4294967296}}var us=[`jawOpen`,`jawForward`,`jawLeft`,`jawRight`,`mouthClose`,`mouthFunnel`,`mouthPucker`,`mouthRollUpper`,`mouthRollLower`,`mouthShrugUpper`,`mouthShrugLower`,`browInnerUp`,...[`mouthStretch`,`mouthSmile`,`mouthPress`,`mouthLowerDown`,`mouthUpperUp`,`mouthFrown`,`browDown`,`browOuterUp`,`cheekSquint`,`eyeBlink`,`eyeWide`,`eyeSquint`,`eyeLookUp`,`eyeLookDown`,`eyeLookIn`,`eyeLookOut`].flatMap(e=>[`${e}Left`,`${e}Right`])],uu=[`jawOpen`,`eyeBlinkLeft`,`eyeBlinkRight`],sp=(e,t,n)=>e<t?t:e>n?n:e,i=(e,t,n)=>{let r=sp((n-e)/(t-e),0,1);return r*r*(3-2*r)},a=(e,t,n,r)=>t+(e-t)*Math.exp(-r/Math.max(n,1e-4)),o={jaw:0,round:0,wide:0,close:0,funnel:0,press:0},s=Math.PI/180,c=class{pose={weights:Object.fromEntries(us.map(e=>[e,0])),headYaw:0,headPitch:0,headRoll:0,eyeYaw:0,eyePitch:0,breath:0};override=null;rng=pr(77);time=0;nextBlink=1.8;blinkAt=-1;closeFor=.09;openFor=.13;smile=0;smileUntil=-1;nodAt=-1;nodSize=0;headYaw=0;headPitch=0;eyeYaw=0;eyePitch=0;saccade={x:0,y:0,next:0};focus=0;think=0;yawNow=0;yawFrom=0;yawTo=0;yawAt=1;speechNodAt=0;lastPhase=`idle`;gesture(e){e===`smile`?this.smileUntil=this.time+3.4:e===`nod`?this.nod(6):(this.smileUntil=-1,this.nodAt=-1)}nod(e){(this.nodAt<0||this.time-this.nodAt>.9)&&(this.nodAt=this.time,this.nodSize=e*s)}blinkNow(){this.blinkAt=this.time}cancelSpeech(){this.nodAt=-1,this.speechNodAt=0}blinkValue(){let e=this.time-this.blinkAt;return this.blinkAt<0||e>this.closeFor+this.openFor+.02?0:e<this.closeFor?i(0,this.closeFor,e):1-i(this.closeFor+.02,this.closeFor+.02+this.openFor,e)}update(e,t){let n=Math.min(e,.1);this.time+=n;let r=this.time,o=this.rng;t.phase!==this.lastPhase&&(t.phase===`listening`&&this.lastPhase!==`listening`&&this.nod(1.6),t.phase===`speaking`&&(this.speechNodAt=r+2.2+o()*2),this.lastPhase=t.phase),r>=this.nextBlink&&(this.blinkAt=r,this.closeFor=.07+o()*.04,this.openFor=.1+o()*.06,this.nextBlink=r+2.8+o()*3.7),r>=this.saccade.next&&(this.saccade.x=(o()-.5)*1.3*s,this.saccade.y=(o()-.5)*.8*s,this.saccade.next=r+.9+o()*2.4),t.phase===`speaking`&&this.speechNodAt&&r>this.speechNodAt&&(this.nod(2.4),this.speechNodAt=r+5+o()*4);let c=t.yaw*s;c!==this.yawTo&&(this.yawFrom=this.yawNow,this.yawTo=c,this.yawAt=0),this.yawAt=Math.min(1,this.yawAt+n/.45),this.yawNow=this.yawFrom+(this.yawTo-this.yawFrom)*i(0,1,this.yawAt);let l=this.yawTo!==0;this.focus=a(this.focus,+(t.phase===`listening`||t.phase===`interrupted`),.12,n),this.think=a(this.think,+(t.phase===`thinking`),.18,n);let u=t.gaze?sp(t.gaze.x,-1,1):0,d=t.gaze?sp(t.gaze.y,-1,1):0,f=+!l*(1-.8*this.focus),p=t.reducedMotion?.35:1;this.headYaw=a(this.headYaw,u*6*s*f*p,.3,n),this.headPitch=a(this.headPitch,(d*3*f*p-1.6*this.think)*s,.3,n),this.eyeYaw=a(this.eyeYaw,u*10*s*f-(l?this.yawNow*.35:0),.11,n),this.eyePitch=a(this.eyePitch,d*6*s*f-5*s*this.think,.11,n);let m=this.nodAt<0?1:(r-this.nodAt)/.72,h=m>=1?0:Math.sin(m*Math.PI)**2*this.nodSize;m>=1&&(this.nodAt=-1),this.smile=a(this.smile,r<this.smileUntil?.72:0,r<this.smileUntil?.16:.42,n);let g=.5+.5*Math.sin(r*1.42),_=p*(t.phase===`speaking`?1.5:1),v=this.pose,y=v.weights,b=y.jawOpen;for(let e of us)y[e]=0;v.breath=t.reducedMotion?.5:g,v.headYaw=this.yawNow+this.headYaw+Math.sin(r*.37)*.35*s*_,v.headPitch=this.headPitch-h+Math.sin(r*.29+1)*.28*s*_,v.headRoll=(Math.sin(r*.23+2)*.35*_+.9*this.focus)*s,v.eyeYaw=this.eyeYaw+this.saccade.x*p,v.eyePitch=this.eyePitch+this.saccade.y*p;let x=.09+this.smile;for(let e of[`Left`,`Right`])y[`mouthSmile${e}`]=x*(e===`Left`?1:.94),y[`cheekSquint${e}`]=this.smile*.45,y[`eyeSquint${e}`]=this.smile*.3+.05*this.think;y.browInnerUp=.1*this.focus+.14*this.think+.1*t.energy;let S=t.mouth;y.jawOpen=Math.max(S.jaw*(1-.92*S.close),b-e*9),y.mouthClose=S.close*.55*S.jaw,y.mouthPucker=S.round,y.mouthFunnel=S.funnel;for(let e of[`Left`,`Right`])y[`mouthStretch${e}`]=S.wide*.75,y[`mouthPress${e}`]=Math.max(S.press,S.close*.65),y[`mouthLowerDown${e}`]=S.jaw*.22*(1-S.close)+S.wide*.16,y[`mouthUpperUp${e}`]=S.jaw*.12*(1-S.close);let C=this.blinkValue(),w=v.eyePitch/(20*s);for(let e of[`Left`,`Right`])y[`eyeBlink${e}`]=Math.max(.09+.1*this.think,C),y[`eyeLookDown${e}`]=sp(-w,0,1),y[`eyeLookUp${e}`]=sp(w,0,1),y[`eyeWide${e}`]=.1*this.focus;if(this.override)for(let[e,t]of Object.entries(this.override))e in y&&t!==void 0&&(y[e]=t);return function(e){let t=e.weights;for(let e of us)t[e]=Number.isFinite(t[e])?sp(t[e],0,1):0;t.jawOpen=Math.min(t.jawOpen,.62),t.jawOpen*=1-.8*t.mouthClose;let n=Math.max(t.mouthPucker,t.mouthFunnel);for(let e of[`Left`,`Right`])t[`mouthSmile${e}`]*=1-.75*n,t[`mouthStretch${e}`]*=1-.85*n,t[`eyeWide${e}`]*=1-t[`eyeBlink${e}`],t[`eyeSquint${e}`]*=1-t[`eyeBlink${e}`],t[`eyeLookDown${e}`]*=1-t[`eyeBlink${e}`],t[`eyeLookUp${e}`]*=1-t[`eyeBlink${e}`];return e.headYaw=sp(e.headYaw,-.62,.62),e.headPitch=sp(e.headPitch,-.35,.35),e.headRoll=sp(e.headRoll,-.2,.2),e.eyeYaw=sp(e.eyeYaw,-.45,.45),e.eyePitch=sp(e.eyePitch,-.3,.3),e}(v)}},l=`attached`,u=1e3,d=1001,f=1002,p=1003,m=1004,h=1005,g=1006,_=1007,v=1008,y=1009,b=1010,x=1011,S=1012,C=1013,w=1014,T=1015,E=1016,D=1017,O=1018,k=1020,A=35902,j=35899,M=1021,N=1022,ee=1023,P=1026,te=1027,F=1028,ne=1029,re=1030,ie=1031,ae=1033,oe=33776,se=33777,ce=33778,le=33779,ue=35840,de=35841,fe=35842,pe=35843,me=36196,he=37492,ge=37496,_e=37488,ve=37489,ye=37490,be=37491,xe=37808,Se=37809,Ce=37810,we=37811,Te=37812,Ee=37813,et=37814,tt=37815,nt=37816,rt=37817,it=37818,at=37819,ot=37820,st=37821,ct=36492,lt=36494,I=36495,ut=36283,dt=36284,ft=36285,L=36286,pt=2300,R=2301,z=2302,mt=2303,ht=2400,gt=2401,_t=2402,vt=2500,yt=3200,bt=`srgb`,xt=`srgb-linear`,St=`linear`,Ct=`srgb`,wt=7680,Tt=35044,Et=2e3;function en(e){return document.createElementNS(`http://www.w3.org/1999/xhtml`,e)}var tn={};function nn(...e){let t=`THREE.`+e.shift();console.log(t,...e)}function rn(e){let t=e[0];if(typeof t==`string`&&t.startsWith(`TSL:`)){let t=e[1];t&&t.isStackTrace?e[0]+=` `+t.getLocation():e[1]=`Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.`}return e}function B(...e){e=rn(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.warn(n.getError(t)):console.warn(t,...e)}}function V(...e){e=rn(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.error(n.getError(t)):console.error(t,...e)}}function an(...e){let t=e.join(` `);t in tn||(tn[t]=!0,B(...e))}var on={0:0,2:6,4:4,3:5,1:1,6:2,7:7,5:3},sn=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n!==void 0&&n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let r=n[e];if(r!==void 0){let e=r.indexOf(t);e!==-1&&r.splice(e,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let t=n.slice(0);for(let n=0,r=t.length;n<r;n++)t[n].call(this,e);e.target=null}}},cn=`00.01.02.03.04.05.06.07.08.09.0a.0b.0c.0d.0e.0f.10.11.12.13.14.15.16.17.18.19.1a.1b.1c.1d.1e.1f.20.21.22.23.24.25.26.27.28.29.2a.2b.2c.2d.2e.2f.30.31.32.33.34.35.36.37.38.39.3a.3b.3c.3d.3e.3f.40.41.42.43.44.45.46.47.48.49.4a.4b.4c.4d.4e.4f.50.51.52.53.54.55.56.57.58.59.5a.5b.5c.5d.5e.5f.60.61.62.63.64.65.66.67.68.69.6a.6b.6c.6d.6e.6f.70.71.72.73.74.75.76.77.78.79.7a.7b.7c.7d.7e.7f.80.81.82.83.84.85.86.87.88.89.8a.8b.8c.8d.8e.8f.90.91.92.93.94.95.96.97.98.99.9a.9b.9c.9d.9e.9f.a0.a1.a2.a3.a4.a5.a6.a7.a8.a9.aa.ab.ac.ad.ae.af.b0.b1.b2.b3.b4.b5.b6.b7.b8.b9.ba.bb.bc.bd.be.bf.c0.c1.c2.c3.c4.c5.c6.c7.c8.c9.ca.cb.cc.cd.ce.cf.d0.d1.d2.d3.d4.d5.d6.d7.d8.d9.da.db.dc.dd.de.df.e0.e1.e2.e3.e4.e5.e6.e7.e8.e9.ea.eb.ec.ed.ee.ef.f0.f1.f2.f3.f4.f5.f6.f7.f8.f9.fa.fb.fc.fd.fe.ff`.split(`.`),ln=1234567,un=Math.PI/180,dn=180/Math.PI;function fn(){let e=Math.random()*0xffffffff|0,t=Math.random()*0xffffffff|0,n=Math.random()*0xffffffff|0,r=Math.random()*0xffffffff|0;return(cn[e&255]+cn[e>>8&255]+cn[e>>16&255]+cn[e>>24&255]+`-`+cn[t&255]+cn[t>>8&255]+`-`+cn[t>>16&15|64]+cn[t>>24&255]+`-`+cn[n&63|128]+cn[n>>8&255]+`-`+cn[n>>16&255]+cn[n>>24&255]+cn[r&255]+cn[r>>8&255]+cn[r>>16&255]+cn[r>>24&255]).toLowerCase()}function H(e,t,n){return Math.max(t,Math.min(n,e))}function pn(e,t){return(e%t+t)%t}function mn(e,t,n){return(1-n)*e+n*t}function hn(e){return 2**Math.floor(Math.log2(e))}function gn(e){switch(e.constructor){case Uint32Array:return 0xffffffff;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 0x7fffffff;case Int16Array:return 32767;case Int8Array:return 127}}function _n(e,t){if(t.constructor===Float32Array||typeof Float16Array<`u`&&t.constructor===Float16Array)return e;let n=gn(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.max(e/n,-1)}function vn(e,t){if(t.constructor===Float32Array||typeof Float16Array<`u`&&t.constructor===Float16Array)return e;let n=gn(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.round(e*n)}var yn={DEG2RAD:un,RAD2DEG:dn,generateUUID:fn,clamp:H,euclideanModulo:pn,mapLinear:function(e,t,n,r,i){return r+(e-t)*(i-r)/(n-t)},inverseLerp:function(e,t,n){return e===t?0:(n-e)/(t-e)},lerp:mn,damp:function(e,t,n,r){return mn(e,t,1-Math.exp(-n*r))},pingpong:function(e,t=1){return t-Math.abs(pn(e,t*2)-t)},smoothstep:function(e,t,n){return e<=t?0:e>=n?1:(e=(e-t)/(n-t))*e*(3-2*e)},smootherstep:function(e,t,n){return e<=t?0:e>=n?1:(e=(e-t)/(n-t))*e*e*(e*(e*6-15)+10)},randInt:function(e,t){return e+Math.floor(Math.random()*(t-e+1))},randFloat:function(e,t){return e+Math.random()*(t-e)},randFloatSpread:function(e){return e*(.5-Math.random())},seededRandom:function(e){e!==void 0&&(ln=e);let t=ln+=0x6d2b79f5;return t=Math.imul(t^t>>>15,t|1),(((t^=t+Math.imul(t^t>>>7,t|61))^t>>>14)>>>0)/4294967296},degToRad:function(e){return e*un},radToDeg:function(e){return e*dn},isPowerOfTwo:function(e){return e>0&&Number.isInteger(e)&&2**Math.round(Math.log2(e))===e},ceilPowerOfTwo:function(e){return 2**Math.ceil(Math.log2(e))},floorPowerOfTwo:hn,setQuaternionFromProperEuler:function(e,t,n,r,i){let a=Math.cos,o=Math.sin,s=a(n/2),c=o(n/2),l=a((t+r)/2),u=o((t+r)/2),d=a((t-r)/2),f=o((t-r)/2),p=a((r-t)/2),m=o((r-t)/2);switch(i){case`XYX`:e.set(s*u,c*d,c*f,s*l);break;case`YZY`:e.set(c*f,s*u,c*d,s*l);break;case`ZXZ`:e.set(c*d,c*f,s*u,s*l);break;case`XZX`:e.set(s*u,c*m,c*p,s*l);break;case`YXY`:e.set(c*p,s*u,c*m,s*l);break;case`ZYZ`:e.set(c*m,c*p,s*u,s*l);break;default:B(`MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: `+i)}},normalize:vn,denormalize:_n},U=class{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw Error(`THREE.Vector2: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw Error(`THREE.Vector2: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6],this.y=r[1]*t+r[4]*n+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=H(this.x,e.x,t.x),this.y=H(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=H(this.x,e,t),this.y=H(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(H(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(H(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),r=Math.sin(t),i=this.x-e.x,a=this.y-e.y;return this.x=i*n-a*r+e.x,this.y=i*r+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},bn=class{constructor(e=0,t=0,n=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=r}static slerpFlat(e,t,n,r,i,a,o){let s=n[r+0],c=n[r+1],l=n[r+2],u=n[r+3],d=i[a+0],f=i[a+1],p=i[a+2],m=i[a+3];if(u!==m||s!==d||c!==f||l!==p){let e=s*d+c*f+l*p+u*m;e<0&&(d=-d,f=-f,p=-p,m=-m,e=-e);let t=1-o;if(e<.9995){let n=Math.acos(e),r=Math.sin(n);t=Math.sin(t*n)/r,o=Math.sin(o*n)/r,s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o}else{s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o;let e=1/Math.sqrt(s*s+c*c+l*l+u*u);s*=e,c*=e,l*=e,u*=e}}e[t]=s,e[t+1]=c,e[t+2]=l,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,r,i,a){let o=n[r],s=n[r+1],c=n[r+2],l=n[r+3],u=i[a],d=i[a+1],f=i[a+2],p=i[a+3];return e[t]=o*p+l*u+s*f-c*d,e[t+1]=s*p+l*d+c*u-o*f,e[t+2]=c*p+l*f+o*d-s*u,e[t+3]=l*p-o*u-s*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,r){return this._x=e,this._y=t,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,r=e._y,i=e._z,a=e._order,o=Math.cos,s=Math.sin,c=o(n/2),l=o(r/2),u=o(i/2),d=s(n/2),f=s(r/2),p=s(i/2);switch(a){case`XYZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`YXZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`ZXY`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`ZYX`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`YZX`:this._x=d*l*u+c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u-d*f*p;break;case`XZY`:this._x=d*l*u-c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u+d*f*p;break;default:B(`Quaternion: .setFromEuler() encountered an unknown order: `+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,r=Math.sin(n);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],r=t[4],i=t[8],a=t[1],o=t[5],s=t[9],c=t[2],l=t[6],u=t[10],d=n+o+u;if(d>0){let e=.5/Math.sqrt(d+1);this._w=.25/e,this._x=(l-s)*e,this._y=(i-c)*e,this._z=(a-r)*e}else if(n>o&&n>u){let e=2*Math.sqrt(1+n-o-u);this._w=(l-s)/e,this._x=.25*e,this._y=(r+a)/e,this._z=(i+c)/e}else if(o>u){let e=2*Math.sqrt(1+o-n-u);this._w=(i-c)/e,this._x=(r+a)/e,this._y=.25*e,this._z=(s+l)/e}else{let e=2*Math.sqrt(1+u-n-o);this._w=(a-r)/e,this._x=(i+c)/e,this._y=(s+l)/e,this._z=.25*e}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0):(this._x=0,this._y=-e.z,this._z=e.y)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x),this._w=n,this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(H(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let r=Math.min(1,t/n);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x*=e,this._y*=e,this._z*=e,this._w*=e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=t._x,s=t._y,c=t._z,l=t._w;return this._x=n*l+a*o+r*c-i*s,this._y=r*l+a*s+i*o-n*c,this._z=i*l+a*c+n*s-r*o,this._w=a*l-n*o-r*s-i*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,r=-r,i=-i,a=-a,o=-o);let s=1-t;if(o<.9995){let e=Math.acos(o),c=Math.sin(e);s=Math.sin(s*e)/c,t=Math.sin(t*e)/c,this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this._onChangeCallback()}else this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),i=Math.sqrt(n);return this.set(r*Math.sin(e),r*Math.cos(e),i*Math.sin(t),i*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},W=class{static{this.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw Error(`THREE.Vector3: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw Error(`THREE.Vector3: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Sn.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Sn.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6]*r,this.y=i[1]*t+i[4]*n+i[7]*r,this.z=i[2]*t+i[5]*n+i[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=e.elements,a=1/(i[3]*t+i[7]*n+i[11]*r+i[15]);return this.x=(i[0]*t+i[4]*n+i[8]*r+i[12])*a,this.y=(i[1]*t+i[5]*n+i[9]*r+i[13])*a,this.z=(i[2]*t+i[6]*n+i[10]*r+i[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,r=this.z,i=e.x,a=e.y,o=e.z,s=e.w,c=2*(a*r-o*n),l=2*(o*t-i*r),u=2*(i*n-a*t);return this.x=t+s*c+a*u-o*l,this.y=n+s*l+o*c-i*u,this.z=r+s*u+i*l-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[4]*n+i[8]*r,this.y=i[1]*t+i[5]*n+i[9]*r,this.z=i[2]*t+i[6]*n+i[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=H(this.x,e.x,t.x),this.y=H(this.y,e.y,t.y),this.z=H(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=H(this.x,e,t),this.y=H(this.y,e,t),this.z=H(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(H(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,r=e.y,i=e.z,a=t.x,o=t.y,s=t.z;return this.x=r*s-i*o,this.y=i*a-n*s,this.z=n*o-r*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return xn.copy(this).projectOnVector(e),this.sub(xn)}reflect(e){return this.sub(xn.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(H(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,r=this.z-e.z;return t*t+n*n+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let r=Math.sin(t)*e;return this.x=r*Math.sin(n),this.y=Math.cos(t)*e,this.z=r*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},xn=new W,Sn=new bn,G=class{static{this.prototype.isMatrix3=!0}constructor(e,t,n,r,i,a,o,s,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c)}set(e,t,n,r,i,a,o,s,c){let l=this.elements;return l[0]=e,l[1]=r,l[2]=o,l[3]=t,l[4]=i,l[5]=s,l[6]=n,l[7]=a,l[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[3],s=n[6],c=n[1],l=n[4],u=n[7],d=n[2],f=n[5],p=n[8],m=r[0],h=r[3],g=r[6],_=r[1],v=r[4],y=r[7],b=r[2],x=r[5],S=r[8];return i[0]=a*m+o*_+s*b,i[3]=a*h+o*v+s*x,i[6]=a*g+o*y+s*S,i[1]=c*m+l*_+u*b,i[4]=c*h+l*v+u*x,i[7]=c*g+l*y+u*S,i[2]=d*m+f*_+p*b,i[5]=d*h+f*v+p*x,i[8]=d*g+f*y+p*S,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8];return t*a*l-t*o*c-n*i*l+n*o*s+r*i*c-r*a*s}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=l*a-o*c,d=o*s-l*i,f=c*i-a*s,p=t*u+n*d+r*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let m=1/p;return e[0]=u*m,e[1]=(r*c-l*n)*m,e[2]=(o*n-r*a)*m,e[3]=d*m,e[4]=(l*t-r*s)*m,e[5]=(r*i-o*t)*m,e[6]=f*m,e[7]=(n*s-c*t)*m,e[8]=(a*t-n*i)*m,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,r,i,a,o){let s=Math.cos(i),c=Math.sin(i);return this.set(n*s,n*c,-n*(s*a+c*o)+a+e,-r*c,r*s,-r*(-c*a+s*o)+o+t,0,0,1),this}scale(e,t){return an(`Matrix3: .scale() is deprecated. Use .makeScale() instead.`),this.premultiply(Cn.makeScale(e,t)),this}rotate(e){return an(`Matrix3: .rotate() is deprecated. Use .makeRotation() instead.`),this.premultiply(Cn.makeRotation(-e)),this}translate(e,t){return an(`Matrix3: .translate() is deprecated. Use .makeTranslation() instead.`),this.premultiply(Cn.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<9;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Cn=new G,wn=new G().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Tn=new G().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715),K=function(){let e={enabled:!0,workingColorSpace:xt,spaces:{},convert:function(e,t,n){return this.enabled===!1||t===n||!t||!n||(this.spaces[t].transfer===`srgb`&&(e.r=En(e.r),e.g=En(e.g),e.b=En(e.b)),this.spaces[t].primaries!==this.spaces[n].primaries&&(e.applyMatrix3(this.spaces[t].toXYZ),e.applyMatrix3(this.spaces[n].fromXYZ)),this.spaces[n].transfer===`srgb`&&(e.r=er(e.r),e.g=er(e.g),e.b=er(e.b))),e},workingToColorSpace:function(e,t){return this.convert(e,this.workingColorSpace,t)},colorSpaceToWorking:function(e,t){return this.convert(e,t,this.workingColorSpace)},getPrimaries:function(e){return this.spaces[e].primaries},getTransfer:function(e){return e===``?St:this.spaces[e].transfer},getToneMappingMode:function(e){return this.spaces[e].outputColorSpaceConfig.toneMappingMode||`standard`},getLuminanceCoefficients:function(e,t=this.workingColorSpace){return e.fromArray(this.spaces[t].luminanceCoefficients)},define:function(e){Object.assign(this.spaces,e)},_getMatrix:function(e,t,n){return e.copy(this.spaces[n].fromXYZ).multiply(this.spaces[t].toXYZ)},_getDrawingBufferColorSpace:function(e){return this.spaces[e].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(e=this.workingColorSpace){return this.spaces[e].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],n=[.2126,.7152,.0722],r=[.3127,.329];return e.define({[xt]:{primaries:t,whitePoint:r,transfer:St,toXYZ:wn,fromXYZ:Tn,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:bt},outputColorSpaceConfig:{drawingBufferColorSpace:bt}},[bt]:{primaries:t,whitePoint:r,transfer:Ct,toXYZ:wn,fromXYZ:Tn,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:bt}}}),e}();function En(e){return e<.04045?e*.0773993808:(e*.9478672986+.0521327014)**2.4}function er(e){return e<.0031308?e*12.92:1.055*e**.41666-.055}var tr,nr=class{static getDataURL(e,t=`image/png`){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>`u`)return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{tr===void 0&&(tr=en(`canvas`)),tr.width=e.width,tr.height=e.height;let t=tr.getContext(`2d`);e instanceof ImageData?t.putImageData(e,0,0):t.drawImage(e,0,0,e.width,e.height),n=tr}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap){let t=en(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`);n.drawImage(e,0,0,e.width,e.height);let r=n.getImageData(0,0,e.width,e.height),i=r.data;for(let e=0;e<i.length;e++)i[e]=En(i[e]/255)*255;return n.putImageData(r,0,0),t}if(e.data){let t=e.data.slice(0);for(let e=0;e<t.length;e++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[e]=Math.floor(En(t[e]/255)*255):t[e]=En(t[e]);return{data:t,width:e.width,height:e.height}}return B(`ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.`),e}},rr=0,ir=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:rr++}),this.uuid=fn(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<`u`&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<`u`&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t===null?e.set(0,0,0):e.set(t.width||0,t.height||0,t.depth||0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:``},r=this.data;if(r!==null){let e;if(Array.isArray(r)){e=[];for(let t=0,n=r.length;t<n;t++)r[t].isDataTexture?e.push(ar(r[t].image)):e.push(ar(r[t]))}else e=ar(r);n.url=e}return t||(e.images[this.uuid]=n),n}};function ar(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap?nr.getDataURL(e):e.data?{data:Array.from(e.data),width:e.width,height:e.height,type:e.data.constructor.name}:(B(`Texture: Unable to serialize Texture.`),{})}var or=0,sr=new W,cr=class e extends sn{constructor(t=e.DEFAULT_IMAGE,n=e.DEFAULT_MAPPING,r=d,i=d,a=g,o=v,s=ee,c=y,l=e.DEFAULT_ANISOTROPY,u=``){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:or++}),this.uuid=fn(),this.name=``,this.source=new ir(t),this.mipmaps=[],this.mapping=n,this.channel=0,this.wrapS=r,this.wrapT=i,this.magFilter=a,this.minFilter=o,this.anisotropy=l,this.format=s,this.internalFormat=null,this.type=c,this.offset=new U(0,0),this.repeat=new U(1,1),this.center=new U(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new G,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(sr).x}get height(){return this.source.getSize(sr).y}get depth(){return this.source.getSize(sr).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){B(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?B(`Texture.setValues(): property '${t}' does not exist.`):r&&n&&r.isVector2&&n.isVector2||r&&n&&r.isVector3&&n.isVector3||r&&n&&r.isMatrix3&&n.isMatrix3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:`Texture`,generator:`Texture.toJSON`},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:`dispose`})}transformUv(e){if(this.mapping!==300)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case u:e.x-=Math.floor(e.x);break;case d:e.x=e.x<0?0:1;break;case f:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x-=Math.floor(e.x)}if(e.y<0||e.y>1)switch(this.wrapT){case u:e.y-=Math.floor(e.y);break;case d:e.y=e.y<0?0:1;break;case f:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y-=Math.floor(e.y)}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};cr.DEFAULT_IMAGE=null,cr.DEFAULT_MAPPING=300,cr.DEFAULT_ANISOTROPY=1;var lr=class{static{this.prototype.isVector4=!0}constructor(e=0,t=0,n=0,r=1){this.x=e,this.y=t,this.z=n,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,r){return this.x=e,this.y=t,this.z=n,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw Error(`THREE.Vector4: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw Error(`THREE.Vector4: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w===void 0?1:e.w,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*r+a[12]*i,this.y=a[1]*t+a[5]*n+a[9]*r+a[13]*i,this.z=a[2]*t+a[6]*n+a[10]*r+a[14]*i,this.w=a[3]*t+a[7]*n+a[11]*r+a[15]*i,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){let t=H(e.w,-1,1);this.w=2*Math.acos(t);let n=Math.sqrt(1-t*t);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/n,this.y=e.y/n,this.z=e.z/n),this}setAxisAngleFromRotationMatrix(e){let t,n,r,i,a=e.elements,o=a[0],s=a[4],c=a[8],l=a[1],u=a[5],d=a[9],f=a[2],p=a[6],m=a[10];if(Math.abs(s-l)<.01&&Math.abs(c-f)<.01&&Math.abs(d-p)<.01){if(Math.abs(s+l)<.1&&Math.abs(c+f)<.1&&Math.abs(d+p)<.1&&Math.abs(o+u+m-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let e=(o+1)/2,a=(u+1)/2,h=(m+1)/2,g=(s+l)/4,_=(c+f)/4,v=(d+p)/4;return e>a&&e>h?e<.01?(n=0,i=r=.707106781):(n=Math.sqrt(e),r=g/n,i=_/n):a>h?a<.01?(n=.707106781,r=0,i=.707106781):(r=Math.sqrt(a),n=g/r,i=v/r):h<.01?(r=n=.707106781,i=0):(i=Math.sqrt(h),n=_/i,r=v/i),this.set(n,r,i,t),this}let h=Math.sqrt((p-d)*(p-d)+(c-f)*(c-f)+(l-s)*(l-s));return Math.abs(h)<.001&&(h=1),this.x=(p-d)/h,this.y=(c-f)/h,this.z=(l-s)/h,this.w=Math.acos((o+u+m-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=H(this.x,e.x,t.x),this.y=H(this.y,e.y,t.y),this.z=H(this.z,e.z,t.z),this.w=H(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=H(this.x,e,t),this.y=H(this.y,e,t),this.z=H(this.z,e,t),this.w=H(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(H(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},ur=class extends sn{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:g,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new lr(0,0,e,t),this.scissorTest=!1,this.viewport=new lr(0,0,e,t),this.textures=[];let r=n.count;for(let i=0;i<r;i++)this.textures[i]=new cr({width:e,height:t,depth:n.depth}),this.textures[i].isRenderTargetTexture=!0,this.textures[i].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:g,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let e=0;e<this.textures.length;e++)this.textures[e].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,i=this.textures.length;r<i;r++){let i=this.textures[r],a=i.images?i.images[0]:i.image;a.width=e,a.height=t,a.depth=n,i.isData3DTexture!==!0&&(i.isArrayTexture=a.depth>1)}let r=this._depthTexture;this.textures.length===0&&r!==null&&r.renderTarget===this&&(r.image.width=e,r.image.height=t,r.image.depth=n),this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let n=Object.assign({},e.textures[t].image);this.textures[t].source=new ir(n)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null){if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture}else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:`dispose`})}},dr=class extends ur{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},fr=class extends cr{constructor(e=null,t=1,n=1,r=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=p,this.minFilter=p,this.wrapR=d,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}},e=class extends cr{constructor(e=null,t=1,n=1,r=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=p,this.minFilter=p,this.wrapR=d,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}},q=class e{static{this.prototype.isMatrix4=!0}constructor(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h)}set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=r,g[1]=i,g[5]=a,g[9]=o,g[13]=s,g[2]=c,g[6]=l,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=m,g[15]=h,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new e().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1)):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2)),this}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,r=1/mr.setFromMatrixColumn(e,0).length(),i=1/mr.setFromMatrixColumn(e,1).length(),a=1/mr.setFromMatrixColumn(e,2).length();return t[0]=n[0]*r,t[1]=n[1]*r,t[2]=n[2]*r,t[3]=0,t[4]=n[4]*i,t[5]=n[5]*i,t[6]=n[6]*i,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,r=e.y,i=e.z,a=Math.cos(n),o=Math.sin(n),s=Math.cos(r),c=Math.sin(r),l=Math.cos(i),u=Math.sin(i);if(e.order===`XYZ`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=-s*u,t[8]=c,t[1]=n+r*c,t[5]=e-i*c,t[9]=-o*s,t[2]=i-e*c,t[6]=r+n*c,t[10]=a*s}else if(e.order===`YXZ`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e+i*o,t[4]=r*o-n,t[8]=a*c,t[1]=a*u,t[5]=a*l,t[9]=-o,t[2]=n*o-r,t[6]=i+e*o,t[10]=a*s}else if(e.order===`ZXY`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e-i*o,t[4]=-a*u,t[8]=r+n*o,t[1]=n+r*o,t[5]=a*l,t[9]=i-e*o,t[2]=-a*c,t[6]=o,t[10]=a*s}else if(e.order===`ZYX`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=r*c-n,t[8]=e*c+i,t[1]=s*u,t[5]=i*c+e,t[9]=n*c-r,t[2]=-c,t[6]=o*s,t[10]=a*s}else if(e.order===`YZX`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=i-e*u,t[8]=r*u+n,t[1]=u,t[5]=a*l,t[9]=-o*l,t[2]=-c*l,t[6]=n*u+r,t[10]=e-i*u}else if(e.order===`XZY`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=-u,t[8]=c*l,t[1]=e*u+i,t[5]=a*l,t[9]=n*u-r,t[2]=r*u-n,t[6]=o*l,t[10]=i*u+e}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(gr,e,_r)}lookAt(e,t,n){let r=this.elements;return br.subVectors(e,t),br.lengthSq()===0&&(br.z=1),br.normalize(),vr.crossVectors(n,br),vr.lengthSq()===0&&(Math.abs(n.z)===1?br.x+=1e-4:br.z+=1e-4,br.normalize(),vr.crossVectors(n,br)),vr.normalize(),yr.crossVectors(br,vr),r[0]=vr.x,r[4]=yr.x,r[8]=br.x,r[1]=vr.y,r[5]=yr.y,r[9]=br.y,r[2]=vr.z,r[6]=yr.z,r[10]=br.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[4],s=n[8],c=n[12],l=n[1],u=n[5],d=n[9],f=n[13],p=n[2],m=n[6],h=n[10],g=n[14],_=n[3],v=n[7],y=n[11],b=n[15],x=r[0],S=r[4],C=r[8],w=r[12],T=r[1],E=r[5],D=r[9],O=r[13],k=r[2],A=r[6],j=r[10],M=r[14],N=r[3],ee=r[7],P=r[11],te=r[15];return i[0]=a*x+o*T+s*k+c*N,i[4]=a*S+o*E+s*A+c*ee,i[8]=a*C+o*D+s*j+c*P,i[12]=a*w+o*O+s*M+c*te,i[1]=l*x+u*T+d*k+f*N,i[5]=l*S+u*E+d*A+f*ee,i[9]=l*C+u*D+d*j+f*P,i[13]=l*w+u*O+d*M+f*te,i[2]=p*x+m*T+h*k+g*N,i[6]=p*S+m*E+h*A+g*ee,i[10]=p*C+m*D+h*j+g*P,i[14]=p*w+m*O+h*M+g*te,i[3]=_*x+v*T+y*k+b*N,i[7]=_*S+v*E+y*A+b*ee,i[11]=_*C+v*D+y*j+b*P,i[15]=_*w+v*O+y*M+b*te,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[12],a=e[1],o=e[5],s=e[9],c=e[13],l=e[2],u=e[6],d=e[10],f=e[14],p=e[3],m=e[7],h=e[11],g=e[15],_=s*f-c*d,v=o*f-c*u,y=o*d-s*u,b=a*f-c*l,x=a*d-s*l,S=a*u-o*l;return t*(m*_-h*v+g*y)-n*(p*_-h*b+g*x)+r*(p*v-m*b+g*S)-i*(p*y-m*x+h*S)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[1],a=e[5],o=e[9],s=e[2],c=e[6],l=e[10];return t*(a*l-o*c)-n*(i*l-o*s)+r*(i*c-a*s)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=e[9],d=e[10],f=e[11],p=e[12],m=e[13],h=e[14],g=e[15],_=t*o-n*a,v=t*s-r*a,y=t*c-i*a,b=n*s-r*o,x=n*c-i*o,S=r*c-i*s,C=l*m-u*p,w=l*h-d*p,T=l*g-f*p,E=u*h-d*m,D=u*g-f*m,O=d*g-f*h,k=_*O-v*D+y*E+b*T-x*w+S*C;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let A=1/k;return e[0]=(o*O-s*D+c*E)*A,e[1]=(r*D-n*O-i*E)*A,e[2]=(m*S-h*x+g*b)*A,e[3]=(d*x-u*S-f*b)*A,e[4]=(s*T-a*O-c*w)*A,e[5]=(t*O-r*T+i*w)*A,e[6]=(h*y-p*S-g*v)*A,e[7]=(l*S-d*y+f*v)*A,e[8]=(a*D-o*T+c*C)*A,e[9]=(n*T-t*D-i*C)*A,e[10]=(p*x-m*y+g*_)*A,e[11]=(u*y-l*x-f*_)*A,e[12]=(o*w-a*E-s*C)*A,e[13]=(t*E-n*w+r*C)*A,e[14]=(m*v-p*b-h*_)*A,e[15]=(l*b-u*v+d*_)*A,this}scale(e){let t=this.elements,n=e.x,r=e.y,i=e.z;return t[0]*=n,t[4]*=r,t[8]*=i,t[1]*=n,t[5]*=r,t[9]*=i,t[2]*=n,t[6]*=r,t[10]*=i,t[3]*=n,t[7]*=r,t[11]*=i,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,r))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),r=Math.sin(t),i=1-n,a=e.x,o=e.y,s=e.z,c=i*a,l=i*o;return this.set(c*a+n,c*o-r*s,c*s+r*o,0,c*o+r*s,l*o+n,l*s-r*a,0,c*s-r*o,l*s+r*a,i*s*s+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,r,i,a){return this.set(1,n,i,0,e,1,a,0,t,r,1,0,0,0,0,1),this}compose(e,t,n){let r=this.elements,i=t._x,a=t._y,o=t._z,s=t._w,c=i+i,l=a+a,u=o+o,d=i*c,f=i*l,p=i*u,m=a*l,h=a*u,g=o*u,_=s*c,v=s*l,y=s*u,b=n.x,x=n.y,S=n.z;return r[0]=(1-(m+g))*b,r[1]=(f+y)*b,r[2]=(p-v)*b,r[3]=0,r[4]=(f-y)*x,r[5]=(1-(d+g))*x,r[6]=(h+_)*x,r[7]=0,r[8]=(p+v)*S,r[9]=(h-_)*S,r[10]=(1-(d+m))*S,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,n){let r=this.elements;e.x=r[12],e.y=r[13],e.z=r[14];let i=this.determinantAffine();if(i===0)return n.set(1,1,1),t.identity(),this;let a=mr.set(r[0],r[1],r[2]).length(),o=mr.set(r[4],r[5],r[6]).length(),s=mr.set(r[8],r[9],r[10]).length();i<0&&(a=-a),hr.copy(this);let c=1/a,l=1/o,u=1/s;return hr.elements[0]*=c,hr.elements[1]*=c,hr.elements[2]*=c,hr.elements[4]*=l,hr.elements[5]*=l,hr.elements[6]*=l,hr.elements[8]*=u,hr.elements[9]*=u,hr.elements[10]*=u,t.setFromRotationMatrix(hr),n.x=a,n.y=o,n.z=s,this}makePerspective(e,t,n,r,i,a,o=Et,s=!1){let c=this.elements,l=2*i/(t-e),u=2*i/(n-r),d=(t+e)/(t-e),f=(n+r)/(n-r),p,m;if(s)p=i/(a-i),m=a*i/(a-i);else if(o===2e3)p=-(a+i)/(a-i),m=-2*a*i/(a-i);else if(o===2001)p=-a/(a-i),m=-a*i/(a-i);else throw Error(`THREE.Matrix4.makePerspective(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,r,i,a,o=Et,s=!1){let c=this.elements,l=2/(t-e),u=2/(n-r),d=-(t+e)/(t-e),f=-(n+r)/(n-r),p,m;if(s)p=1/(a-i),m=a/(a-i);else if(o===2e3)p=-2/(a-i),m=-(a+i)/(a-i);else if(o===2001)p=-1/(a-i),m=-i/(a-i);else throw Error(`THREE.Matrix4.makeOrthographic(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<16;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},mr=new W,hr=new q,gr=new W(0,0,0),_r=new W(1,1,1),vr=new W,yr=new W,br=new W,xr=new q,Sr=new bn,Cr=class e{constructor(t=0,n=0,r=0,i=e.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=n,this._z=r,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,r=this._order){return this._x=e,this._y=t,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let r=e.elements,i=r[0],a=r[4],o=r[8],s=r[1],c=r[5],l=r[9],u=r[2],d=r[6],f=r[10];switch(t){case`XYZ`:this._y=Math.asin(H(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-l,f),this._z=Math.atan2(-a,i)):(this._x=Math.atan2(d,c),this._z=0);break;case`YXZ`:this._x=Math.asin(-H(l,-1,1)),Math.abs(l)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(s,c)):(this._y=Math.atan2(-u,i),this._z=0);break;case`ZXY`:this._x=Math.asin(H(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(s,i));break;case`ZYX`:this._y=Math.asin(-H(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(s,i)):(this._x=0,this._z=Math.atan2(-a,c));break;case`YZX`:this._z=Math.asin(H(s,-1,1)),Math.abs(s)<.9999999?(this._x=Math.atan2(-l,c),this._y=Math.atan2(-u,i)):(this._x=0,this._y=Math.atan2(o,f));break;case`XZY`:this._z=Math.asin(-H(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,i)):(this._x=Math.atan2(-l,f),this._y=0);break;default:B(`Euler: .setFromRotationMatrix() encountered an unknown order: `+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return xr.makeRotationFromQuaternion(e),this.setFromRotationMatrix(xr,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Sr.setFromEuler(this),this.setFromQuaternion(Sr,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Cr.DEFAULT_ORDER=`XYZ`;var wr=class{constructor(){this.mask=1}set(e){this.mask=1<<e>>>0}enable(e){this.mask|=1<<e}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e}disable(e){this.mask&=~(1<<e)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return!!(this.mask&1<<e)}},Tr=0,Er=new W,ei=new bn,ti=new q,ni=new W,ri=new W,ii=new W,ai=new bn,oi=new W(1,0,0),si=new W(0,1,0),ci=new W(0,0,1),li={type:`added`},ui={type:`removed`},di={type:`childadded`,child:null},fi={type:`childremoved`,child:null},pi=!0,mi=!0,hi=class e extends sn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Tr++}),this.uuid=fn(),this.name=``,this.type=`Object3D`,this.parent=null,this.children=[],this.up=e.DEFAULT_UP.clone();let t=new W,n=new Cr,r=new bn,i=new W(1,1,1);n._onChange(function(){r.setFromEuler(n,!1)}),r._onChange(function(){n.setFromQuaternion(r,void 0,!1)}),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:r},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new q},normalMatrix:{value:new G}}),this.matrix=new q,this.matrixWorld=new q,this.matrixAutoUpdate=pi,this.matrixWorldAutoUpdate=mi,this.matrixWorldNeedsUpdate=!1,this.layers=new wr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return ei.setFromAxisAngle(e,t),this.quaternion.multiply(ei),this}rotateOnWorldAxis(e,t){return ei.setFromAxisAngle(e,t),this.quaternion.premultiply(ei),this}rotateX(e){return this.rotateOnAxis(oi,e)}rotateY(e){return this.rotateOnAxis(si,e)}rotateZ(e){return this.rotateOnAxis(ci,e)}translateOnAxis(e,t){return Er.copy(e).applyQuaternion(this.quaternion),this.position.add(Er.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(oi,e)}translateY(e){return this.translateOnAxis(si,e)}translateZ(e){return this.translateOnAxis(ci,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(ti.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?ni.copy(e):ni.set(e,t,n);let r=this.parent;this.updateWorldMatrix(!0,!1),ri.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?ti.lookAt(ri,ni,this.up):ti.lookAt(ni,ri,this.up),this.quaternion.setFromRotationMatrix(ti),r&&(ti.extractRotation(r.matrixWorld),ei.setFromRotationMatrix(ti),this.quaternion.premultiply(ei.invert()))}add(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return e===this?V(`Object3D.add: object can't be added as a child of itself.`,e):e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(li),di.child=e,this.dispatchEvent(di),di.child=null):V(`Object3D.add: object not an instance of THREE.Object3D.`,e),this}remove(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.remove(arguments[e]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(ui),fi.child=e,this.dispatchEvent(fi),fi.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),ti.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),ti.multiply(e.parent.matrixWorld)),e.applyMatrix4(ti),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(li),di.child=e,this.dispatchEvent(di),di.child=null,this}getObjectById(e){return this.getObjectByProperty(`id`,e)}getObjectByName(e){return this.getObjectByProperty(`name`,e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,r=this.children.length;n<r;n++){let r=this.children[n].getObjectByProperty(e,t);if(r!==void 0)return r}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let r=this.children;for(let i=0,a=r.length;i<a;i++)r[i].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ri,e,ii),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ri,ai,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,r=e.z,i=this.matrix.elements;i[12]+=t-i[0]*t-i[4]*n-i[8]*r,i[13]+=n-i[1]*t-i[5]*n-i[9]*r,i[14]+=r-i[2]*t-i[6]*n-i[10]*r}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let r=this.parent;if(e===!0&&r!==null&&r.updateWorldMatrix(!0,!1)===!0&&(n=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let e=this.children;for(let t=0,r=e.length;t<r;t++)e[t].updateWorldMatrix(!1,!0,n)}return n}toJSON(e){let t=e===void 0||typeof e==`string`,n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:`Object`,generator:`Object3D.toJSON`});let r={};r.uuid=this.uuid,r.type=this.type,r.name=this.name,r.castShadow=this.castShadow,r.receiveShadow=this.receiveShadow,r.visible=this.visible,r.frustumCulled=this.frustumCulled,r.renderOrder=this.renderOrder,r.static=this.static,r.matrixAutoUpdate=this.matrixAutoUpdate,r.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.pivot!==null&&(r.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(r.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(r.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(r.count=this.count),this.isInstancedMesh&&(r.type=`InstancedMesh`,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(r.morphTexture=this.morphTexture.toJSON(e))),this.isBatchedMesh&&(r.type=`BatchedMesh`,r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(e=>({...e,boundingBox:e.boundingBox?e.boundingBox.toJSON():void 0,boundingSphere:e.boundingSphere?e.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(e=>({...e})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(e),r.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON()));function i(t,n){return t[n.uuid]===void 0&&(t[n.uuid]=n.toJSON(e)),n.uuid}if(this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=i(e.geometries,this.geometry);let t=this.geometry.parameters;if(t!==void 0&&t.shapes!==void 0){let n=t.shapes;if(Array.isArray(n))for(let t=0,r=n.length;t<r;t++){let r=n[t];i(e.shapes,r)}else i(e.shapes,n)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(i(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0){if(Array.isArray(this.material)){let t=[];for(let n=0,r=this.material.length;n<r;n++)t.push(i(e.materials,this.material[n]));r.material=t}else r.material=i(e.materials,this.material)}if(this.children.length>0){r.children=[];for(let t=0;t<this.children.length;t++)r.children.push(this.children[t].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let t=0;t<this.animations.length;t++){let n=this.animations[t];r.animations.push(i(e.animations,n))}}if(t){let t=a(e.geometries),r=a(e.materials),i=a(e.textures),o=a(e.images),s=a(e.shapes),c=a(e.skeletons),l=a(e.animations),u=a(e.nodes);t.length>0&&(n.geometries=t),r.length>0&&(n.materials=r),i.length>0&&(n.textures=i),o.length>0&&(n.images=o),s.length>0&&(n.shapes=s),c.length>0&&(n.skeletons=c),l.length>0&&(n.animations=l),u.length>0&&(n.nodes=u)}return n.object=r,n;function a(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot===null?null:e.pivot.clone(),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let t=0;t<e.children.length;t++){let n=e.children[t];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:`dispose`})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return an(`Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.`),pi}static set DEFAULT_MATRIX_AUTO_UPDATE(e){an(`Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.`),pi=e}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return an(`Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.`),mi}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(e){an(`Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.`),mi=e}};hi.DEFAULT_UP=new W(0,1,0);var gi=class extends hi{constructor(){super(),this.isGroup=!0,this.type=`Group`}},_i={type:`move`},vi=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new gi,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new gi,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new W,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new W),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new gi,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new W,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new W,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:`connected`,data:e}),this}disconnect(e){return this.dispatchEvent({type:`disconnected`,data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let r=null,i=null,a=null,o=this._targetRay,s=this._grip,c=this._hand;if(e&&t.session.visibilityState!==`visible-blurred`){if(c&&e.hand){a=!0;for(let r of e.hand.values()){let e=t.getJointPose(r,n),i=this._getHandJoint(c,r);e!==null&&(i.matrix.fromArray(e.transform.matrix),i.matrix.decompose(i.position,i.quaternion,i.scale),i.matrixWorldNeedsUpdate=!0,i.jointRadius=e.radius),i.visible=e!==null}let r=c.joints[`index-finger-tip`],i=c.joints[`thumb-tip`],o=r.position.distanceTo(i.position);c.inputState.pinching&&o>.025?(c.inputState.pinching=!1,this.dispatchEvent({type:`pinchend`,handedness:e.handedness,target:this})):!c.inputState.pinching&&o<=.015&&(c.inputState.pinching=!0,this.dispatchEvent({type:`pinchstart`,handedness:e.handedness,target:this}))}else s!==null&&e.gripSpace&&(i=t.getPose(e.gripSpace,n))!==null&&(s.matrix.fromArray(i.transform.matrix),s.matrix.decompose(s.position,s.quaternion,s.scale),s.matrixWorldNeedsUpdate=!0,i.linearVelocity?(s.hasLinearVelocity=!0,s.linearVelocity.copy(i.linearVelocity)):s.hasLinearVelocity=!1,i.angularVelocity?(s.hasAngularVelocity=!0,s.angularVelocity.copy(i.angularVelocity)):s.hasAngularVelocity=!1,s.eventsEnabled&&s.dispatchEvent({type:`gripUpdated`,data:e,target:this}));o!==null&&((r=t.getPose(e.targetRaySpace,n))===null&&i!==null&&(r=i),r!==null&&(o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,r.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(r.linearVelocity)):o.hasLinearVelocity=!1,r.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(r.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(_i)))}return o!==null&&(o.visible=r!==null),s!==null&&(s.visible=i!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new gi;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},yi={aliceblue:0xf0f8ff,antiquewhite:0xfaebd7,aqua:65535,aquamarine:8388564,azure:0xf0ffff,beige:0xf5f5dc,bisque:0xffe4c4,black:0,blanchedalmond:0xffebcd,blue:255,blueviolet:9055202,brown:0xa52a2a,burlywood:0xdeb887,cadetblue:6266528,chartreuse:8388352,chocolate:0xd2691e,coral:0xff7f50,cornflowerblue:6591981,cornsilk:0xfff8dc,crimson:0xdc143c,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:0xb8860b,darkgray:0xa9a9a9,darkgreen:25600,darkgrey:0xa9a9a9,darkkhaki:0xbdb76b,darkmagenta:9109643,darkolivegreen:5597999,darkorange:0xff8c00,darkorchid:0x9932cc,darkred:9109504,darksalmon:0xe9967a,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:0xff1493,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:0xb22222,floralwhite:0xfffaf0,forestgreen:2263842,fuchsia:0xff00ff,gainsboro:0xdcdcdc,ghostwhite:0xf8f8ff,gold:0xffd700,goldenrod:0xdaa520,gray:8421504,green:32768,greenyellow:0xadff2f,grey:8421504,honeydew:0xf0fff0,hotpink:0xff69b4,indianred:0xcd5c5c,indigo:4915330,ivory:0xfffff0,khaki:0xf0e68c,lavender:0xe6e6fa,lavenderblush:0xfff0f5,lawngreen:8190976,lemonchiffon:0xfffacd,lightblue:0xadd8e6,lightcoral:0xf08080,lightcyan:0xe0ffff,lightgoldenrodyellow:0xfafad2,lightgray:0xd3d3d3,lightgreen:9498256,lightgrey:0xd3d3d3,lightpink:0xffb6c1,lightsalmon:0xffa07a,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:0xb0c4de,lightyellow:0xffffe0,lime:65280,limegreen:3329330,linen:0xfaf0e6,magenta:0xff00ff,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:0xba55d3,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:0xc71585,midnightblue:1644912,mintcream:0xf5fffa,mistyrose:0xffe4e1,moccasin:0xffe4b5,navajowhite:0xffdead,navy:128,oldlace:0xfdf5e6,olive:8421376,olivedrab:7048739,orange:0xffa500,orangered:0xff4500,orchid:0xda70d6,palegoldenrod:0xeee8aa,palegreen:0x98fb98,paleturquoise:0xafeeee,palevioletred:0xdb7093,papayawhip:0xffefd5,peachpuff:0xffdab9,peru:0xcd853f,pink:0xffc0cb,plum:0xdda0dd,powderblue:0xb0e0e6,purple:8388736,rebeccapurple:6697881,red:0xff0000,rosybrown:0xbc8f8f,royalblue:4286945,saddlebrown:9127187,salmon:0xfa8072,sandybrown:0xf4a460,seagreen:3050327,seashell:0xfff5ee,sienna:0xa0522d,silver:0xc0c0c0,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:0xfffafa,springgreen:65407,steelblue:4620980,tan:0xd2b48c,teal:32896,thistle:0xd8bfd8,tomato:0xff6347,turquoise:4251856,violet:0xee82ee,wheat:0xf5deb3,white:0xffffff,whitesmoke:0xf5f5f5,yellow:0xffff00,yellowgreen:0x9acd32},bi={h:0,s:0,l:0},xi={h:0,s:0,l:0};function Si(e,t,n){return n<0&&(n+=1),n>1&&--n,n<1/6?e+(t-e)*6*n:n<.5?t:n<2/3?e+(t-e)*6*(2/3-n):e}var J=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){return t===void 0&&n===void 0?e&&e.isColor?this.copy(e):typeof e==`number`?this.setHex(e):typeof e==`string`&&this.setStyle(e):this.setRGB(e,t,n),this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=bt){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,K.colorSpaceToWorking(this,t),this}setRGB(e,t,n,r=K.workingColorSpace){return this.r=e,this.g=t,this.b=n,K.colorSpaceToWorking(this,r),this}setHSL(e,t,n,r=K.workingColorSpace){if(e=pn(e,1),t=H(t,0,1),n=H(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,i=2*n-r;this.r=Si(i,r,e+1/3),this.g=Si(i,r,e),this.b=Si(i,r,e-1/3)}return K.colorSpaceToWorking(this,r),this}setStyle(e,t=bt){function n(t){t!==void 0&&parseFloat(t)<1&&B(`Color: Alpha component of `+e+` will be ignored.`)}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let i,a=r[1],o=r[2];switch(a){case`rgb`:case`rgba`:if(i=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(255,parseInt(i[1],10))/255,Math.min(255,parseInt(i[2],10))/255,Math.min(255,parseInt(i[3],10))/255,t);if(i=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(100,parseFloat(i[1]))/100,Math.min(100,parseFloat(i[2]))/100,Math.min(100,parseFloat(i[3]))/100,t);break;case`hsl`:case`hsla`:if(i=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setHSL(parseFloat(i[1])/360,parseFloat(i[2])/100,parseFloat(i[3])/100,t);break;default:B(`Color: Unknown color model `+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let n=r[1],i=n.length;if(i===3)return this.setRGB(parseInt(n.charAt(0),16)/15,parseInt(n.charAt(1),16)/15,parseInt(n.charAt(2),16)/15,t);if(i===6)return this.setHex(parseInt(n,16),t);B(`Color: Invalid hex color `+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=bt){let n=yi[e.toLowerCase()];return n===void 0?B(`Color: Unknown color `+e):this.setHex(n,t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=En(e.r),this.g=En(e.g),this.b=En(e.b),this}copyLinearToSRGB(e){return this.r=er(e.r),this.g=er(e.g),this.b=er(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=bt){return K.workingToColorSpace(Ci.copy(this),e),Math.round(H(Ci.r*255,0,255))*65536+Math.round(H(Ci.g*255,0,255))*256+Math.round(H(Ci.b*255,0,255))}getHexString(e=bt){return(`000000`+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=K.workingColorSpace){K.workingToColorSpace(Ci.copy(this),t);let n=Ci.r,r=Ci.g,i=Ci.b,a=Math.max(n,r,i),o=Math.min(n,r,i),s,c,l=(o+a)/2;if(o===a)c=s=0;else{let e=a-o;switch(c=l<=.5?e/(a+o):e/(2-a-o),a){case n:s=(r-i)/e+(r<i?6:0);break;case r:s=(i-n)/e+2;break;case i:s=(n-r)/e+4}s/=6}return e.h=s,e.s=c,e.l=l,e}getRGB(e,t=K.workingColorSpace){return K.workingToColorSpace(Ci.copy(this),t),e.r=Ci.r,e.g=Ci.g,e.b=Ci.b,e}getStyle(e=bt){K.workingToColorSpace(Ci.copy(this),e);let t=Ci.r,n=Ci.g,r=Ci.b;return e===`srgb`?`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(r*255)})`:`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`}offsetHSL(e,t,n){return this.getHSL(bi),this.setHSL(bi.h+e,bi.s+t,bi.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(bi),e.getHSL(xi),bi.s===0&&(bi.h=xi.h),xi.s===0&&(xi.h=bi.h);let n=mn(bi.h,xi.h,t),r=mn(bi.s,xi.s,t),i=mn(bi.l,xi.l,t);return this.setHSL(n,r,i),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,r=this.b,i=e.elements;return this.r=i[0]*t+i[3]*n+i[6]*r,this.g=i[1]*t+i[4]*n+i[7]*r,this.b=i[2]*t+i[5]*n+i[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Ci=new J;J.NAMES=yi;var wi=class extends hi{constructor(){super(),this.isScene=!0,this.type=`Scene`,this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Cr,this.environmentIntensity=1,this.environmentRotation=new Cr,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background===null?null:e.background.clone(),this.environment=e.environment===null?null:e.environment.clone(),this.fog=e.fog===null?null:e.fog.clone(),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial===null?null:e.overrideMaterial.clone(),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},Ti=new W,Ei=new W,ea=new W,ta=new W,na=new W,ra=new W,ia=new W,aa=new W,oa=new W,sa=new W,ca=new lr,la=new lr,ua=new lr,da=class e{constructor(e=new W,t=new W,n=new W){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,r){r.subVectors(n,t),Ti.subVectors(e,t),r.cross(Ti);let i=r.lengthSq();return i>0?r.multiplyScalar(1/Math.sqrt(i)):r.set(0,0,0)}static getBarycoord(e,t,n,r,i){Ti.subVectors(r,t),Ei.subVectors(n,t),ea.subVectors(e,t);let a=Ti.dot(Ti),o=Ti.dot(Ei),s=Ti.dot(ea),c=Ei.dot(Ei),l=Ei.dot(ea),u=a*c-o*o;if(u===0)return i.set(0,0,0),null;let d=1/u,f=(c*s-o*l)*d,p=(a*l-o*s)*d;return i.set(1-f-p,p,f)}static containsPoint(e,t,n,r){return this.getBarycoord(e,t,n,r,ta)!==null&&ta.x>=0&&ta.y>=0&&ta.x+ta.y<=1}static getInterpolation(e,t,n,r,i,a,o,s){return this.getBarycoord(e,t,n,r,ta)===null?(s.x=0,s.y=0,`z`in s&&(s.z=0),`w`in s&&(s.w=0),null):(s.setScalar(0),s.addScaledVector(i,ta.x),s.addScaledVector(a,ta.y),s.addScaledVector(o,ta.z),s)}static getInterpolatedAttribute(e,t,n,r,i,a){return ca.setScalar(0),la.setScalar(0),ua.setScalar(0),ca.fromBufferAttribute(e,t),la.fromBufferAttribute(e,n),ua.fromBufferAttribute(e,r),a.setScalar(0),a.addScaledVector(ca,i.x),a.addScaledVector(la,i.y),a.addScaledVector(ua,i.z),a}static isFrontFacing(e,t,n,r){return Ti.subVectors(n,t),Ei.subVectors(e,t),Ti.cross(Ei).dot(r)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,r){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,n,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Ti.subVectors(this.c,this.b),Ei.subVectors(this.a,this.b),Ti.cross(Ei).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return e.getNormal(this.a,this.b,this.c,t)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,n){return e.getBarycoord(t,this.a,this.b,this.c,n)}getInterpolation(t,n,r,i,a){return e.getInterpolation(t,this.a,this.b,this.c,n,r,i,a)}containsPoint(t){return e.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return e.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,r=this.b,i=this.c,a,o;na.subVectors(r,n),ra.subVectors(i,n),aa.subVectors(e,n);let s=na.dot(aa),c=ra.dot(aa);if(s<=0&&c<=0)return t.copy(n);oa.subVectors(e,r);let l=na.dot(oa),u=ra.dot(oa);if(l>=0&&u<=l)return t.copy(r);let d=s*u-l*c;if(d<=0&&s>=0&&l<=0&&s-l>0)return a=s/(s-l),t.copy(n).addScaledVector(na,a);sa.subVectors(e,i);let f=na.dot(sa),p=ra.dot(sa);if(p>=0&&f<=p)return t.copy(i);let m=f*c-s*p;if(m<=0&&c>=0&&p<=0)return o=c/(c-p),t.copy(n).addScaledVector(ra,o);let h=l*p-f*u;if(h<=0&&u-l>=0&&f-p>=0)return ia.subVectors(i,r),o=(u-l)/(u-l+(f-p)),t.copy(r).addScaledVector(ia,o);let g=1/(h+m+d);return a=m*g,o=d*g,t.copy(n).addScaledVector(na,a).addScaledVector(ra,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},fa=class{constructor(e=new W(1/0,1/0,1/0),t=new W(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(ma.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(ma.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=ma.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute(`position`);if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let t=0,n=r.count;t<n;t++)e.isMesh===!0?e.getVertexPosition(t,ma):ma.fromBufferAttribute(r,t),ma.applyMatrix4(e.matrixWorld),this.expandByPoint(ma);else e.boundingBox===void 0?(n.boundingBox===null&&n.computeBoundingBox(),ha.copy(n.boundingBox)):(e.boundingBox===null&&e.computeBoundingBox(),ha.copy(e.boundingBox)),ha.applyMatrix4(e.matrixWorld),this.union(ha)}let r=e.children;for(let e=0,n=r.length;e<n;e++)this.expandByObject(r[e],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return!e.isEmpty()&&(this.clampPoint(e.center,ma),ma.distanceToSquared(e.center)<=e.radius*e.radius)}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty()||(this.getCenter(Sa),Ca.subVectors(this.max,Sa),ga.subVectors(e.a,Sa),_a.subVectors(e.b,Sa),va.subVectors(e.c,Sa),!eo(Ea,ga,_a,va,Ca)))return!1;ya.subVectors(_a,ga),ba.subVectors(va,_a),xa.subVectors(ga,va);let t=[0,-ya.z,ya.y,0,-ba.z,ba.y,0,-xa.z,xa.y,ya.z,0,-ya.x,ba.z,0,-ba.x,xa.z,0,-xa.x,-ya.y,ya.x,0,-ba.y,ba.x,0,-xa.y,xa.x,0];return eo(t,ga,_a,va,Ca)?(wa.crossVectors(ya,ba),t=[wa.x,wa.y,wa.z],eo(t,ga,_a,va,Ca)):!1}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,ma).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(ma).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()||(pa[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),pa[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),pa[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),pa[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),pa[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),pa[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),pa[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),pa[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(pa)),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},pa=[new W,new W,new W,new W,new W,new W,new W,new W],ma=new W,ha=new fa,ga=new W,_a=new W,va=new W,ya=new W,ba=new W,xa=new W,Sa=new W,Ca=new W,wa=new W,Ta=new W,Ea=[1,0,0,0,1,0,0,0,1];function eo(e,t,n,r,i){for(let a=0,o=e.length-3;a<=o;a+=3){Ta.fromArray(e,a);let o=i.x*Math.abs(Ta.x)+i.y*Math.abs(Ta.y)+i.z*Math.abs(Ta.z),s=t.dot(Ta),c=n.dot(Ta),l=r.dot(Ta);if(Math.max(-Math.max(s,c,l),Math.min(s,c,l))>o)return!1}return!0}var to=new W,no=new U,ro=0,io=class extends sn{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw TypeError(`THREE.BufferAttribute: array should be a Typed Array.`);this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:ro++}),this.name=``,this.array=e,this.itemSize=t,this.count=e===void 0?0:e.length/t,this.normalized=n,this.usage=Tt,this.updateRanges=[],this.gpuType=T,this.version=0,this._normalizationScale=e===void 0?void 0:gn(e)}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let r=0,i=this.itemSize;r<i;r++)this.array[e+r]=t.array[n+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)no.fromBufferAttribute(this,t),no.applyMatrix3(e),this.setXY(t,no.x,no.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)to.fromBufferAttribute(this,t),to.applyMatrix3(e),this.setXYZ(t,to.x,to.y,to.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)to.fromBufferAttribute(this,t),to.applyMatrix4(e),this.setXYZ(t,to.x,to.y,to.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)to.fromBufferAttribute(this,t),to.applyNormalMatrix(e),this.setXYZ(t,to.x,to.y,to.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)to.fromBufferAttribute(this,t),to.transformDirection(e),this.setXYZ(t,to.x,to.y,to.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this.array[e+3]=i,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:`dispose`})}_denormalize(e){let t=this._normalizationScale;return t===void 0?_n(e,this.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?vn(e,this.array):Math.round(e*t)}},ao=class extends io{constructor(e,t,n){super(new Uint16Array(e),t,n)}},oo=class extends io{constructor(e,t,n){super(new Uint32Array(e),t,n)}},so=class extends io{constructor(e,t,n){super(new Float32Array(e),t,n)}},co=new fa,lo=new W,uo=new W,fo=class{constructor(e=new W,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t===void 0?co.setFromPoints(e).getCenter(n):n.copy(t);let r=0;for(let t=0,i=e.length;t<i;t++)r=Math.max(r,n.distanceToSquared(e[t]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return this.radius>=0&&e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){if(this.isEmpty()||e.isEmpty())return!1;let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?e.makeEmpty():(e.set(this.center,this.center),e.expandByScalar(this.radius)),e}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius*=e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;lo.subVectors(e,this.center);let t=lo.lengthSq();if(t>this.radius*this.radius){let e=Math.sqrt(t),n=(e-this.radius)*.5;this.center.addScaledVector(lo,n/e),this.radius+=n}return this}union(e){return e.isEmpty()||(this.isEmpty()?this.copy(e):this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(uo.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(lo.copy(e.center).add(uo)),this.expandByPoint(lo.copy(e.center).sub(uo)))),this}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},po=0,mo=new q,ho=new hi,go=new W,_o=new fa,vo=new fa,yo=new W,bo=new W,xo=new W,So=class e extends sn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:po++}),this.uuid=fn(),this.name=``,this.type=`BufferGeometry`,this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return this.index=Array.isArray(e)?new(function(e){for(let t=e.length-1;t>=0;--t)if(e[t]>=65535)return!0;return!1}(e)?oo:ao)(e,1):e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let t=new G().getNormalMatrix(e);n.applyNormalMatrix(t),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return mo.makeRotationFromQuaternion(e),this.applyMatrix4(mo),this}rotateX(e){return mo.makeRotationX(e),this.applyMatrix4(mo),this}rotateY(e){return mo.makeRotationY(e),this.applyMatrix4(mo),this}rotateZ(e){return mo.makeRotationZ(e),this.applyMatrix4(mo),this}translate(e,t,n){return mo.makeTranslation(e,t,n),this.applyMatrix4(mo),this}scale(e,t,n){return mo.makeScale(e,t,n),this.applyMatrix4(mo),this}lookAt(e){return ho.lookAt(e),ho.updateMatrix(),this.applyMatrix4(ho.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(go).negate(),this.translate(go.x,go.y,go.z),this}setFromPoints(e){let t=this.getAttribute(`position`);if(t===void 0){let t=[];for(let n=0,r=e.length;n<r;n++){let r=e[n];t.push(r.x,r.y,r.z||0)}this.setAttribute(`position`,new so(t,3))}else{let n=Math.min(e.length,t.count);for(let r=0;r<n;r++){let n=e[r];t.setXYZ(r,n.x,n.y,n.z||0)}e.length>t.count&&B(`BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.`),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new fa);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)V(`BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.`,this),this.boundingBox.set(new W(-1/0,-1/0,-1/0),new W(1/0,1/0,1/0));else{if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];_o.setFromBufferAttribute(n),this.morphTargetsRelative?(bo.addVectors(this.boundingBox.min,_o.min),xo.addVectors(this.boundingBox.max,_o.max),this.boundingBox.expandByPoint(bo),this.boundingBox.expandByPoint(xo)):(this.boundingBox.expandByPoint(_o.min),this.boundingBox.expandByPoint(_o.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&V(`BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.`,this)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new fo);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)V(`BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.`,this),this.boundingSphere.set(new W,1/0);else if(e){let n=this.boundingSphere.center;if(_o.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];vo.setFromBufferAttribute(n),this.morphTargetsRelative?(bo.addVectors(_o.min,vo.min),xo.addVectors(_o.max,vo.max),_o.expandByPoint(bo),_o.expandByPoint(xo)):(_o.expandByPoint(vo.min),_o.expandByPoint(vo.max))}_o.getCenter(n);let r=0;for(let t=0,i=e.count;t<i;t++)yo.fromBufferAttribute(e,t),r=Math.max(r,n.distanceToSquared(yo));if(t)for(let i=0,a=t.length;i<a;i++){let a=t[i],o=this.morphTargetsRelative;for(let t=0,i=a.count;t<i;t++)yo.fromBufferAttribute(a,t),o&&(go.fromBufferAttribute(e,t),yo.add(go)),r=Math.max(r,n.distanceToSquared(yo))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&V(`BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.`,this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){V(`BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)`);return}let n=t.position,r=t.normal,i=t.uv,a=this.getAttribute(`tangent`);(a===void 0||a.count!==n.count)&&(a=new io(new Float32Array(4*n.count),4),this.setAttribute(`tangent`,a));let o=[],s=[],c=new Uint8Array(n.count);for(let e=0;e<n.count;e++)o[e]=new W,s[e]=new W;let l=new W,u=new W,d=new W,f=new U,p=new U,m=new U,h=new W,g=new W;function _(e,t,r){c[e]=c[t]=c[r]=1,l.fromBufferAttribute(n,e),u.fromBufferAttribute(n,t),d.fromBufferAttribute(n,r),f.fromBufferAttribute(i,e),p.fromBufferAttribute(i,t),m.fromBufferAttribute(i,r),u.sub(l),d.sub(l),p.sub(f),m.sub(f);let a=1/(p.x*m.y-m.x*p.y);isFinite(a)&&(h.copy(u).multiplyScalar(m.y).addScaledVector(d,-p.y).multiplyScalar(a),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-m.x).multiplyScalar(a),o[e].add(h),o[t].add(h),o[r].add(h),s[e].add(g),s[t].add(g),s[r].add(g))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let t=0,n=v.length;t<n;++t){let n=v[t],r=n.start,i=n.count;for(let t=r,n=Math.min(e.count,r+i);t<n;t+=3)_(e.getX(t+0),e.getX(t+1),e.getX(t+2))}let y=new W,b=new W,x=new W,S=new W;function C(e){x.fromBufferAttribute(r,e),S.copy(x);let t=o[e];y.copy(t),y.sub(x.multiplyScalar(x.dot(t))).normalize(),y.lengthSq()===0&&(Math.abs(S.x)<.9?y.set(1,0,0):y.set(0,1,0),y.crossVectors(S,y).normalize()),b.crossVectors(S,t);let n=b.dot(s[e])<0?-1:1;a.setXYZW(e,y.x,y.y,y.z,n)}for(let e=0,t=n.count;e<t;++e)c[e]&&C(e);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute(`position`);if(t!==void 0){let n=this.getAttribute(`normal`);if(n===void 0||n.count!==t.count)n=new io(new Float32Array(t.count*3),3),this.setAttribute(`normal`,n);else for(let e=0,t=n.count;e<t;e++)n.setXYZ(e,0,0,0);let r=new W,i=new W,a=new W,o=new W,s=new W,c=new W,l=new W,u=new W;if(e)for(let d=0,f=e.count;d<f;d+=3){let f=e.getX(d+0),p=e.getX(d+1),m=e.getX(d+2);r.fromBufferAttribute(t,f),i.fromBufferAttribute(t,p),a.fromBufferAttribute(t,m),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),o.fromBufferAttribute(n,f),s.fromBufferAttribute(n,p),c.fromBufferAttribute(n,m),o.add(l),s.add(l),c.add(l),n.setXYZ(f,o.x,o.y,o.z),n.setXYZ(p,s.x,s.y,s.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let e=0,o=t.count;e<o;e+=3)r.fromBufferAttribute(t,e+0),i.fromBufferAttribute(t,e+1),a.fromBufferAttribute(t,e+2),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),n.setXYZ(e+0,l.x,l.y,l.z),n.setXYZ(e+1,l.x,l.y,l.z),n.setXYZ(e+2,l.x,l.y,l.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)yo.fromBufferAttribute(e,t),yo.normalize(),e.setXYZ(t,yo.x,yo.y,yo.z)}toNonIndexed(){function t(e,t){let n=e.array,r=e.itemSize,i=e.normalized,a=new n.constructor(t.length*r),o=0,s=0;for(let i=0,c=t.length;i<c;i++){o=e.isInterleavedBufferAttribute?t[i]*e.data.stride+e.offset:t[i]*r;for(let e=0;e<r;e++)a[s++]=n[o++]}return new io(a,r,i)}if(this.index===null)return B(`BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.`),this;let n=new e,r=this.index.array,i=this.attributes;for(let e in i){let a=t(i[e],r);n.setAttribute(e,a)}let a=this.morphAttributes;for(let e in a){let i=[],o=a[e];for(let e=0,n=o.length;e<n;e++){let n=t(o[e],r);i.push(n)}n.morphAttributes[e]=i}n.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let e=0,t=o.length;e<t;e++){let t=o[e];n.addGroup(t.start,t.count,t.materialIndex)}return n}toJSON(){let e={metadata:{version:4.7,type:`BufferGeometry`,generator:`BufferGeometry.toJSON`}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?`BufferGeometry`:this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let t=this.parameters;for(let n in t)t[n]!==void 0&&(e[n]=t[n]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let t in n){let r=n[t];e.data.attributes[t]=r.toJSON(e.data)}let r={},i=!1;for(let t in this.morphAttributes){let n=this.morphAttributes[t],a=[];for(let t=0,r=n.length;t<r;t++){let r=n[t];a.push(r.toJSON(e.data))}a.length>0&&(r[t]=a,i=!0)}i&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let r=e.attributes;for(let e in r){let n=r[e];this.setAttribute(e,n.clone(t))}let i=e.morphAttributes;for(let e in i){let n=[],r=i[e];for(let e=0,i=r.length;e<i;e++)n.push(r[e].clone(t));this.morphAttributes[e]=n}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let e=0,t=a.length;e<t;e++){let t=a[e];this.addGroup(t.start,t.count,t.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let s=e.boundingSphere;return s!==null&&(this.boundingSphere=s.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:`dispose`})}},Co=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e===void 0?0:e.length/t,this.usage=Tt,this.updateRanges=[],this.version=0,this.uuid=fn()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let r=0,i=this.stride;r<i;r++)this.array[e+r]=t.array[n+r];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=wo(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=this.array.slice(0).buffer);let n=new this.array.constructor(e.arrayBuffers[t]),r=new this.constructor(n,this.stride);return r.setUsage(this.usage),r}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=wo(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let n={uuid:this.uuid,buffer:t,type:this.array.constructor.name,stride:this.stride};return n.usage=this.usage,n}};function wo(e){return e.buffer._uuid===void 0&&(e.buffer._uuid=fn()),e.byteOffset===0&&e.byteLength===e.buffer.byteLength?e.buffer._uuid:e.buffer._uuid+`:`+e.byteOffset+`:`+e.byteLength}var To=new W,Eo=class e{constructor(e,t,n,r=!1){this.isInterleavedBufferAttribute=!0,this.name=``,this.data=e,this.itemSize=t,this.offset=n,this.normalized=r,this._normalizationScale=e===void 0?void 0:gn(e.array)}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)To.fromBufferAttribute(this,t),To.applyMatrix4(e),this.setXYZ(t,To.x,To.y,To.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)To.fromBufferAttribute(this,t),To.applyNormalMatrix(e),this.setXYZ(t,To.x,To.y,To.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)To.fromBufferAttribute(this,t),To.transformDirection(e),this.setXYZ(t,To.x,To.y,To.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=this._denormalize(t)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=this._denormalize(t)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=this._denormalize(t)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=this._denormalize(t)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this.data.array[e+3]=i,this}clone(t){if(t===void 0){nn(`InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return new io(new this.array.constructor(e),this.itemSize,this.normalized)}return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new e(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){nn(`InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(e){let t=this._normalizationScale;return t===void 0?_n(e,this.data.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?vn(e,this.data.array):Math.round(e*t)}},es=new W,ts=new W,ns=new G,rs=class{constructor(e=new W(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,r){return this.normal.set(e,t,n),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let r=es.subVectors(n,t).cross(ts.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let r=e.delta(es),i=this.normal.dot(r);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/i;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(r,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||ns.getNormalMatrix(e),r=this.coplanarPoint(es).applyMatrix4(e),i=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(i),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},is=0,as=class extends sn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:is++}),this.uuid=fn(),this.name=``,this.type=`Material`,this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new J(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=wt,this.stencilZFail=wt,this.stencilZPass=wt,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){B(`Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?B(`Material: '${t}' is not a property of THREE.${this.type}.`):r&&r.isColor?r.set(n):r&&r.isVector2&&n&&n.isVector2||r&&r.isEuler&&n&&n.isEuler||r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:`Material`,generator:`Material.toJSON`}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(e=>e.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function r(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}if(t){let t=r(e.textures),i=r(e.images);t.length>0&&(n.textures=t),i.length>0&&(n.images=i)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new J().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance===null?1/0:e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(e=>new rs().fromJSON(e))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(this.vertexColors=typeof e.vertexColors==`number`?e.vertexColors>0:e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let t=e.normalScale;Array.isArray(t)===!1&&(t=[t,t]),this.normalScale=new U().fromArray(t)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new U().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let e=t.length;n=Array(e);for(let r=0;r!==e;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:`dispose`})}set needsUpdate(e){e===!0&&this.version++}},os=new W,ss=new W,cs=new W,ls=new W,t=class{constructor(e=new W,t=new W(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,os)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=os.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(os.copy(this.origin).addScaledVector(this.direction,t),os.distanceToSquared(e))}distanceSqToSegment(e,t,n,r){ss.copy(e).add(t).multiplyScalar(.5),cs.copy(t).sub(e).normalize(),ls.copy(this.origin).sub(ss);let i=e.distanceTo(t)*.5,a=-this.direction.dot(cs),o=ls.dot(this.direction),s=-ls.dot(cs),c=ls.lengthSq(),l=Math.abs(1-a*a),u,d,f,p;if(l>0){if(u=a*s-o,d=a*o-s,p=i*l,u>=0){if(d>=-p){if(d<=p){let e=1/l;u*=e,d*=e,f=u*(u+a*d+2*o)+d*(a*u+d+2*s)+c}else d=i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d=-i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d<=-p?(u=Math.max(0,-(-a*i+o)),d=u>0?-i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c):d<=p?(u=0,d=Math.min(Math.max(-i,-s),i),f=d*(d+2*s)+c):(u=Math.max(0,-(a*i+o)),d=u>0?i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c)}else d=a>0?-i:i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),r&&r.copy(ss).addScaledVector(cs,d),f}intersectSphere(e,t){if(e.radius<0)return null;os.subVectors(e.center,this.origin);let n=os.dot(this.direction),r=os.dot(os)-n*n,i=e.radius*e.radius;if(r>i)return null;let a=Math.sqrt(i-r),o=n-a,s=n+a;return s<0?null:o<0?this.at(s,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,r,i,a,o,s,c=1/this.direction.x,l=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,r=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,r=(e.min.x-d.x)*c),l>=0?(i=(e.min.y-d.y)*l,a=(e.max.y-d.y)*l):(i=(e.max.y-d.y)*l,a=(e.min.y-d.y)*l),n>a||i>r||((i>n||isNaN(n))&&(n=i),(a<r||isNaN(r))&&(r=a),u>=0?(o=(e.min.z-d.z)*u,s=(e.max.z-d.z)*u):(o=(e.max.z-d.z)*u,s=(e.min.z-d.z)*u),n>s||o>r)||((o>n||n!==n)&&(n=o),(s<r||r!==r)&&(r=s),r<0)?null:this.at(n>=0?n:r,t)}intersectsBox(e){return this.intersectBox(e,os)!==null}intersectTriangle(e,t,n,r,i){let a=this.origin,o=this.direction,s=o.x,c=o.y,l=o.z,u=e.x-a.x,d=e.y-a.y,f=e.z-a.z,p=t.x-a.x,m=t.y-a.y,h=t.z-a.z,g=n.x-a.x,_=n.y-a.y,v=n.z-a.z,y=Math.abs(s),b=Math.abs(c),x=Math.abs(l),S,C,w,T,E,D,O,k,A,j,M,N;if(y>=b&&y>=x?(w=s,D=u,A=p,N=g,s>=0?(S=c,C=l,T=d,E=f,O=m,k=h,j=_,M=v):(S=l,C=c,T=f,E=d,O=h,k=m,j=v,M=_)):b>=x?(w=c,D=d,A=m,N=_,c>=0?(S=l,C=s,T=f,E=u,O=h,k=p,j=v,M=g):(S=s,C=l,T=u,E=f,O=p,k=h,j=g,M=v)):(w=l,D=f,A=h,N=v,l>=0?(S=s,C=c,T=u,E=d,O=p,k=m,j=g,M=_):(S=c,C=s,T=d,E=u,O=m,k=p,j=_,M=g)),w===0)return null;let ee=S/w,P=C/w,te=1/w,F=T-ee*D,ne=E-P*D,re=O-ee*A,ie=k-P*A,ae=j-ee*N,oe=M-P*N,se=ae*ie-oe*re,ce=F*oe-ne*ae,le=re*ne-ie*F;if(r){if(se<0||ce<0||le<0)return null}else if((se<0||ce<0||le<0)&&(se>0||ce>0||le>0))return null;let ue=se+ce+le;if(ue===0)return null;let de=te*(se*D+ce*A+le*N);return(ue>0?de<0:de>0)?null:this.at(de/ue,i)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},ds=class extends as{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type=`MeshBasicMaterial`,this.color=new J(0xffffff),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Cr,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},fs=new q,ps=new t,ms=new fo,hs=new W,gs=new W,_s=new W,vs=new W,ys=new W,bs=new W,xs=new W,Ss=new U,Cs=new U,ws=new U,Ts=new lr,Es=new lr,ec=new W,tc=new W,nc=class extends hi{constructor(e=new So,t=new ds){super(),this.isMesh=!0,this.type=`Mesh`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this.count=e.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}getVertexPosition(e,t){return this.getVertexAttribute(`position`,e,t)}getVertexAttribute(e,t,n){let r=this.geometry,i=r.attributes[e],a=r.morphAttributes[e],o=r.morphTargetsRelative;n.fromBufferAttribute(i,t);let s=this.morphTargetInfluences;if(a&&s){Es.setScalar(0);for(let e=0,r=a.length;e<r;e++){let r=s[e];r!==0&&(Ts.fromBufferAttribute(a[e],t),o?Es.addScaledVector(Ts,r):Es.addScaledVector(Ts.sub(n),r))}n.add(Es)}return n}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.material,i=this.matrixWorld;r!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),ms.copy(n.boundingSphere),ms.applyMatrix4(i),ps.copy(e.ray).recast(e.near),ms.containsPoint(ps.origin)===!1&&(ps.intersectSphere(ms,hs)===null||ps.origin.distanceToSquared(hs)>(e.far-e.near)**2)||(fs.copy(i).invert(),ps.copy(e.ray).applyMatrix4(fs),(n.boundingBox===null||ps.intersectsBox(n.boundingBox)!==!1)&&this._computeIntersections(e,t,ps)))}_computeIntersections(e,t,n){let r,i=this.geometry,a=this.material,o=i.index,s=i.attributes.position,c=i.attributes.uv,l=i.attributes.uv1,u=i.attributes.normal,d=i.groups,f=i.drawRange;if(o!==null){if(Array.isArray(a))for(let i=0,s=d.length;i<s;i++){let s=d[i],p=a[s.materialIndex],m=Math.max(s.start,f.start),h=Math.min(o.count,Math.min(s.start+s.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=o.getX(i),d=o.getX(i+1),f=o.getX(i+2);(r=rc(this,p,e,n,c,l,u,a,d,f))&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=s.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),s=Math.min(o.count,f.start+f.count);for(let d=i,f=s;d<f;d+=3){let i=o.getX(d),s=o.getX(d+1),f=o.getX(d+2);(r=rc(this,a,e,n,c,l,u,i,s,f))&&(r.faceIndex=Math.floor(d/3),t.push(r))}}}else if(s!==void 0){if(Array.isArray(a))for(let i=0,o=d.length;i<o;i++){let o=d[i],p=a[o.materialIndex],m=Math.max(o.start,f.start),h=Math.min(s.count,Math.min(o.start+o.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=i,s=i+1,d=i+2;(r=rc(this,p,e,n,c,l,u,a,s,d))&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=o.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),o=Math.min(s.count,f.start+f.count);for(let s=i,d=o;s<d;s+=3){let i=s,o=s+1,d=s+2;(r=rc(this,a,e,n,c,l,u,i,o,d))&&(r.faceIndex=Math.floor(s/3),t.push(r))}}}}};function rc(e,t,n,r,i,a,o,s,c,l){e.getVertexAttribute(`position`,s,gs),e.getVertexAttribute(`position`,c,_s),e.getVertexAttribute(`position`,l,vs);let u=function(e,t,n,r,i,a,o,s){if((t.side===1?r.intersectTriangle(o,a,i,!0,s):r.intersectTriangle(i,a,o,t.side===0,s))===null)return null;tc.copy(s),tc.applyMatrix4(e.matrixWorld);let c=n.ray.origin.distanceTo(tc);return c<n.near||c>n.far?null:{distance:c,point:tc.clone(),object:e}}(e,t,n,r,gs,_s,vs,ec);if(u){let t=new W;da.getBarycoord(ec,gs,_s,vs,t),i&&(e.getVertexAttribute(`uv`,s,Ss),e.getVertexAttribute(`uv`,c,Cs),e.getVertexAttribute(`uv`,l,ws),u.uv=new U().addScaledVector(Ss,t.x).addScaledVector(Cs,t.y).addScaledVector(ws,t.z)),a&&(e.getVertexAttribute(`uv1`,s,Ss),e.getVertexAttribute(`uv1`,c,Cs),e.getVertexAttribute(`uv1`,l,ws),u.uv1=new U().addScaledVector(Ss,t.x).addScaledVector(Cs,t.y).addScaledVector(ws,t.z)),o&&(e.getVertexAttribute(`normal`,s,ys),e.getVertexAttribute(`normal`,c,bs),e.getVertexAttribute(`normal`,l,xs),u.normal=new W().addScaledVector(ys,t.x).addScaledVector(bs,t.y).addScaledVector(xs,t.z),u.normal.dot(r.direction)>0&&u.normal.multiplyScalar(-1));let n={a:s,b:c,c:l,normal:new W,materialIndex:0};da.getNormal(gs,_s,vs,n.normal),u.face=n,u.barycoord=t}return u}var ic=new lr,ac=new lr,oc=new lr,sc=new lr,cc=new lr,lc=new W,uc=new fo,dc=new q,fc=new t,pc=class extends nc{constructor(e,t){super(e,t),this.isSkinnedMesh=!0,this.type=`SkinnedMesh`,this.bindMode=l,this.bindMatrix=new q,this.bindMatrixInverse=new q,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let e=this.geometry;this.boundingBox===null&&(this.boundingBox=new fa),this.boundingBox.makeEmpty();let t=e.getAttribute(`position`);for(let e=0;e<t.count;e++)this.getVertexPosition(e,lc),this.boundingBox.expandByPoint(lc)}computeBoundingSphere(){let e=this.geometry;this.boundingSphere===null&&(this.boundingSphere=new fo),this.boundingSphere.makeEmpty();let t=e.getAttribute(`position`);for(let e=0;e<t.count;e++)this.getVertexPosition(e,lc),this.boundingSphere.expandByPoint(lc)}copy(e,t){return super.copy(e,t),this.bindMode=e.bindMode,this.bindMatrix.copy(e.bindMatrix),this.bindMatrixInverse.copy(e.bindMatrixInverse),this.skeleton=e.skeleton,this.boundingBox=e.boundingBox===null?null:e.boundingBox.clone(),this.boundingSphere=e.boundingSphere===null?null:e.boundingSphere.clone(),this}raycast(e,t){let n=this.material,r=this.matrixWorld;n!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),uc.copy(this.boundingSphere),uc.applyMatrix4(r),e.ray.intersectsSphere(uc)!==!1&&(dc.copy(r).invert(),fc.copy(e.ray).applyMatrix4(dc),this.boundingBox===null||fc.intersectsBox(this.boundingBox)!==!1)&&this._computeIntersections(e,t,fc))}getVertexAttribute(e,t,n){return super.getVertexAttribute(e,t,n),e===`position`?this.applyBoneTransform(t,n):(e===`normal`||e===`tangent`)&&(cc.set(n.x,n.y,n.z,0),this.applyBoneTransform(t,cc),n.x=cc.x,n.y=cc.y,n.z=cc.z),n}bind(e,t){this.skeleton=e,t===void 0&&(this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),t=this.matrixWorld),this.bindMatrix.copy(t),this.bindMatrixInverse.copy(t).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let e=new lr,t=this.geometry.attributes.skinWeight;for(let n=0,r=t.count;n<r;n++){e.fromBufferAttribute(t,n);let r=1/e.manhattanLength();r===1/0?e.set(1,0,0,0):e.multiplyScalar(r),t.setXYZW(n,e.x,e.y,e.z,e.w)}}updateMatrixWorld(e){super.updateMatrixWorld(e),this.bindMode===`attached`?this.bindMatrixInverse.copy(this.matrixWorld).invert():this.bindMode===`detached`?this.bindMatrixInverse.copy(this.bindMatrix).invert():B(`SkinnedMesh: Unrecognized bindMode: `+this.bindMode)}applyBoneTransform(e,t){let n=this.skeleton,r=this.geometry;ac.fromBufferAttribute(r.attributes.skinIndex,e),oc.fromBufferAttribute(r.attributes.skinWeight,e),t.isVector4?(ic.copy(t),t.set(0,0,0,0)):(ic.set(t.x,t.y,t.z,1),t.set(0,0,0)),ic.applyMatrix4(this.bindMatrix);for(let e=0;e<4;e++){let r=oc.getComponent(e);if(r!==0){let i=ac.getComponent(e);sc.copy(ic).applyMatrix4(n.boneInverses[i]).applyMatrix4(n.bones[i].matrixWorld),t.addScaledVector(sc,r)}}return t.isVector4&&(t.w=ic.w),t.applyMatrix4(this.bindMatrixInverse)}},mc=class extends hi{constructor(){super(),this.isBone=!0,this.type=`Bone`}},hc=class extends cr{constructor(e=null,t=1,n=1,r,i,a,o,s,c=p,l=p,u,d){super(null,a,o,s,c,l,r,i,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},gc=new q,_c=new q,vc=class e{constructor(e=[],t=[]){this.uuid=fn(),this.bones=e.slice(0),this.boneInverses=t,this.boneMatrices=null,this.previousBoneMatrices=null,this.boneTexture=null,this.previousBoneTexture=null,this.init()}init(){let e=this.bones,t=this.boneInverses;if(this.boneMatrices=new Float32Array(e.length*16),t.length===0)this.calculateInverses();else if(e.length!==t.length){B(`Skeleton: Number of inverse bone matrices does not match amount of bones.`),this.boneInverses=[];for(let e=0,t=this.bones.length;e<t;e++)this.boneInverses.push(new q)}}calculateInverses(){this.boneInverses.length=0;for(let e=0,t=this.bones.length;e<t;e++){let t=new q;this.bones[e]&&t.copy(this.bones[e].matrixWorld).invert(),this.boneInverses.push(t)}}pose(){for(let e=0,t=this.bones.length;e<t;e++){let t=this.bones[e];t&&t.matrixWorld.copy(this.boneInverses[e]).invert()}for(let e=0,t=this.bones.length;e<t;e++){let t=this.bones[e];t&&(t.parent&&t.parent.isBone?(t.matrix.copy(t.parent.matrixWorld).invert(),t.matrix.multiply(t.matrixWorld)):t.matrix.copy(t.matrixWorld),t.matrix.decompose(t.position,t.quaternion,t.scale))}}update(){let e=this.bones,t=this.boneInverses,n=this.boneMatrices,r=this.boneTexture;for(let r=0,i=e.length;r<i;r++){let i=e[r]?e[r].matrixWorld:_c;gc.multiplyMatrices(i,t[r]),gc.toArray(n,r*16)}r!==null&&(r.needsUpdate=!0)}clone(){return new e(this.bones,this.boneInverses)}computeBoneTexture(){let e=Math.sqrt(this.bones.length*4);e=Math.ceil(e/4)*4,e=Math.max(e,4);let t=new Float32Array(e*e*4);t.set(this.boneMatrices);let n=new hc(t,e,e,ee,T);return n.needsUpdate=!0,this.boneMatrices=t,this.boneTexture=n,this}getBoneByName(e){for(let t=0,n=this.bones.length;t<n;t++){let n=this.bones[t];if(n.name===e)return n}}dispose(){this.boneTexture!==null&&(this.boneTexture.dispose(),this.boneTexture=null),this.previousBoneTexture!==null&&(this.previousBoneTexture.dispose(),this.previousBoneTexture=null)}fromJSON(e,t){this.uuid=e.uuid;for(let n=0,r=e.bones.length;n<r;n++){let r=e.bones[n],i=t[r];i===void 0&&(B(`Skeleton: No bone found with UUID:`,r),i=new mc),this.bones.push(i),this.boneInverses.push(new q().fromArray(e.boneInverses[n]))}return this.init(),this}toJSON(){let e={metadata:{version:4.7,type:`Skeleton`,generator:`Skeleton.toJSON`},bones:[],boneInverses:[]};e.uuid=this.uuid;let t=this.bones,n=this.boneInverses;for(let r=0,i=t.length;r<i;r++){let i=t[r];e.bones.push(i.uuid);let a=n[r];e.boneInverses.push(a.toArray())}return e}},yc=class extends io{constructor(e,t,n,r=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=r}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},bc=new q,xc=new q,Sc=[],Cc=new fa,wc=new q,Tc=new nc,Ec=new fo,el=class extends nc{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new yc(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let e=0;e<n;e++)this.setMatrixAt(e,wc)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new fa),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,bc),Cc.copy(e.boundingBox).applyMatrix4(bc),this.boundingBox.union(Cc)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new fo),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,bc),Ec.copy(e.boundingSphere).applyMatrix4(bc),this.boundingSphere.union(Ec)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture===null?null:e.morphTexture.clone(),this.instanceColor=e.instanceColor===null?null:e.instanceColor.clone(),this.count=e.count,this.boundingBox=e.boundingBox===null?null:e.boundingBox.clone(),this.boundingSphere=e.boundingSphere===null?null:e.boundingSphere.clone(),this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,r=this.morphTexture.source.data.data,i=e*(n.length+1)+1;for(let e=0;e<n.length;e++)n[e]=r[i+e]}raycast(e,t){let n=this.matrixWorld,r=this.count;if(Tc.geometry=this.geometry,Tc.material=this.material,Tc.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Ec.copy(this.boundingSphere),Ec.applyMatrix4(n),e.ray.intersectsSphere(Ec)!==!1))for(let i=0;i<r;i++){this.getMatrixAt(i,bc),xc.multiplyMatrices(n,bc),Tc.matrixWorld=xc,Tc.raycast(e,Sc);for(let e=0,n=Sc.length;e<n;e++){let n=Sc[e];n.instanceId=i,n.object=this,t.push(n)}Sc.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new yc(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let n=t.morphTargetInfluences,r=n.length+1;this.morphTexture===null&&(this.morphTexture=new hc(new Float32Array(r*this.count),r,this.count,F,T));let i=this.morphTexture.source.data.data,a=0;for(let e=0;e<n.length;e++)a+=n[e];let o=this.geometry.morphTargetsRelative?1:1-a,s=r*e;return i[s]=o,i.set(n,s+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},tl=new fo,nl=new U(.5,.5),rl=new W,il=class{constructor(e=new rs,t=new rs,n=new rs,r=new rs,i=new rs,a=new rs){this.planes=[e,t,n,r,i,a]}set(e,t,n,r,i,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(r),o[4].copy(i),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=Et,n=!1){let r=this.planes,i=e.elements,a=i[0],o=i[1],s=i[2],c=i[3],l=i[4],u=i[5],d=i[6],f=i[7],p=i[8],m=i[9],h=i[10],g=i[11],_=i[12],v=i[13],y=i[14],b=i[15];if(r[0].setComponents(c-a,f-l,g-p,b-_).normalize(),r[1].setComponents(c+a,f+l,g+p,b+_).normalize(),r[2].setComponents(c+o,f+u,g+m,b+v).normalize(),r[3].setComponents(c-o,f-u,g-m,b-v).normalize(),n)r[4].setComponents(s,d,h,y).normalize(),r[5].setComponents(c-s,f-d,g-h,b-y).normalize();else if(r[4].setComponents(c-s,f-d,g-h,b-y).normalize(),t===2e3)r[5].setComponents(c+s,f+d,g+h,b+y).normalize();else if(t===2001)r[5].setComponents(s,d,h,y).normalize();else throw Error(`THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: `+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),tl.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),tl.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(tl)}intersectsSprite(e){return tl.center.set(0,0,0),tl.radius=.7071067811865476+nl.distanceTo(e.center),tl.applyMatrix4(e.matrixWorld),this.intersectsSphere(tl)}intersectsSphere(e){let t=this.planes,n=e.center,r=-e.radius;for(let e=0;e<6;e++)if(t[e].distanceToPoint(n)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let r=t[n];if(rl.x=r.normal.x>0?e.max.x:e.min.x,rl.y=r.normal.y>0?e.max.y:e.min.y,rl.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint(rl)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},al=new q,ol=class e{constructor(){this.coordinateSystem=Et,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let e=0;e<t.length;e++){let r=t[e];al.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[e]===void 0&&(n[e]=new il),n[e].setFromProjectionMatrix(al,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let r=0;r<e._count;r++)t[r]===void 0&&(t[r]=new il),t[r].copy(n[r]);return this._count=e._count,this}clone(){return new e().copy(this)}},sl=class extends as{constructor(e){super(),this.isLineBasicMaterial=!0,this.type=`LineBasicMaterial`,this.color=new J(0xffffff),this.map=null,this.linewidth=1,this.linecap=`round`,this.linejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},cl=new W,ll=new W,ul=new q,dl=new t,fl=new fo,pl=new W,ml=new W,hl=class extends hi{constructor(e=new So,t=new sl){super(),this.isLine=!0,this.type=`Line`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let e=1,r=t.count;e<r;e++)cl.fromBufferAttribute(t,e-1),ll.fromBufferAttribute(t,e),n[e]=n[e-1],n[e]+=cl.distanceTo(ll);e.setAttribute(`lineDistance`,new so(n,1))}else B(`Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.`);return this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),fl.copy(n.boundingSphere),fl.applyMatrix4(r),fl.radius+=i,e.ray.intersectsSphere(fl)===!1)return;ul.copy(r).invert(),dl.copy(e.ray).applyMatrix4(ul);let o=i/r.getMaxScaleOnAxis(),s=o*o,c=this.isLineSegments?2:1,l=n.index,u=n.attributes.position;if(l!==null){let n=Math.max(0,a.start),r=Math.min(l.count,a.start+a.count);for(let i=n,a=r-1;i<a;i+=c){let n=l.getX(i),r=l.getX(i+1),a=gl(this,e,dl,s,n,r,i);a&&t.push(a)}if(this.isLineLoop){let i=l.getX(r-1),a=l.getX(n),o=gl(this,e,dl,s,i,a,r-1);o&&t.push(o)}}else{let n=Math.max(0,a.start),r=Math.min(u.count,a.start+a.count);for(let i=n,a=r-1;i<a;i+=c){let n=gl(this,e,dl,s,i,i+1,i);n&&t.push(n)}if(this.isLineLoop){let i=gl(this,e,dl,s,r-1,n,r-1);i&&t.push(i)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function gl(e,t,n,r,i,a,o){let s=e.geometry.attributes.position;if(cl.fromBufferAttribute(s,i),ll.fromBufferAttribute(s,a),n.distanceSqToSegment(cl,ll,pl,ml)>r)return;pl.applyMatrix4(e.matrixWorld);let c=t.ray.origin.distanceTo(pl);if(!(c<t.near||c>t.far))return{distance:c,point:ml.clone().applyMatrix4(e.matrixWorld),index:o,face:null,faceIndex:null,barycoord:null,object:e}}var _l=new W,vl=new W,yl=class extends hl{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type=`LineSegments`}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[];for(let e=0,r=t.count;e<r;e+=2)_l.fromBufferAttribute(t,e),vl.fromBufferAttribute(t,e+1),n[e]=e===0?0:n[e-1],n[e+1]=n[e]+_l.distanceTo(vl);e.setAttribute(`lineDistance`,new so(n,1))}else B(`LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.`);return this}},bl=class extends hl{constructor(e,t){super(e,t),this.isLineLoop=!0,this.type=`LineLoop`}},xl=class extends as{constructor(e){super(),this.isPointsMaterial=!0,this.type=`PointsMaterial`,this.color=new J(0xffffff),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Sl=new q,Cl=new t,wl=new fo,Tl=new W,El=class extends hi{constructor(e=new So,t=new xl){super(),this.isPoints=!0,this.type=`Points`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),wl.copy(n.boundingSphere),wl.applyMatrix4(r),wl.radius+=i,e.ray.intersectsSphere(wl)===!1)return;Sl.copy(r).invert(),Cl.copy(e.ray).applyMatrix4(Sl);let o=i/r.getMaxScaleOnAxis(),s=o*o,c=n.index,l=n.attributes.position;if(c!==null){let n=Math.max(0,a.start),i=Math.min(c.count,a.start+a.count);for(let a=n,o=i;a<o;a++){let n=c.getX(a);Tl.fromBufferAttribute(l,n),eu(Tl,n,s,r,e,t,this)}}else{let n=Math.max(0,a.start),i=Math.min(l.count,a.start+a.count);for(let a=n,o=i;a<o;a++)Tl.fromBufferAttribute(l,a),eu(Tl,a,s,r,e,t,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function eu(e,t,n,r,i,a,o){let s=Cl.distanceSqToPoint(e);if(s<n){let n=new W;Cl.closestPointToPoint(e,n),n.applyMatrix4(r);let c=i.ray.origin.distanceTo(n);if(c<i.near||c>i.far)return;a.push({distance:c,distanceToRay:Math.sqrt(s),point:n,index:t,face:null,faceIndex:null,barycoord:null,object:o})}}var tu=class extends cr{constructor(e=[],t=301,n,r,i,a,o,s,c,l){super(e,t,n,r,i,a,o,s,c,l),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},nu=class extends cr{constructor(e,t,n=w,r,i,a,o=p,s=p,c,l=P,u=1){if(l!==1026&&l!==1027)throw Error(`THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat`);super({width:e,height:t,depth:u},r,i,a,o,s,l,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new ir(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},ru=class extends nu{constructor(e,t=w,n=301,r,i,a=p,o=p,s,c=P){let l={width:e,height:e,depth:1},u=[l,l,l,l,l,l];super(e,e,t,n,r,i,a,o,s,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},iu=class extends cr{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},au=class e extends So{constructor(e=1,t=1,n=1,r=1,i=1,a=1){super(),this.type=`BoxGeometry`,this.parameters={width:e,height:t,depth:n,widthSegments:r,heightSegments:i,depthSegments:a};let o=this;r=Math.floor(r),i=Math.floor(i),a=Math.floor(a);let s=[],c=[],l=[],u=[],d=0,f=0;p(`z`,`y`,`x`,-1,-1,n,t,e,a,i,0),p(`z`,`y`,`x`,1,-1,n,t,-e,a,i,1),p(`x`,`z`,`y`,1,1,e,n,t,r,a,2),p(`x`,`z`,`y`,1,-1,e,n,-t,r,a,3),p(`x`,`y`,`z`,1,-1,e,t,n,r,i,4),p(`x`,`y`,`z`,-1,-1,e,t,-n,r,i,5),this.setIndex(s),this.setAttribute(`position`,new so(c,3)),this.setAttribute(`normal`,new so(l,3)),this.setAttribute(`uv`,new so(u,2));function p(e,t,n,r,i,a,p,m,h,g,_){let v=a/h,y=p/g,b=a/2,x=p/2,S=m/2,C=h+1,w=g+1,T=0,E=0,D=new W;for(let a=0;a<w;a++){let o=a*y-x;for(let s=0;s<C;s++)D[e]=(s*v-b)*r,D[t]=o*i,D[n]=S,c.push(D.x,D.y,D.z),D[e]=0,D[t]=0,D[n]=m>0?1:-1,l.push(D.x,D.y,D.z),u.push(s/h),u.push(1-a/g),T+=1}for(let e=0;e<g;e++)for(let t=0;t<h;t++){let n=d+t+C*e,r=d+t+C*(e+1),i=d+(t+1)+C*(e+1),a=d+(t+1)+C*e;s.push(n,r,a),s.push(r,i,a),E+=6}o.addGroup(f,E,_),f+=E,d+=T}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},ou=class e extends So{constructor(e=1,t=1,n=1,r=32,i=1,a=!1,o=0,s=Math.PI*2){super(),this.type=`CylinderGeometry`,this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:r,heightSegments:i,openEnded:a,thetaStart:o,thetaLength:s};let c=this;r=Math.floor(r),i=Math.floor(i);let l=[],u=[],d=[],f=[],p=0,m=[],h=n/2,g=0;(function(){let a=new W,_=new W,v=0,y=(t-e)/n;for(let c=0;c<=i;c++){let l=[],g=c/i,v=g*(t-e)+e;for(let e=0;e<=r;e++){let t=e/r,i=t*s+o,c=Math.sin(i),m=Math.cos(i);_.x=v*c,_.y=-g*n+h,_.z=v*m,u.push(_.x,_.y,_.z),a.set(c,y,m).normalize(),d.push(a.x,a.y,a.z),f.push(t,1-g),l.push(p++)}m.push(l)}for(let n=0;n<r;n++)for(let r=0;r<i;r++){let a=m[r][n],o=m[r+1][n],s=m[r+1][n+1],c=m[r][n+1];(e>0||r!==0)&&(l.push(a,o,c),v+=3),(t>0||r!==i-1)&&(l.push(o,s,c),v+=3)}c.addGroup(g,v,0),g+=v})(),a===!1&&(e>0&&_(!0),t>0&&_(!1)),this.setIndex(l),this.setAttribute(`position`,new so(u,3)),this.setAttribute(`normal`,new so(d,3)),this.setAttribute(`uv`,new so(f,2));function _(n){let i=p,a=new U,m=new W,_=0,v=n===!0?e:t,y=n===!0?1:-1;for(let e=1;e<=r;e++)u.push(0,h*y,0),d.push(0,y,0),f.push(.5,.5),p++;let b=p;for(let e=0;e<=r;e++){let t=e/r*s+o,n=Math.cos(t),i=Math.sin(t);m.x=v*i,m.y=h*y,m.z=v*n,u.push(m.x,m.y,m.z),d.push(0,y,0),a.x=n*.5+.5,a.y=i*.5*y+.5,f.push(a.x,a.y),p++}for(let e=0;e<r;e++){let t=i+e,r=b+e;n===!0?l.push(r,r+1,t):l.push(r+1,r,t),_+=3}c.addGroup(g,_,n===!0?1:2),g+=_}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},su=class e extends So{constructor(e=1,t=1,n=1,r=1){super(),this.type=`PlaneGeometry`,this.parameters={width:e,height:t,widthSegments:n,heightSegments:r};let i=e/2,a=t/2,o=Math.floor(n),s=Math.floor(r),c=o+1,l=s+1,u=e/o,d=t/s,f=[],p=[],m=[],h=[];for(let e=0;e<l;e++){let t=e*d-a;for(let n=0;n<c;n++){let r=n*u-i;p.push(r,-t,0),m.push(0,0,1),h.push(n/o),h.push(1-e/s)}}for(let e=0;e<s;e++)for(let t=0;t<o;t++){let n=t+c*e,r=t+c*(e+1),i=t+1+c*(e+1),a=t+1+c*e;f.push(n,r,a),f.push(r,i,a)}this.setIndex(f),this.setAttribute(`position`,new so(p,3)),this.setAttribute(`normal`,new so(m,3)),this.setAttribute(`uv`,new so(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.widthSegments,t.heightSegments)}},cu=class e extends So{constructor(e=1,t=32,n=16,r=0,i=Math.PI*2,a=0,o=Math.PI){super(),this.type=`SphereGeometry`,this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:r,phiLength:i,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let s=Math.min(a+o,Math.PI),c=0,l=[],u=new W,d=new W,f=[],p=[],m=[],h=[];for(let f=0;f<=n;f++){let g=[],_=f/n,v=a+_*o,y=e*Math.cos(v),b=Math.sqrt(e*e-y*y),x=0;f===0&&a===0?x=.5/t:f===n&&s===Math.PI&&(x=-.5/t);for(let e=0;e<=t;e++){let n=e/t,a=r+n*i;u.x=-b*Math.cos(a),u.y=y,u.z=b*Math.sin(a),p.push(u.x,u.y,u.z),d.copy(u).normalize(),m.push(d.x,d.y,d.z),h.push(n+x,1-_),g.push(c++)}l.push(g)}for(let e=0;e<n;e++)for(let r=0;r<t;r++){let t=l[e][r+1],i=l[e][r],o=l[e+1][r],c=l[e+1][r+1];(e!==0||a>0)&&f.push(t,i,c),(e!==n-1||s<Math.PI)&&f.push(i,o,c)}this.setIndex(f),this.setAttribute(`position`,new so(p,3)),this.setAttribute(`normal`,new so(m,3)),this.setAttribute(`uv`,new so(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};function lu(e){let t={};for(let n in e){t[n]={};for(let r in e[n]){let i=e[n][r];if(du(i))i.isRenderTargetTexture?(B(`UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().`),t[n][r]=null):t[n][r]=i.clone();else if(Array.isArray(i)){if(du(i[0])){let e=[];for(let t=0,n=i.length;t<n;t++)e[t]=i[t].clone();t[n][r]=e}else t[n][r]=i.slice()}else t[n][r]=i}}return t}function n(e){let t={};for(let n=0;n<e.length;n++){let r=lu(e[n]);for(let e in r)t[e]=r[e]}return t}function du(e){return e&&(e.isColor||e.isMatrix3||e.isMatrix4||e.isVector2||e.isVector3||e.isVector4||e.isTexture||e.isQuaternion)}function fu(e){let t=e.getRenderTarget();return t===null?e.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:K.workingColorSpace}var pu={clone:lu,merge:n},mu=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,hu=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,gu=class extends as{constructor(e){super(),this.isShaderMaterial=!0,this.type=`ShaderMaterial`,this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=mu,this.fragmentShader=hu,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=lu(e.uniforms),this.uniformsGroups=function(e){let t=[];for(let n=0;n<e.length;n++)t.push(e[n].clone());return t}(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.linewidth=e.linewidth,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let n in this.uniforms){let r=this.uniforms[n].value;r&&r.isTexture?t.uniforms[n]={type:`t`,value:r.toJSON(e).uuid}:r&&r.isColor?t.uniforms[n]={type:`c`,value:r.getHex()}:r&&r.isVector2?t.uniforms[n]={type:`v2`,value:r.toArray()}:r&&r.isVector3?t.uniforms[n]={type:`v3`,value:r.toArray()}:r&&r.isVector4?t.uniforms[n]={type:`v4`,value:r.toArray()}:r&&r.isMatrix3?t.uniforms[n]={type:`m3`,value:r.toArray()}:r&&r.isMatrix4?t.uniforms[n]={type:`m4`,value:r.toArray()}:t.uniforms[n]={value:r}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let e in this.extensions)this.extensions[e]===!0&&(n[e]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let r=e.uniforms[n];switch(this.uniforms[n]={},r.type){case`t`:this.uniforms[n].value=t[r.value]||null;break;case`c`:this.uniforms[n].value=new J().setHex(r.value);break;case`v2`:this.uniforms[n].value=new U().fromArray(r.value);break;case`v3`:this.uniforms[n].value=new W().fromArray(r.value);break;case`v4`:this.uniforms[n].value=new lr().fromArray(r.value);break;case`m3`:this.uniforms[n].value=new G().fromArray(r.value);break;case`m4`:this.uniforms[n].value=new q().fromArray(r.value);break;default:this.uniforms[n].value=r.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let t in e.extensions)this.extensions[t]=e.extensions[t];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},_u=class extends gu{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type=`RawShaderMaterial`}},vu=class extends as{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type=`MeshStandardMaterial`,this.defines={STANDARD:``},this.color=new J(0xffffff),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new J(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new U(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Cr,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:``},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},yu=class extends vu{constructor(e){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:``,PHYSICAL:``},this.type=`MeshPhysicalMaterial`,this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new U(1,1),this.clearcoatNormalMap=null,this.diffuseRoughnessMap=null,this.ior=1.5,this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessMinimum=100,this.iridescenceThicknessMaximum=400,this.iridescenceThicknessMap=null,this.sheenColor=new J(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new J(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new J(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._diffuseRoughness=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(e)}get anisotropy(){return this._anisotropy}set anisotropy(e){this._anisotropy>0!=e>0&&this.version++,this._anisotropy=e}get clearcoat(){return this._clearcoat}set clearcoat(e){this._clearcoat>0!=e>0&&this.version++,this._clearcoat=e}get diffuseRoughness(){return this._diffuseRoughness}set diffuseRoughness(e){this._diffuseRoughness>0!=e>0&&this.version++,this._diffuseRoughness=e}get iridescence(){return this._iridescence}set iridescence(e){this._iridescence>0!=e>0&&this.version++,this._iridescence=e}get dispersion(){return this._dispersion}set dispersion(e){this._dispersion>0!=e>0&&this.version++,this._dispersion=e}get reflectivity(){return H(2.5*(this.ior-1)/(this.ior+1),0,1)}set reflectivity(e){this.ior=(1+.4*e)/(1-.4*e)}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(e){this._retroreflectivity>0!=e>0&&this.version++,this._retroreflectivity=e}get sheen(){return this._sheen}set sheen(e){this._sheen>0!=e>0&&this.version++,this._sheen=e}get transmission(){return this._transmission}set transmission(e){this._transmission>0!=e>0&&this.version++,this._transmission=e}get iridescenceThicknessRange(){return an(`MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".`),[this.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum]}set iridescenceThicknessRange(e){an(`MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".`),this.iridescenceThicknessMinimum=e[0],this.iridescenceThicknessMaximum=e[1]}copy(e){return super.copy(e),this.defines={STANDARD:``,PHYSICAL:``},this.anisotropy=e.anisotropy,this.anisotropyRotation=e.anisotropyRotation,this.anisotropyMap=e.anisotropyMap,this.clearcoat=e.clearcoat,this.clearcoatMap=e.clearcoatMap,this.clearcoatRoughness=e.clearcoatRoughness,this.clearcoatRoughnessMap=e.clearcoatRoughnessMap,this.clearcoatNormalMap=e.clearcoatNormalMap,this.clearcoatNormalScale.copy(e.clearcoatNormalScale),this.diffuseRoughness=e.diffuseRoughness,this.diffuseRoughnessMap=e.diffuseRoughnessMap,this.dispersion=e.dispersion,this.ior=e.ior,this.iridescence=e.iridescence,this.iridescenceMap=e.iridescenceMap,this.iridescenceIOR=e.iridescenceIOR,this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum,this.iridescenceThicknessMap=e.iridescenceThicknessMap,this.retroreflectivity=e.retroreflectivity,this.sheen=e.sheen,this.sheenColor.copy(e.sheenColor),this.sheenColorMap=e.sheenColorMap,this.sheenRoughness=e.sheenRoughness,this.sheenRoughnessMap=e.sheenRoughnessMap,this.transmission=e.transmission,this.transmissionMap=e.transmissionMap,this.thickness=e.thickness,this.thicknessMap=e.thicknessMap,this.attenuationDistance=e.attenuationDistance,this.attenuationColor.copy(e.attenuationColor),this.specularIntensity=e.specularIntensity,this.specularIntensityMap=e.specularIntensityMap,this.specularColor.copy(e.specularColor),this.specularColorMap=e.specularColorMap,this}},bu=class extends as{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type=`MeshDepthMaterial`,this.depthPacking=yt,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},xu=class extends as{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type=`MeshDistanceMaterial`,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Su(e,t){return!e||e.constructor===t?e:typeof t.BYTES_PER_ELEMENT==`number`?new t(e):Array.prototype.slice.call(e)}function Cu(e){return e!==void 0&&e.inTangents!==void 0&&e.outTangents!==void 0}function wu(e){let t=e.length,n=Array(t);for(let e=0;e!==t;++e)n[e]=e;return n.sort(function(t,n){return e[t]-e[n]}),n}function Tu(e,t,n){let r=e.length,i=new e.constructor(r);for(let a=0,o=0;o!==r;++a){let r=n[a]*t;for(let n=0;n!==t;++n)i[o++]=e[r+n]}return i}var Eu=class{constructor(e,t,n,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r===void 0?new t.constructor(n):r,this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,r=t[n],i=t[n-1];e:{t:{let a;n:{r:if(!(e<r)){for(let a=n+2;;){if(r===void 0){if(e<i)break r;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(i=r,r=t[++n],e<r)break t}a=t.length;break n}if(!(e>=i)){let o=t[1];e<o&&(n=2,i=o);for(let a=n-2;;){if(i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===a)break;if(r=i,i=t[--n-1],e>=i)break t}a=n,n=0;break n}break e}for(;n<a;){let r=n+a>>>1;e<t[r]?a=r:n=r+1}if(r=t[n],(i=t[n-1])===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,i,r)}return this.interpolate_(n,i,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r;for(let e=0;e!==r;++e)t[e]=n[i+e];return t}interpolate_(){throw Error(`THREE.Interpolant: Call to abstract method.`)}intervalChanged_(){}},ed=class extends Eu{constructor(e,t,n,r){super(e,t,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:ht,endingEnd:ht}}intervalChanged_(e,t,n){let r=this.parameterPositions,i=e-2,a=e+1,o=r[i],s=r[a];if(o===void 0)switch(this.getSettings_().endingStart){case gt:i=e,o=2*t-n;break;case _t:i=r.length-2,o=t+r[i]-r[i+1];break;default:i=e,o=n}if(s===void 0)switch(this.getSettings_().endingEnd){case gt:a=e,s=2*n-t;break;case _t:a=1,s=n+r[1]-r[0];break;default:a=e-1,s=t}let c=(n-t)*.5,l=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(s-n),this._offsetPrev=i*l,this._offsetNext=a*l}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,p=(n-t)/(r-t),m=p*p,h=m*p,g=-d*h+2*d*m-d*p,_=(1+d)*h+(-1.5-2*d)*m+(-.5+d)*p+1,v=(-1-f)*h+(1.5+f)*m+.5*p,y=f*h-f*m;for(let e=0;e!==o;++e)i[e]=g*a[l+e]+_*a[c+e]+v*a[s+e]+y*a[u+e];return i}},td=class extends Eu{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=(n-t)/(r-t),u=1-l;for(let e=0;e!==o;++e)i[e]=a[c+e]*u+a[s+e]*l;return i}},nd=class extends Eu{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e){return this.copySampleValue_(e-1)}},rd=class extends Eu{interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this.inTangents,u=this.outTangents;if(!l||!u){let e=(n-t)/(r-t),l=1-e;for(let t=0;t!==o;++t)i[t]=a[c+t]*l+a[s+t]*e;return i}let d=o*2,f=e-1;for(let p=0;p!==o;++p){let o=a[c+p],m=a[s+p],h=f*d+p*2,g=u[h],_=u[h+1],v=e*d+p*2,y=l[v],b=l[v+1],x=od(n,t,g,y,r);i[p]=id(x,o,_,b,m)}return i}};function id(e,t,n,r,i){let a=1-e;return a*a*a*t+3*a*a*e*n+3*a*e*e*r+e*e*e*i}function ad(e,t,n,r,i){let a=1-e;return 3*a*a*(n-t)+6*a*e*(r-n)+3*e*e*(i-r)}function od(e,t,n,r,i){let a=(e-t)/(i-t);for(let o=0;o<8;o++){let o=id(a,t,n,r,i)-e;if(Math.abs(o)<1e-10)break;let s=ad(a,t,n,r,i);if(Math.abs(s)<1e-10)break;a=Math.max(0,Math.min(1,a-o/s))}return a}var sd=class{constructor(e,t,n,r){if(e===void 0)throw Error(`THREE.KeyframeTrack: track name is undefined`);if(t===void 0||t.length===0)throw Error(`THREE.KeyframeTrack: no keyframes in track named `+e);this.name=e,this.times=Su(t,this.TimeBufferType),this.values=Su(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Su(e.times,Array),values:Su(e.values,Array)};let t=e.getInterpolation();t!==e.DefaultInterpolation&&(n.interpolation=t),Cu(e.settings)&&(n.settings={inTangents:Su(e.settings.inTangents,Array),outTangents:Su(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new nd(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new td(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new ed(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new rd(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case pt:t=this.InterpolantFactoryMethodDiscrete;break;case R:t=this.InterpolantFactoryMethodLinear;break;case z:t=this.InterpolantFactoryMethodSmooth;break;case mt:t=this.InterpolantFactoryMethodBezier}if(t===void 0){let t=`unsupported interpolation for `+this.ValueTypeName+` keyframe track named `+this.name;if(this.createInterpolant===void 0){if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw Error(t)}return B(`KeyframeTrack:`,t),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return pt;case this.InterpolantFactoryMethodLinear:return R;case this.InterpolantFactoryMethodSmooth:return z;case this.InterpolantFactoryMethodBezier:return mt}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]+=e;Cu(this.settings)&&(cd(this.settings.inTangents,e),cd(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]*=e;Cu(this.settings)&&(ld(this.settings.inTangents,e),ld(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,r=n.length,i=0,a=r-1;for(;i!==r&&n[i]<e;)++i;for(;a!==-1&&n[a]>t;)--a;if(++a,i!==0||a!==r){i>=a&&(a=Math.max(a,1),i=a-1);let e=this.getValueSize();this.times=n.slice(i,a),this.values=this.values.slice(i*e,a*e)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(V(`KeyframeTrack: Invalid value size in track.`,this),e=!1);let n=this.times,r=this.values,i=n.length;i===0&&(V(`KeyframeTrack: Track is empty.`,this),e=!1);let a=null;for(let t=0;t!==i;t++){let r=n[t];if(typeof r==`number`&&isNaN(r)){V(`KeyframeTrack: Time is not a valid number.`,this,t,r),e=!1;break}if(a!==null&&a>r){V(`KeyframeTrack: Out of order keys.`,this,t,r,a),e=!1;break}a=r}if(r!==void 0&&ArrayBuffer.isView(r)&&!(r instanceof DataView))for(let t=0,n=r.length;t!==n;++t){let n=r[t];if(isNaN(n)){V(`KeyframeTrack: Value is not a valid number.`,this,t,n),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===z,i=e.length-1,a=1;for(let o=1;o<i;++o){let i=!1,s=e[o];if(s!==e[o+1]&&(o!==1||s!==e[0])){if(r)i=!0;else{let e=o*n,r=e-n,a=e+n;for(let o=0;o!==n;++o){let n=t[e+o];if(n!==t[r+o]||n!==t[a+o]){i=!0;break}}}}if(i){if(o!==a){e[a]=e[o];let r=o*n,i=a*n;for(let e=0;e!==n;++e)t[i+e]=t[r+e]}++a}}if(i>0){e[a]=e[i];for(let e=i*n,r=a*n,o=0;o!==n;++o)t[r+o]=t[e+o];++a}return a===e.length?(this.times=e,this.values=t):(this.times=e.slice(0,a),this.values=t.slice(0,a*n)),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=new this.constructor(this.name,e,t);return n.createInterpolant=this.createInterpolant,Cu(this.settings)&&(n.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),n}};function cd(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]+=t}function ld(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]*=t}sd.prototype.ValueTypeName=``,sd.prototype.TimeBufferType=Float32Array,sd.prototype.ValueBufferType=Float32Array,sd.prototype.DefaultInterpolation=R;var ud=class extends sd{constructor(e,t,n){super(e,t,n)}};ud.prototype.ValueTypeName=`bool`,ud.prototype.ValueBufferType=Array,ud.prototype.DefaultInterpolation=pt,ud.prototype.InterpolantFactoryMethodLinear=void 0,ud.prototype.InterpolantFactoryMethodSmooth=void 0;var dd=class extends sd{constructor(e,t,n,r){super(e,t,n,r)}};dd.prototype.ValueTypeName=`color`;var fd=class extends sd{constructor(e,t,n,r){super(e,t,n,r)}};fd.prototype.ValueTypeName=`number`;var pd=class extends Eu{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=(n-t)/(r-t),c=e*o;for(let e=c+o;c!==e;c+=4)bn.slerpFlat(i,0,a,c-o,a,c,s);return i}},md=class extends sd{constructor(e,t,n,r){super(e,t,n,r)}InterpolantFactoryMethodLinear(e){return new pd(this.times,this.values,this.getValueSize(),e)}};md.prototype.ValueTypeName=`quaternion`,md.prototype.InterpolantFactoryMethodSmooth=void 0;var hd=class extends sd{constructor(e,t,n){super(e,t,n)}};hd.prototype.ValueTypeName=`string`,hd.prototype.ValueBufferType=Array,hd.prototype.DefaultInterpolation=pt,hd.prototype.InterpolantFactoryMethodLinear=void 0,hd.prototype.InterpolantFactoryMethodSmooth=void 0;var gd=class extends sd{constructor(e,t,n,r){super(e,t,n,r)}};gd.prototype.ValueTypeName=`vector`;var _d=class{constructor(e=``,t=-1,n=[],r=vt){this.name=e,this.tracks=n,this.duration=t,this.blendMode=r,this.uuid=fn(),this.userData={},this.duration<0&&this.resetDuration()}static parse(e){let t=[],n=e.tracks,r=1/(e.fps||1);for(let e=0,i=n.length;e!==i;++e)t.push(vd(n[e]).scale(r));let i=new this(e.name,e.duration,t,e.blendMode);return i.uuid=e.uuid,i.userData=JSON.parse(e.userData||`{}`),i}static toJSON(e){let t=[],n=e.tracks,r={name:e.name,duration:e.duration,tracks:t,uuid:e.uuid,blendMode:e.blendMode,userData:JSON.stringify(e.userData)};for(let e=0,r=n.length;e!==r;++e)t.push(sd.toJSON(n[e]));return r}static CreateFromMorphTargetSequence(e,t,n,r){let i=t.length,a=[];for(let e=0;e<i;e++){let o=[],s=[];o.push((e+i-1)%i,e,(e+1)%i),s.push(0,1,0);let c=wu(o);o=Tu(o,1,c),s=Tu(s,1,c),!r&&o[0]===0&&(o.push(i),s.push(s[0])),a.push(new fd(`.morphTargetInfluences[`+t[e].name+`]`,o,s).scale(1/n))}return new this(e,-1,a)}static findByName(e,t){let n=e;Array.isArray(e)||(n=e.geometry&&e.geometry.animations||e.animations);for(let e=0;e<n.length;e++)if(n[e].name===t)return n[e];return null}static CreateClipsFromMorphTargetSequences(e,t,n){let r={},i=/^([\w-]*?)([\d]+)$/;for(let t=0,n=e.length;t<n;t++){let n=e[t],a=n.name.match(i);if(a&&a.length>1){let e=a[1],t=r[e];t||(r[e]=t=[]),t.push(n)}}let a=[];for(let e in r)a.push(this.CreateFromMorphTargetSequence(e,r[e],t,n));return a}resetDuration(){let e=this.tracks,t=0;for(let n=0,r=e.length;n!==r;++n){let e=this.tracks[n];t=Math.max(t,e.times[e.times.length-1])}return this.duration=t,this}trim(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].trim(0,this.duration);return this}validate(){let e=!0;for(let t=0;t<this.tracks.length;t++)e&&=this.tracks[t].validate();return e}optimize(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].optimize();return this}clone(){let e=[];for(let t=0;t<this.tracks.length;t++)e.push(this.tracks[t].clone());let t=new this.constructor(this.name,this.duration,e,this.blendMode);return t.userData=JSON.parse(JSON.stringify(this.userData)),t}toJSON(){return this.constructor.toJSON(this)}};function vd(e){if(e.type===void 0)throw Error(`THREE.KeyframeTrack: track type undefined, can not parse`);let t=function(e){switch(e.toLowerCase()){case`scalar`:case`double`:case`float`:case`number`:case`integer`:return fd;case`vector`:case`vector2`:case`vector3`:case`vector4`:return gd;case`color`:return dd;case`quaternion`:return md;case`bool`:case`boolean`:return ud;case`string`:return hd}throw Error(`THREE.KeyframeTrack: Unsupported typeName: `+e)}(e.type),n;if(e.times===void 0){let t=[],n=[];(function(e,t,n,r){let i=1,a=e[0];for(;a!==void 0&&a[r]===void 0;)a=e[i++];if(a===void 0)return;let o=a[r];if(o!==void 0){if(Array.isArray(o))do(o=a[r])!==void 0&&(t.push(a.time),n.push(...o)),a=e[i++];while(a!==void 0);else if(o.toArray!==void 0)do(o=a[r])!==void 0&&(t.push(a.time),o.toArray(n,n.length)),a=e[i++];while(a!==void 0);else do(o=a[r])!==void 0&&(t.push(a.time),n.push(o)),a=e[i++];while(a!==void 0)}})(e.keys,t,n,`value`),e.times=t,e.values=n}return n=t.parse===void 0?new t(e.name,e.times,e.values,e.interpolation):t.parse(e),Cu(e.settings)&&(n.settings={inTangents:Su(e.settings.inTangents,Float32Array),outTangents:Su(e.settings.outTangents,Float32Array)}),n}var yd={enabled:!1,files:{},add:function(e,t){this.enabled!==!1&&(bd(e)||(this.files[e]=t))},get:function(e){if(this.enabled!==!1&&!bd(e))return this.files[e]},remove:function(e){delete this.files[e]},clear:function(){this.files={}}};function bd(e){try{let t=e.slice(e.indexOf(`:`)+1);return new URL(t).protocol===`blob:`}catch{return!1}}var xd=new class{constructor(e,t,n){let r=this,i=!1,a=0,o=0,s,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(e){o++,i===!1&&r.onStart!==void 0&&r.onStart(e,a,o),i=!0},this.itemEnd=function(e){a++,r.onProgress!==void 0&&r.onProgress(e,a,o),a===o&&(i=!1,r.onLoad!==void 0&&r.onLoad())},this.itemError=function(e){r.onError!==void 0&&r.onError(e)},this.resolveURL=function(e){return e=e.normalize(`NFC`),s?s(e):e},this.setURLModifier=function(e){return s=e,this},this.addHandler=function(e,t){return c.push(e,t),this},this.removeHandler=function(e){let t=c.indexOf(e);return t!==-1&&c.splice(t,2),this},this.getHandler=function(e){for(let t=0,n=c.length;t<n;t+=2){let n=c[t],r=c[t+1];if(n.global&&(n.lastIndex=0),n.test(e))return r}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||=new AbortController,this._abortController}},Sd=class{constructor(e){this.manager=e===void 0?xd:e,this.crossOrigin=`anonymous`,this.withCredentials=!1,this.path=``,this.resourcePath=``,this.requestHeader={},this.priority=`auto`,this.cache=`default`,typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(r,i){n.load(e,r,t,i)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};Sd.DEFAULT_MATERIAL_NAME=`__DEFAULT`;var Cd={},wd=class extends Error{constructor(e,t){super(e),this.response=t}},Td=class extends Sd{constructor(e){super(e),this.mimeType=``,this.responseType=``,this._abortController=new AbortController}load(e,t,n,r){e===void 0&&(e=``),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let i=yd.get(`file:${e}`);if(i!==void 0){this.manager.itemStart(e),setTimeout(()=>{t&&t(i),this.manager.itemEnd(e)},0);return}if(Cd[e]!==void 0){Cd[e].push({onLoad:t,onProgress:n,onError:r});return}Cd[e]=[],Cd[e].push({onLoad:t,onProgress:n,onError:r});let a=new Request(e,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?`include`:`same-origin`,priority:this.priority,cache:this.cache,signal:typeof AbortSignal.any==`function`?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal}),o=this.mimeType,s=this.responseType;fetch(a).then(t=>{if(t.status===200||t.status===0){if(t.status===0&&B(`FileLoader: HTTP Status 0 received.`),typeof ReadableStream>`u`||t.body===void 0||t.body.getReader===void 0)return t;let n=Cd[e],r=t.body.getReader(),i=t.headers.get(`X-File-Size`)||t.headers.get(`Content-Length`),a=i?parseInt(i):0,o=a!==0,s=0,c=new ReadableStream({start(e){t();function t(){r.read().then(({done:r,value:i})=>{if(r)e.close();else{s+=i.byteLength;let r=new ProgressEvent(`progress`,{lengthComputable:o,loaded:s,total:a});for(let e=0,t=n.length;e<t;e++){let t=n[e];t.onProgress&&t.onProgress(r)}e.enqueue(i),t()}},t=>{e.error(t)})}}});return new Response(c)}throw new wd(`fetch for "${t.url}" responded with ${t.status}: ${t.statusText}`,t)}).then(e=>{switch(s){case`arraybuffer`:return e.arrayBuffer();case`blob`:return e.blob();case`document`:return e.text().then(e=>new DOMParser().parseFromString(e,o));case`json`:return e.json();default:if(o===``)return e.text();{let t=/charset="?([^;"\s]*)"?/i.exec(o),n=t&&t[1]?t[1].toLowerCase():void 0,r=new TextDecoder(n);return e.arrayBuffer().then(e=>r.decode(e))}}}).then(t=>{yd.add(`file:${e}`,t);let n=Cd[e];delete Cd[e];for(let e=0,r=n.length;e<r;e++){let r=n[e];r.onLoad&&r.onLoad(t)}}).catch(t=>{let n=Cd[e];if(n===void 0)throw this.manager.itemError(e),t;delete Cd[e];for(let e=0,r=n.length;e<r;e++){let r=n[e];r.onError&&r.onError(t)}this.manager.itemError(e)}).finally(()=>{this.manager.itemEnd(e)}),this.manager.itemStart(e)}setResponseType(e){return this.responseType=e,this}setMimeType(e){return this.mimeType=e,this}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}},Ed=new WeakMap,ef=class extends Sd{constructor(e){super(e)}load(e,t,n,r){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let i=this,a=yd.get(`image:${e}`);if(a!==void 0){if(a.complete===!0)i.manager.itemStart(e),setTimeout(function(){t&&t(a),i.manager.itemEnd(e)},0);else{let e=Ed.get(a);e===void 0&&(e=[],Ed.set(a,e)),e.push({onLoad:t,onError:r})}return a}let o=en(`img`);function s(){l(),t&&t(this);let n=Ed.get(this)||[];for(let e=0;e<n.length;e++){let t=n[e];t.onLoad&&t.onLoad(this)}Ed.delete(this),i.manager.itemEnd(e)}function c(t){l(),r&&r(t),yd.remove(`image:${e}`);let n=Ed.get(this)||[];for(let e=0;e<n.length;e++){let r=n[e];r.onError&&r.onError(t)}Ed.delete(this),i.manager.itemError(e),i.manager.itemEnd(e)}function l(){o.removeEventListener(`load`,s,!1),o.removeEventListener(`error`,c,!1)}return o.addEventListener(`load`,s,!1),o.addEventListener(`error`,c,!1),e.slice(0,5)!==`data:`&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),yd.add(`image:${e}`,o),i.manager.itemStart(e),o.fetchPriority=this.priority,o.src=e,o}},tf=class extends Sd{constructor(e){super(e)}load(e,t,n,r){let i=new cr,a=new ef(this.manager);return a.setPriority(this.priority),a.setCache(this.cache),a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(e,function(e){i.image=e,i.needsUpdate=!0,t!==void 0&&t(i)},n,r),i}},nf=class extends hi{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type=`Light`,this.color=new J(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},rf=class extends nf{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type=`HemisphereLight`,this.position.copy(hi.DEFAULT_UP),this.updateMatrix(),this.groundColor=new J(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},af=new q,of=new W,sf=new W,cf=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new U(512,512),this.mapType=y,this.map=null,this.mapPass=null,this.matrix=new q,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new il,this._frameExtents=new U(1,1),this._viewportCount=1,this._viewports=[new lr(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;of.setFromMatrixPosition(e.matrixWorld),t.position.copy(of),sf.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(sf),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,r){af.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(af,e.coordinateSystem,e.reversedDepth);let i=this._frameExtents,a=r?r.z/i.x:1,o=r?r.w/i.y:1,s=r?r.x/i.x:0,c=r?r.y/i.y:0;e.coordinateSystem===2001||e.reversedDepth?t.set(.5*a,0,0,.5*a+s,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):t.set(.5*a,0,0,.5*a+s,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),t.multiply(af)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this.filterNode=e.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.autoUpdate=this.autoUpdate,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},lf=new W,uf=new bn,df=new W,ff=class extends hi{constructor(){super(),this.isCamera=!0,this.type=`Camera`,this.matrixWorldInverse=new q,this.projectionMatrix=new q,this.projectionMatrixInverse=new q,this.coordinateSystem=Et,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(lf,uf,df),df.x===1&&df.y===1&&df.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(lf,uf,df.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){let r=super.updateWorldMatrix(e,t,n);return this.matrixWorld.decompose(lf,uf,df),df.x===1&&df.y===1&&df.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(lf,uf,df.set(1,1,1)).invert(),r}clone(){return new this.constructor().copy(this)}},pf=new W,mf=new U,hf=new U,gf=class extends ff{constructor(e=50,t=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type=`PerspectiveCamera`,this.fov=e,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=dn*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(un*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return dn*2*Math.atan(Math.tan(un*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){pf.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(pf.x,pf.y).multiplyScalar(-e/pf.z),pf.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(pf.x,pf.y).multiplyScalar(-e/pf.z)}getViewSize(e,t){return this.getViewBounds(e,mf,hf),t.subVectors(hf,mf)}setViewOffset(e,t,n,r,i,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(un*.5*this.fov)/this.zoom,n=2*t,r=this.aspect*n,i=-.5*r,a=this.view;if(this.view!==null&&this.view.enabled){let e=a.fullWidth,o=a.fullHeight;i+=a.offsetX*r/e,t-=a.offsetY*n/o,r*=a.width/e,n*=a.height/o}let o=this.filmOffset;o!==0&&(i+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(i,i+r,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},_f=class extends cf{constructor(){super(new gf(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(e){let t=this.camera,n=dn*2*e.angle*this.focus,r=this.mapSize.width/this.mapSize.height*this.aspect,i=e.distance||t.far;(n!==t.fov||r!==t.aspect||i!==t.far)&&(t.fov=n,t.aspect=r,t.far=i,t.updateProjectionMatrix()),super.updateMatrices(e)}copy(e){return super.copy(e),this.focus=e.focus,this.aspect=e.aspect,this}toJSON(){let e=super.toJSON();return e.focus=this.focus,e.aspect=this.aspect,e}},vf=class extends nf{constructor(e,t,n=0,r=Math.PI/3,i=0,a=2){super(e,t),this.isSpotLight=!0,this.type=`SpotLight`,this.position.copy(hi.DEFAULT_UP),this.updateMatrix(),this.target=new hi,this.distance=n,this.angle=r,this.penumbra=i,this.decay=a,this.map=null,this.shadow=new _f}get power(){return this.intensity*Math.PI}set power(e){this.intensity=e/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.angle=e.angle,this.penumbra=e.penumbra,this.decay=e.decay,this.target=e.target.clone(),this.map=e.map,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.angle=this.angle,t.object.decay=this.decay,t.object.penumbra=this.penumbra,t.object.target=this.target.uuid,this.map&&this.map.isTexture&&(t.object.map=this.map.toJSON(e).uuid),t.object.shadow=this.shadow.toJSON(),t}},yf=class extends cf{constructor(){super(new gf(90,1,.5,500)),this.isPointLightShadow=!0}},bf=class extends nf{constructor(e,t,n=0,r=2){super(e,t),this.isPointLight=!0,this.type=`PointLight`,this.distance=n,this.decay=r,this.shadow=new yf}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.decay=this.decay,t.object.shadow=this.shadow.toJSON(),t}},xf=class extends ff{constructor(e=-1,t=1,n=1,r=-1,i=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type=`OrthographicCamera`,this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=r,this.near=i,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,r,i,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,i=n-e,a=n+e,o=r+t,s=r-t;if(this.view!==null&&this.view.enabled){let e=(this.right-this.left)/this.view.fullWidth/this.zoom,t=(this.top-this.bottom)/this.view.fullHeight/this.zoom;i+=e*this.view.offsetX,a=i+e*this.view.width,o-=t*this.view.offsetY,s=o-t*this.view.height}this.projectionMatrix.makeOrthographic(i,a,o,s,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Sf=class extends cf{constructor(){super(new xf(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Cf=class extends nf{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type=`DirectionalLight`,this.position.copy(hi.DEFAULT_UP),this.updateMatrix(),this.target=new hi,this.shadow=new Sf}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}},wf=class{static extractUrlBase(e){let t=e.lastIndexOf(`/`);return t===-1?`./`:e.slice(0,t+1)}static resolveURL(e,t){return typeof e!=`string`||e===``?``:(/^https?:\/\//i.test(t)&&/^\//.test(e)&&(t=t.replace(/(^https?:\/\/[^\/]+).*/i,`$1`)),/^(https?:)?\/\//i.test(e)||/^data:.*,.*$/i.test(e)||/^blob:.*$/i.test(e)?e:t+e)}},Tf=new WeakMap,Ef=class extends Sd{constructor(e){super(e),this.isImageBitmapLoader=!0,typeof createImageBitmap>`u`&&B(`ImageBitmapLoader: createImageBitmap() not supported.`),typeof fetch>`u`&&B(`ImageBitmapLoader: fetch() not supported.`),this.options={premultiplyAlpha:`none`},this._abortController=new AbortController}setOptions(e){return this.options=e,this}load(e,t,n,r){e===void 0&&(e=``),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let i=this,a=yd.get(`image-bitmap:${e}`);if(a!==void 0){if(i.manager.itemStart(e),a.then){a.then(n=>{Tf.has(a)===!0?(r&&r(Tf.get(a)),i.manager.itemError(e)):t&&t(n),i.manager.itemEnd(e)});return}setTimeout(function(){t&&t(a),i.manager.itemEnd(e)},0);return}let o={};o.credentials=this.withCredentials||this.crossOrigin!==`anonymous`?`include`:`same-origin`,o.headers=this.requestHeader,o.priority=this.priority,o.cache=this.cache,o.signal=typeof AbortSignal.any==`function`?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal;let s=fetch(e,o).then(function(e){return e.blob()}).then(function(e){return createImageBitmap(e,Object.assign({},i.options,{colorSpaceConversion:`none`}))}).then(function(n){return yd.add(`image-bitmap:${e}`,n),t&&t(n),i.manager.itemEnd(e),n}).catch(function(t){r&&r(t),Tf.set(s,t),yd.remove(`image-bitmap:${e}`),i.manager.itemError(e),i.manager.itemEnd(e)});yd.add(`image-bitmap:${e}`,s),i.manager.itemStart(e)}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}},ep=-90,tp=1,np=class extends hi{constructor(e,t,n){super(),this.type=`CubeCamera`,this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new gf(ep,tp,e,t);r.layers=this.layers,this.add(r);let i=new gf(ep,tp,e,t);i.layers=this.layers,this.add(i);let a=new gf(ep,tp,e,t);a.layers=this.layers,this.add(a);let o=new gf(ep,tp,e,t);o.layers=this.layers,this.add(o);let s=new gf(ep,tp,e,t);s.layers=this.layers,this.add(s);let c=new gf(ep,tp,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,r,i,a,o,s]=t;for(let e of t)this.remove(e);if(e===2e3)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),i.up.set(0,0,-1),i.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),s.up.set(0,1,0),s.lookAt(0,0,-1);else if(e===2001)n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),i.up.set(0,0,1),i.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),s.up.set(0,-1,0),s.lookAt(0,0,-1);else throw Error(`THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: `+e);for(let e of t)this.add(e),e.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[i,a,o,s,c,l]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let m=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let h=!1;h=e.isWebGLRenderer===!0?e.state.buffers.depth.getReversed():e.reversedDepthBuffer,e.setRenderTarget(n,0,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,i),e.setRenderTarget(n,1,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,s),e.setRenderTarget(n,4,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=m,e.setRenderTarget(n,5,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(u,d,f),e.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},rp=class extends gf{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}},ip=class{constructor(){this._previousTime=0,this._currentTime=0,this._startTime=performance.now(),this._delta=0,this._elapsed=0,this._timescale=1,this._document=null,this._pageVisibilityHandler=null}connect(e){this._document=e,e.hidden!==void 0&&(this._pageVisibilityHandler=ap.bind(this),e.addEventListener(`visibilitychange`,this._pageVisibilityHandler,!1))}disconnect(){this._pageVisibilityHandler!==null&&(this._document.removeEventListener(`visibilitychange`,this._pageVisibilityHandler),this._pageVisibilityHandler=null),this._document=null}getDelta(){return this._delta/1e3}getElapsed(){return this._elapsed/1e3}getTimescale(){return this._timescale}setTimescale(e){return this._timescale=e,this}reset(){return this._currentTime=performance.now()-this._startTime,this}dispose(){this.disconnect()}update(e){return this._pageVisibilityHandler!==null&&this._document.hidden===!0?this._delta=0:(this._previousTime=this._currentTime,this._currentTime=(e===void 0?performance.now():e)-this._startTime,this._delta=(this._currentTime-this._previousTime)*this._timescale,this._elapsed+=this._delta),this}};function ap(){this._document.hidden===!1&&this.reset()}var op=RegExp(`[\\[\\]\\.:\\/]`,`g`),r=`[^\\[\\]\\.:\\/]`,cp=`((?:WC+[\\/:])*)`.replace(`WC`,r),lp=`(?:\\.(WC+)(?:\\[(.+)\\])?)?`.replace(`WC`,r),up=`\\.(WC+)(?:\\[(.+)\\])?`.replace(`WC`,r),dp=RegExp(`^`+cp+`([^\\[\\]:\\/]+)?`+lp+up+`$`),fp=[`material`,`materials`,`bones`,`map`],pp=[`__proto__`,`constructor`,`prototype`],mp=class{constructor(e,t,n){let r=n||hp.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,r)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,r=this._bindings[n];r!==void 0&&r.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let r=this._targetGroup.nCachedObjects_,i=n.length;r!==i;++r)n[r].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},hp=class e{constructor(t,n,r){this.path=n,this.parsedPath=r||e.parseTrackName(n),this.node=e.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,n,r){return t&&t.isAnimationObjectGroup?new e.Composite(t,n,r):new e(t,n,r)}static sanitizeNodeName(e){return e.replace(/\s/g,`_`).replace(op,``)}static parseTrackName(e){let t=dp.exec(e);if(t===null)throw Error(`THREE.PropertyBinding: Cannot parse trackName: `+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=n.nodeName&&n.nodeName.lastIndexOf(`.`);if(r!==void 0&&r!==-1){let e=n.nodeName.substring(r+1);fp.indexOf(e)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=e)}if(n.propertyName===null||n.propertyName.length===0)throw Error(`THREE.PropertyBinding: can not parse propertyName from trackName: `+e);return n}static findNode(e,t){if(t===void 0||t===``||t===`.`||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(e){for(let r=0;r<e.length;r++){let i=e[r];if(i.name===t||i.uuid===t)return i;let a=n(i.children);if(a)return a}return null},r=n(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)e[t++]=n[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let t=this.node,n=this.parsedPath,r=n.objectName,i=n.propertyName,a=n.propertyIndex;if(t||(t=e.findNode(this.rootNode,n.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){B(`PropertyBinding: No target node found for track: `+this.path+`.`);return}if(pp.includes(r)||pp.includes(n.objectIndex)||pp.includes(i)||pp.includes(a)){V(`PropertyBinding: Can not bind to unsafe property for track: `+this.path+`.`);return}if(r){let e=n.objectIndex;switch(r){case`materials`:if(!t.material){V(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.materials){V(`PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.`,this);return}t=t.material.materials;break;case`bones`:if(!t.skeleton){V(`PropertyBinding: Can not bind to bones as node does not have a skeleton.`,this);return}t=t.skeleton.bones;for(let n=0;n<t.length;n++)if(t[n].name===e){e=n;break}break;case`map`:if(`map`in t){t=t.map;break}if(!t.material){V(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.map){V(`PropertyBinding: Can not bind to material.map as node.material does not have a map.`,this);return}t=t.material.map;break;default:if(t[r]===void 0){V(`PropertyBinding: Can not bind to objectName of node undefined.`,this);return}t=t[r]}if(e!==void 0){if(t[e]===void 0){V(`PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.`,this,t);return}t=t[e]}}let o=t[i];if(o===void 0){V(`PropertyBinding: Trying to update property for track: `+n.nodeName+`.`+i+` but it wasn't found.`,t);return}let s=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?s=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(s=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(a!==void 0){if(i===`morphTargetInfluences`){if(!t.geometry){V(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.`,this);return}if(!t.geometry.morphAttributes){V(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.`,this);return}t.morphTargetDictionary[a]!==void 0&&(a=t.morphTargetDictionary[a])}if(o[a]===void 0){V(`PropertyBinding: Trying to update property index for track: `+this.path+` but it wasn't found.`,t);return}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=a}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=i;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][s]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};function gp(e,t,n,r){let i=function(e){switch(e){case y:case b:return{byteLength:1,components:1};case S:case x:case E:return{byteLength:2,components:1};case D:case O:return{byteLength:2,components:4};case w:case C:case T:return{byteLength:4,components:1};case A:case j:return{byteLength:4,components:3}}throw Error(`THREE.TextureUtils: Unknown texture type ${e}.`)}(r);switch(n){case M:return e*t;case F:case ne:return e*t/i.components*i.byteLength;case re:case ie:return e*t*2/i.components*i.byteLength;case N:return e*t*3/i.components*i.byteLength;case ee:case ae:return e*t*4/i.components*i.byteLength;case oe:case se:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case ce:case le:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case de:case pe:return Math.max(e,16)*Math.max(t,8)/4;case ue:case fe:return Math.max(e,8)*Math.max(t,8)/2;case me:case he:case _e:case ve:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case ge:case ye:case be:case xe:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case Se:return Math.floor((e+4)/5)*Math.floor((t+3)/4)*16;case Ce:return Math.floor((e+4)/5)*Math.floor((t+4)/5)*16;case we:return Math.floor((e+5)/6)*Math.floor((t+4)/5)*16;case Te:return Math.floor((e+5)/6)*Math.floor((t+5)/6)*16;case Ee:return Math.floor((e+7)/8)*Math.floor((t+4)/5)*16;case et:return Math.floor((e+7)/8)*Math.floor((t+5)/6)*16;case tt:return Math.floor((e+7)/8)*Math.floor((t+7)/8)*16;case nt:return Math.floor((e+9)/10)*Math.floor((t+4)/5)*16;case rt:return Math.floor((e+9)/10)*Math.floor((t+5)/6)*16;case it:return Math.floor((e+9)/10)*Math.floor((t+7)/8)*16;case at:return Math.floor((e+9)/10)*Math.floor((t+9)/10)*16;case ot:return Math.floor((e+11)/12)*Math.floor((t+9)/10)*16;case st:return Math.floor((e+11)/12)*Math.floor((t+11)/12)*16;case ct:case lt:case I:return Math.ceil(e/4)*Math.ceil(t/4)*16;case ut:case dt:return Math.ceil(e/4)*Math.ceil(t/4)*8;case ft:case L:return Math.ceil(e/4)*Math.ceil(t/4)*16}throw Error(`Unable to determine texture byte length for ${n} format.`)}hp.Composite=mp,hp.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},hp.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},hp.prototype.GetterByBindingType=[hp.prototype._getValue_direct,hp.prototype._getValue_array,hp.prototype._getValue_arrayElement,hp.prototype._getValue_toArray],hp.prototype.SetterByBindingTypeAndVersioning=[[hp.prototype._setValue_direct,hp.prototype._setValue_direct_setNeedsUpdate,hp.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[hp.prototype._setValue_array,hp.prototype._setValue_array_setNeedsUpdate,hp.prototype._setValue_array_setMatrixWorldNeedsUpdate],[hp.prototype._setValue_arrayElement,hp.prototype._setValue_arrayElement_setNeedsUpdate,hp.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[hp.prototype._setValue_fromArray,hp.prototype._setValue_fromArray_setNeedsUpdate,hp.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]],class{static{this.prototype.isMatrix2=!0}constructor(e,t,n,r){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,r)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,r){let i=this.elements;return i[0]=e,i[2]=t,i[1]=n,i[3]=r,this}},typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`register`,{detail:{revision:`188`}})),typeof window<`u`&&(window.__THREE__?B(`WARNING: Multiple instances of Three.js being imported.`):window.__THREE__=`188`);function _p(){let e=null,t=!1,n=null,r=null;function i(t,a){r=e.requestAnimationFrame(i),n(t,a)}return{start:function(){t!==!0&&n!==null&&e!==null&&(r=e.requestAnimationFrame(i),t=!0)},stop:function(){e!==null&&e.cancelAnimationFrame(r),t=!1},setAnimationLoop:function(e){n=e},setContext:function(t){e=t}}}function vp(e){let t=new WeakMap;function n(e,t){return e.start-t.start}return{get:function(e){return e.isInterleavedBufferAttribute&&(e=e.data),t.get(e)},remove:function(n){n.isInterleavedBufferAttribute&&(n=n.data);let r=t.get(n);r&&(e.deleteBuffer(r.buffer),t.delete(n))},update:function(r,i){if(r.isInterleavedBufferAttribute&&(r=r.data),r.isGLBufferAttribute){let e=t.get(r);(!e||e.version<r.version)&&t.set(r,{buffer:r.buffer,type:r.type,bytesPerElement:r.elementSize,version:r.version});return}let a=t.get(r);if(a===void 0)t.set(r,function(t,n){let r=t.array,i=t.usage,a=r.byteLength,o=e.createBuffer(),s;if(e.bindBuffer(n,o),e.bufferData(n,r,i),t.onUploadCallback(),r instanceof Float32Array)s=e.FLOAT;else if(typeof Float16Array<`u`&&r instanceof Float16Array)s=e.HALF_FLOAT;else if(r instanceof Uint16Array)s=e.UNSIGNED_SHORT;else if(r instanceof Int16Array)s=e.SHORT;else if(r instanceof Uint32Array)s=e.UNSIGNED_INT;else if(r instanceof Int32Array)s=e.INT;else if(r instanceof Int8Array)s=e.BYTE;else if(r instanceof Uint8Array)s=e.UNSIGNED_BYTE;else if(r instanceof Uint8ClampedArray)s=e.UNSIGNED_BYTE;else throw Error(`THREE.WebGLAttributes: Unsupported buffer data format: `+r);return{buffer:o,type:s,bytesPerElement:r.BYTES_PER_ELEMENT,version:t.version,size:a}}(r,i));else if(a.version<r.version){if(a.size!==r.array.byteLength)throw Error(`THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.`);(function(t,r,i){let a=r.array,o=r.updateRanges;if(e.bindBuffer(i,t),o.length===0)e.bufferSubData(i,0,a);else{o.sort(n);let t=0;for(let e=1;e<o.length;e++){let n=o[t],r=o[e];r.start<=n.start+n.count+1?n.count=Math.max(n.count,r.start+r.count-n.start):(++t,o[t]=r)}o.length=t+1;for(let t=0,n=o.length;t<n;t++){let n=o[t];e.bufferSubData(i,n.start*a.BYTES_PER_ELEMENT,a,n.start,n.count)}r.clearUpdateRanges()}r.onUploadCallback()})(a.buffer,r,i),a.version=r.version}}}}var Y={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:`gl_FragColor = linearToOutputTexel( gl_FragColor );`,colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,lightprobes_pars_fragment:`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distance_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distance_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},yp=class extends dr{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},r=[n,n,n,n,n,n];this.texture=new tu(r),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new au(5,5,5),i=new gu({name:`CubemapFromEquirect`,uniforms:lu(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:1,blending:0});i.uniforms.tEquirect.value=t;let a=new nc(r,i),o=t.minFilter;return t.minFilter===1008&&(t.minFilter=g),new np(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,n=!0,r=!0){let i=e.getRenderTarget();for(let i=0;i<6;i++)e.setRenderTarget(this,i),e.clear(t,n,r);e.setRenderTarget(i)}},bp=class{constructor(e,t){this._renderer=e,this._name=t,this._cubeCamera=new np(1,10,null),this._boxMesh=new nc(new au(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(e,t){let n;return e.mapping===301||e.mapping===302?(this._cubemapMaterial===null&&(this._cubemapMaterial=wp(this._name)),n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Cp(this._name)),n=this._equirectMaterial),n.uniforms.envMap.value=e,this.render(t,0,n),t}render(e,t,n){let r=this._boxMesh,i=this._cubeCamera;r.material=n,i.renderTarget=e,i.activeMipmapLevel=t;let a=e.width>>t;e.viewport.set(0,0,a,a),i.update(this._renderer,r),e.viewport.set(0,0,e.width,e.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=wp(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Cp(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function xp(e,t,n){return new yp(e,{minFilter:v,generateMipmaps:t,type:E,colorSpace:xt,depthBuffer:n})}function Sp(e,t,n){return new gu({name:e,uniforms:t,vertexShader:Y.cube_vert,fragmentShader:n,side:1,blending:0,depthTest:!1,depthWrite:!1})}function Cp(e){return Sp(e+`EquirectangularToCubemap`,{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function wp(e){return Sp(e+`CubemapToCubemap`,{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var Tp=256,Ep=256,em=512,tm=class{constructor(e){this._cubeMapGenerator=new bp(e,`BackgroundBlur`),this._sourceTarget=null,this._blurMaterial=null}fromTexture(e,t,n=null){let r=t*9-1,i=(r<0?Math.max(r+1,0):2**r)/64,a=Math.min(Math.max(hn(6/i),16),Tp),o=Math.min(2*a,Ep),s=2/o,c=2/a,l=Math.max(Math.sqrt(Math.max(i*i-c*c/3-s*s/6,0)),.25*c);n!==null&&n.width!==a&&(n.dispose(),n=null),n===null&&(n=xp(a,!1,!1),n.texture.minFilter=g);let u=this._getSourceTarget(e);this._blurMaterial===null&&(this._blurMaterial=Sp(`BackgroundBlur`,{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`));let d=this._blurMaterial.uniforms;return d.envMap.value=u.texture,d.falloff.value=-.5/(l*l),d.level.value=Math.log2(u.width/o),d.sourceSize.value=o,d.radius.value=a>16?Math.ceil(4*l/s):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(e){let t=e.image,n=e.mapping===301||e.mapping===302?t[0].width||t[0].image.width:t.width/8,r=Math.min(Math.max(hn(n),Ep),em);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=xp(r,!0,!1)),this._cubeMapGenerator.fromTexture(e,this._sourceTarget),this._sourceTarget}},X={common:{diffuse:{value:new J(0xffffff)},opacity:{value:1},map:{value:null},mapTransform:{value:new G},alphaMap:{value:null},alphaMapTransform:{value:new G},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new G}},envmap:{envMap:{value:null},envMapRotation:{value:new G},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new G}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new G}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new G},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new G},normalScale:{value:new U(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new G},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new G}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new G}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new G}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new J(0xffffff)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new J(0xffffff)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new G},alphaTest:{value:0},uvTransform:{value:new G}},sprite:{diffuse:{value:new J(0xffffff)},opacity:{value:1},center:{value:new U(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new G},alphaMap:{value:null},alphaMapTransform:{value:new G},alphaTest:{value:0}}},nm={basic:{uniforms:n([X.common,X.specularmap,X.envmap,X.aomap,X.lightmap,X.fog]),vertexShader:Y.meshbasic_vert,fragmentShader:Y.meshbasic_frag},lambert:{uniforms:n([X.common,X.specularmap,X.envmap,X.aomap,X.lightmap,X.emissivemap,X.bumpmap,X.normalmap,X.displacementmap,X.fog,X.lights,{emissive:{value:new J(0)},envMapIntensity:{value:1}}]),vertexShader:Y.meshlambert_vert,fragmentShader:Y.meshlambert_frag},phong:{uniforms:n([X.common,X.specularmap,X.envmap,X.aomap,X.lightmap,X.emissivemap,X.bumpmap,X.normalmap,X.displacementmap,X.fog,X.lights,{emissive:{value:new J(0)},specular:{value:new J(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Y.meshphong_vert,fragmentShader:Y.meshphong_frag},standard:{uniforms:n([X.common,X.envmap,X.aomap,X.lightmap,X.emissivemap,X.bumpmap,X.normalmap,X.displacementmap,X.roughnessmap,X.metalnessmap,X.fog,X.lights,{emissive:{value:new J(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Y.meshphysical_vert,fragmentShader:Y.meshphysical_frag},toon:{uniforms:n([X.common,X.aomap,X.lightmap,X.emissivemap,X.bumpmap,X.normalmap,X.displacementmap,X.gradientmap,X.fog,X.lights,{emissive:{value:new J(0)}}]),vertexShader:Y.meshtoon_vert,fragmentShader:Y.meshtoon_frag},matcap:{uniforms:n([X.common,X.bumpmap,X.normalmap,X.displacementmap,X.fog,{matcap:{value:null}}]),vertexShader:Y.meshmatcap_vert,fragmentShader:Y.meshmatcap_frag},points:{uniforms:n([X.points,X.fog]),vertexShader:Y.points_vert,fragmentShader:Y.points_frag},dashed:{uniforms:n([X.common,X.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Y.linedashed_vert,fragmentShader:Y.linedashed_frag},depth:{uniforms:n([X.common,X.displacementmap]),vertexShader:Y.depth_vert,fragmentShader:Y.depth_frag},normal:{uniforms:n([X.common,X.bumpmap,X.normalmap,X.displacementmap,{opacity:{value:1}}]),vertexShader:Y.meshnormal_vert,fragmentShader:Y.meshnormal_frag},sprite:{uniforms:n([X.sprite,X.fog]),vertexShader:Y.sprite_vert,fragmentShader:Y.sprite_frag},background:{uniforms:{uvTransform:{value:new G},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Y.background_vert,fragmentShader:Y.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new G}},vertexShader:Y.backgroundCube_vert,fragmentShader:Y.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Y.cube_vert,fragmentShader:Y.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Y.equirect_vert,fragmentShader:Y.equirect_frag},distance:{uniforms:n([X.common,X.displacementmap,{referencePosition:{value:new W},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Y.distance_vert,fragmentShader:Y.distance_frag},shadow:{uniforms:n([X.lights,X.fog,{color:{value:new J(0)},opacity:{value:1}}]),vertexShader:Y.shadow_vert,fragmentShader:Y.shadow_frag}};nm.physical={uniforms:n([nm.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new G},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new G},clearcoatNormalScale:{value:new U(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new G},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new G},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new G},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new G},sheen:{value:0},sheenColor:{value:new J(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new G},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new G},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new G},transmissionSamplerSize:{value:new U},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new G},attenuationDistance:{value:0},attenuationColor:{value:new J(0)},specularColor:{value:new J(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new G},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new G},anisotropyVector:{value:new U},anisotropyMap:{value:null},anisotropyMapTransform:{value:new G}}]),vertexShader:Y.meshphysical_vert,fragmentShader:Y.meshphysical_frag};var rm={r:0,b:0,g:0},im=new q,am=new G;am.set(-1,0,0,0,1,0,0,0,1);function om(e,t,n,r,i,a){let o=new J(0),s=i===!0?0:1,c,l,u=null,d=0,f=null,p=new WeakMap,m=null;function h(n){let r=n.isScene===!0?n.background:null;if(r&&r.isTexture){let i=r.mapping;r=(i===301||i===302||i===303||i===304)&&n.backgroundBlurriness>0&&r.isPMREMTexture===!1?function(t){let n=t.background,r=p.get(t);r===void 0&&(r={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){r.texture.removeEventListener(`dispose`,r.onTextureDispose),r.texture=null,r.renderTarget.dispose(),r.renderTarget=null}},p.set(t,r));let i=t.backgroundBlurriness;if(r.texture!==n||r.version!==n.pmremVersion||r.blurriness!==i){let t=n.image;if(!(t&&(n.isCubeTexture===!0?t.length===6&&t.includes(void 0)===!1:t.height>0)))return null;m===null&&(m=new tm(e)),r.renderTarget=m.fromTexture(n,i,r.renderTarget),r.texture!==n&&(r.texture!==null&&r.texture.removeEventListener(`dispose`,r.onTextureDispose),n.addEventListener(`dispose`,r.onTextureDispose),r.texture=n),r.version=n.pmremVersion,r.blurriness=i}return r.renderTarget.texture}(n):t.get(r)}return r}function g(t,r){t.getRGB(rm,fu(e)),n.buffers.color.setClear(rm.r,rm.g,rm.b,r,a)}return{getClearColor:function(){return o},setClearColor:function(e,t=1){o.set(e),s=t,g(o,s)},getClearAlpha:function(){return s},setClearAlpha:function(e){s=e,g(o,s)},render:function(t){let r=!1,i=h(t);i===null?g(o,s):i&&i.isColor&&(g(i,1),r=!0);let c=e.xr.getEnvironmentBlendMode();c===`additive`?n.buffers.color.setClear(0,0,0,1,a):c===`alpha-blend`&&n.buffers.color.setClear(0,0,0,0,a),(e.autoClear||r)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil))},addToRenderList:function(t,n){let i=h(n);i&&i.isCubeTexture?(l===void 0&&(l=new nc(new au(1,1,1),new gu({name:`BackgroundCubeMaterial`,uniforms:lu(nm.backgroundCube.uniforms),vertexShader:nm.backgroundCube.vertexShader,fragmentShader:nm.backgroundCube.fragmentShader,side:1,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute(`normal`),l.geometry.deleteAttribute(`uv`),l.onBeforeRender=function(e,t,n){this.matrixWorld.copyPosition(n.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(l)),l.material.uniforms.envMap.value=i,l.material.uniforms.backgroundBlurriness.value=n.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(im.makeRotationFromEuler(n.backgroundRotation)).transpose(),i.isRenderTargetTexture===!1&&l.material.uniforms.backgroundRotation.value.premultiply(am),l.material.toneMapped=K.getTransfer(i.colorSpace)!==Ct,(u!==i||d!==i.version||f!==e.toneMapping)&&(l.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),l.layers.enableAll(),t.unshift(l,l.geometry,l.material,0,0,null)):i&&i.isTexture&&(c===void 0&&(c=new nc(new su(2,2),new gu({name:`BackgroundMaterial`,uniforms:lu(nm.background.uniforms),vertexShader:nm.background.vertexShader,fragmentShader:nm.background.fragmentShader,side:0,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute(`normal`),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=i,c.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,c.material.toneMapped=K.getTransfer(i.colorSpace)!==Ct,i.matrixAutoUpdate===!0&&i.updateMatrix(),c.material.uniforms.uvTransform.value.copy(i.matrix),(u!==i||d!==i.version||f!==e.toneMapping)&&(c.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),c.layers.enableAll(),t.unshift(c,c.geometry,c.material,0,0,null))},dispose:function(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),p=new WeakMap,m!==null&&(m.dispose(),m=null)}}}function sm(e,t){let n=e.getParameter(e.MAX_VERTEX_ATTRIBS),r={},i=l(null),a=i,o=!1;function s(t){return e.bindVertexArray(t)}function c(t){return e.deleteVertexArray(t)}function l(e){let t=[],r=[],i=[];for(let e=0;e<n;e++)t[e]=0,r[e]=0,i[e]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:t,enabledAttributes:r,attributeDivisors:i,object:e,attributes:{},index:null}}function u(){let e=a.newAttributes;for(let t=0,n=e.length;t<n;t++)e[t]=0}function d(e){f(e,0)}function f(t,n){let r=a.newAttributes,i=a.enabledAttributes,o=a.attributeDivisors;r[t]=1,i[t]===0&&(e.enableVertexAttribArray(t),i[t]=1),o[t]!==n&&(e.vertexAttribDivisor(t,n),o[t]=n)}function p(){let t=a.newAttributes,n=a.enabledAttributes;for(let r=0,i=n.length;r<i;r++)n[r]!==t[r]&&(e.disableVertexAttribArray(r),n[r]=0)}function m(t,n,r,i,a,o,s){s===!0?e.vertexAttribIPointer(t,n,r,a,o):e.vertexAttribPointer(t,n,r,i,a,o)}function h(){g(),o=!0,a!==i&&(a=i,s(a.object))}function g(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:function(n,i,c,h,g){let _=!1,v=function(t,n,i,a){let o=a.wireframe===!0,s=r[n.id];s===void 0&&(s={},r[n.id]=s);let c=t.isInstancedMesh===!0?t.id:0,u=s[c];u===void 0&&(u={},s[c]=u);let d=u[i.id];d===void 0&&(d={},u[i.id]=d);let f=d[o];return f===void 0&&(f=l(e.createVertexArray()),d[o]=f),f}(n,h,c,i);a!==v&&(a=v,s(a.object)),(_=function(e,t,n,r){let i=a.attributes,o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=i[t],r=o[t];if(r===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(r=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(r=e.instanceColor)),n===void 0||n.attribute!==r||r&&n.data!==r.data)return!0;s++}return a.attributesNum!==s||a.index!==r}(n,h,c,g))&&function(e,t,n,r){let i={},o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=o[t];n===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(n=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(n=e.instanceColor));let r={};r.attribute=n,n&&n.data&&(r.data=n.data),i[t]=r,s++}a.attributes=i,a.attributesNum=s,a.index=r}(n,h,c,g),g!==null&&t.update(g,e.ELEMENT_ARRAY_BUFFER),(_||o)&&(o=!1,function(n,r,i,a){u();let o=a.attributes,s=i.getAttributes(),c=r.defaultAttributeValues;for(let r in s){let i=s[r];if(i.location>=0){let s=o[r];if(s===void 0&&(r===`instanceMatrix`&&n.instanceMatrix&&(s=n.instanceMatrix),r===`instanceColor`&&n.instanceColor&&(s=n.instanceColor)),s!==void 0){let r=s.normalized,o=s.itemSize,c=t.get(s);if(c===void 0)continue;let l=c.buffer,u=c.type,p=c.bytesPerElement,h=u===e.INT||u===e.UNSIGNED_INT||s.gpuType===1013;if(s.isInterleavedBufferAttribute){let t=s.data,c=t.isInterleavedBuffer===!0?t.stride:t.itemSize,g=s.offset;if(t.isInstancedInterleavedBuffer||t.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)f(i.location+e,t.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=t.meshPerAttribute*t.count)}else for(let e=0;e<i.locationSize;e++)d(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)m(i.location+e,o/i.locationSize,u,r,c*p,(g+o/i.locationSize*e)*p,h)}else{if(s.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)f(i.location+e,s.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=s.meshPerAttribute*s.count)}else for(let e=0;e<i.locationSize;e++)d(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)m(i.location+e,o/i.locationSize,u,r,o*p,o/i.locationSize*e*p,h)}}else if(c!==void 0){let t=c[r];if(t!==void 0)switch(t.length){case 2:e.vertexAttrib2fv(i.location,t);break;case 3:e.vertexAttrib3fv(i.location,t);break;case 4:e.vertexAttrib4fv(i.location,t);break;default:e.vertexAttrib1fv(i.location,t)}}}}p()}(n,i,c,h),g!==null&&e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,t.get(g).buffer))},reset:h,resetDefaultState:g,dispose:function(){h();for(let e in r){let t=r[e];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)c(t[e].object),delete t[e];delete n[e]}}delete r[e]}},releaseStatesOfGeometry:function(e){if(r[e.id]===void 0)return;let t=r[e.id];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)c(t[e].object),delete t[e];delete n[e]}}delete r[e.id]},releaseStatesOfObject:function(e){for(let t in r){let n=r[t],i=e.isInstancedMesh===!0?e.id:0,a=n[i];if(a!==void 0){for(let e in a){let t=a[e];for(let e in t)c(t[e].object),delete t[e];delete a[e]}delete n[i],Object.keys(n).length===0&&delete r[t]}}},releaseStatesOfProgram:function(e){for(let t in r){let n=r[t];for(let t in n){let r=n[t];if(r[e.id]===void 0)continue;let i=r[e.id];for(let e in i)c(i[e].object),delete i[e];delete r[e.id]}}},initAttributes:u,enableAttribute:d,disableUnusedAttributes:p}}function cm(e,t,n){let r;this.setMode=function(e){r=e},this.render=function(t,i){e.drawArrays(r,t,i),n.update(i,r,1)},this.renderInstances=function(t,i,a){a!==0&&(e.drawArraysInstanced(r,t,i,a),n.update(i,r,a))},this.renderMultiDraw=function(e,i,a){if(a===0)return;t.get(`WEBGL_multi_draw`).multiDrawArraysWEBGL(r,e,0,i,0,a);let o=0;for(let e=0;e<a;e++)o+=i[e];n.update(o,r,1)}}function lm(e,t,n,r){let i;function a(t){if(t===`highp`){if(e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.HIGH_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.HIGH_FLOAT).precision>0)return`highp`;t=`mediump`}return t===`mediump`&&e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.MEDIUM_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.MEDIUM_FLOAT).precision>0?`mediump`:`lowp`}let o=n.precision===void 0?`highp`:n.precision,s=a(o);s!==o&&(B(`WebGLRenderer:`,o,`not supported, using`,s,`instead.`),o=s);let c=n.reversedDepthBuffer===!0&&t.has(`EXT_clip_control`),l=n.logarithmicDepthBuffer===!0&&c===!1;n.reversedDepthBuffer===!0&&c===!1&&B(`WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.`),n.logarithmicDepthBuffer===!0&&c===!0&&B(`WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.`);let u=e.getParameter(e.MAX_TEXTURE_IMAGE_UNITS),d=e.getParameter(e.MAX_VERTEX_TEXTURE_IMAGE_UNITS),f=e.getParameter(e.MAX_TEXTURE_SIZE),p=e.getParameter(e.MAX_CUBE_MAP_TEXTURE_SIZE),m=e.getParameter(e.MAX_VERTEX_ATTRIBS),h=e.getParameter(e.MAX_VERTEX_UNIFORM_VECTORS),g=e.getParameter(e.MAX_VARYING_VECTORS),_=e.getParameter(e.MAX_FRAGMENT_UNIFORM_VECTORS),v=e.getParameter(e.MAX_SAMPLES),y=e.getParameter(e.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:function(){if(i!==void 0)return i;if(t.has(`EXT_texture_filter_anisotropic`)===!0){let n=t.get(`EXT_texture_filter_anisotropic`);i=e.getParameter(n.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i},getMaxPrecision:a,textureFormatReadable:function(t){return t===1023||r.convert(t)===e.getParameter(e.IMPLEMENTATION_COLOR_READ_FORMAT)},textureTypeReadable:function(n){let i=n===1016&&(t.has(`EXT_color_buffer_half_float`)||t.has(`EXT_color_buffer_float`));return!(n!==1009&&n!==1015&&!i&&r.convert(n)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_TYPE))},precision:o,logarithmicDepthBuffer:l,reversedDepthBuffer:c,maxTextures:u,maxVertexTextures:d,maxTextureSize:f,maxCubemapSize:p,maxAttributes:m,maxVertexUniforms:h,maxVaryings:g,maxFragmentUniforms:_,maxSamples:v,samples:y}}function um(e){let t=this,n=null,r=0,i=!1,a=!1,o=new rs,s=new G,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(e,t){let n=e.length!==0||t||r!==0||i;return i=t,r=e.length,n},this.beginShadows=function(){a=!0,l(null)},this.endShadows=function(){a=!1},this.setGlobalState=function(e,t){n=l(e,t,0)},this.setState=function(o,s,u){let d=o.clippingPlanes,f=o.clipIntersection,p=o.clipShadows,m=e.get(o);if(!i||d===null||d.length===0||a&&!p)a?l(null):(c.value!==n&&(c.value=n,c.needsUpdate=r>0),t.numPlanes=r,t.numIntersection=0);else{let e=a?0:r,t=e*4,i=m.clippingState||null;c.value=i,i=l(d,s,t,u);for(let e=0;e!==t;++e)i[e]=n[e];m.clippingState=i,this.numIntersection=f?this.numPlanes:0,this.numPlanes+=e}};function l(e,n,r,i){let a=e===null?0:e.length,l=null;if(a!==0){if(l=c.value,i!==!0||l===null){let t=r+a*4,i=n.matrixWorldInverse;s.getNormalMatrix(i),(l===null||l.length<t)&&(l=new Float32Array(t));for(let t=0,n=r;t!==a;++t,n+=4)o.copy(e[t]).applyMatrix4(i,s),o.normal.toArray(l,n),l[n+3]=o.constant}c.value=l,c.needsUpdate=!0}return t.numPlanes=a,t.numIntersection=0,l}}var dm=256,fm=3,pm=20,mm=256,hm=16,gm=3,_m=new W,vm=new J,ym=class e{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new bp(e,`PMREM`),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,r=100,i={}){let{size:a=256,position:o=_m}=i,s=this._renderer;this._setSize(a);let c=this._allocateTarget(),l=this._getSourceTarget(!0);t>0&&(l.texture.mipmapsAutoUpdate=!1);let u=s.autoClear,d=s.autoClearColor,f=s.autoClearDepth,p=s.autoClearStencil,m=e.background;s.autoClear=!0,s.autoClearColor=!0,s.autoClearDepth=!0,s.autoClearStencil=!0,m===null&&(e.background=s.getClearColor(vm));let h=new np(n,r,l);return h.position.copy(o),h.update(s,e),s.autoClear=u,s.autoClearColor=d,s.autoClearDepth=f,s.autoClearStencil=p,e.background=m,t>0&&(l.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(dm,hn(e))}_fromTexture(e,t){e.mapping===301||e.mapping===302?this._setSize(e.image.length===0?dm:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._cubeMapGenerator.fromTexture(e,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=xp(e,!1,!1),n=Math.log2(e)-fm;for(let r=0;r<=n;r++)t.texture.mipmaps.push({width:e>>r,height:e>>r});return t.texture.name=`PMREM`,t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=xp(t,!0,e)),this._sourceTarget}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=Sp(`PMREMGGXConvolution`,{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${mm}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`),this._integrationMaterial=Sp(`PMREMGGXIntegration`,{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:hm}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`));let n=this._cubeSize,r=t.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let a=this._integrationMaterial.uniforms;a.envMap.value=this._sourceTarget.texture,a.sourceLod.value=Math.log2(n/hm);for(let o=0;o<=r;o++){let s=e.lodToRoughness(o,r);if(o>r-gm)a.roughness.value=s,this._cubeMapGenerator.render(t,o,this._integrationMaterial);else{let e=s>0?Math.log2(n)+.5*Math.log2(6/(mm*s**4))+.5:0;i.roughness.value=s,i.lodBias.value=e,this._cubeMapGenerator.render(t,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=Sp(`PMREMSphericalGaussianBlur`,{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${pm}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`));let n=this._blurMaterial,r=n.uniforms,i=this._sourceTarget;r.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,r.envMap.value=i.texture,this._cubeMapGenerator.render(e,0,n),r.envMap.value=e.texture,this._cubeMapGenerator.render(i,0,n)}};function bm(e){let t=new WeakMap,n=new WeakMap,r=null;function i(e,t){return t===303?e.mapping=301:t===304&&(e.mapping=302),e}function a(e){let n=e.target;n.removeEventListener(`dispose`,a);let r=t.get(n);r!==void 0&&(t.delete(n),r.dispose())}function o(e){let t=e.target;t.removeEventListener(`dispose`,o);let r=n.get(t);r!==void 0&&(n.delete(t),r.dispose())}return{get:function(s,c=!1){return s==null?null:c?function(t){if(t&&t.isTexture&&t.isPMREMTexture!==!0){let i=t.mapping,a=i===303||i===304,s=i===301||i===302;if(a||s){let i=n.get(t),c=i===void 0?0:i.texture.pmremVersion;if(t.isRenderTargetTexture&&t.pmremVersion!==c)return r===null&&(r=new ym(e)),i=a?r.fromEquirectangular(t,i):r.fromCubemap(t,i),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),i.texture;if(i!==void 0)return i.texture;{let c=t.image;return a&&c&&c.height>0||s&&c&&function(e){let t=0;for(let n=0;n<6;n++)e[n]!==void 0&&t++;return t===6}(c)?(r===null&&(r=new ym(e)),i=a?r.fromEquirectangular(t):r.fromCubemap(t),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),t.addEventListener(`dispose`,o),i.texture):null}}}return t}(s):function(n){if(n&&n.isTexture){let r=n.mapping;if(r===303||r===304){if(t.has(n))return i(t.get(n).texture,n.mapping);{let r=n.image;if(r&&r.height>0){let o=new yp(r.height);return o.fromEquirectangularTexture(e,n),t.set(n,o),n.addEventListener(`dispose`,a),i(o.texture,n.mapping)}return null}}}return n}(s)},dispose:function(){t=new WeakMap,n=new WeakMap,r!==null&&(r.dispose(),r=null)}}}function xm(e){let t={};function n(n){if(t[n]!==void 0)return t[n];let r=e.getExtension(n);return t[n]=r,r}return{has:function(e){return n(e)!==null},init:function(){n(`EXT_color_buffer_float`),n(`WEBGL_clip_cull_distance`),n(`OES_texture_float_linear`),n(`EXT_color_buffer_half_float`),n(`WEBGL_multisampled_render_to_texture`),n(`WEBGL_render_shared_exponent`)},get:function(e){let t=n(e);return t===null&&an(`WebGLRenderer: `+e+` extension not supported.`),t}}}function Sm(e,t,n,r){let i={},a=new WeakMap,o=new FinalizationRegistry(e=>delete i[e]);function s(e){c(e.target)}function c(e){e.index!==null&&t.remove(e.index);for(let n in e.attributes)t.remove(e.attributes[n]);e.removeEventListener(`dispose`,s),delete i[e.id],o.unregister(e);let c=a.get(e);c&&(t.remove(c),a.delete(e)),r.releaseStatesOfGeometry(e),e.isInstancedBufferGeometry===!0&&delete e._maxInstanceCount,n.memory.geometries--}function l(e){let n=e.index,r=e.attributes.position,i=0;if(r===void 0)return;let o=n===null?r.count-1:n.count,s=new(r.count>=65535?oo:ao)(Math.ceil(o/3)*6,1),c=s.array;if(n!==null){let e=n.array;i=n.version;for(let t=0,n=0;t<o;t+=3){let r=e[t+0],i=e[t+1],a=e[t+2];c[n++]=r,c[n++]=i,c[n++]=i,c[n++]=a,c[n++]=a,c[n++]=r}}else{i=r.version;for(let e=0,t=0;e<o;e+=3){let n=e+0,r=e+1,i=e+2;c[t++]=n,c[t++]=r,c[t++]=r,c[t++]=i,c[t++]=i,c[t++]=n}}s.version=i;let l=a.get(e);l&&t.remove(l),a.set(e,s)}return{get:function(e,t){return i[t.id]===void 0&&(t.addEventListener(`dispose`,s),i[t.id]=new WeakRef(t),o.register(t,t.id,t),n.memory.geometries++),t},update:function(n){let r=n.attributes;for(let n in r)t.update(r[n],e.ARRAY_BUFFER)},getWireframeAttribute:function(e){let t=a.get(e);if(t){let n=e.index;n!==null&&t.version<n.version&&l(e)}else l(e);return a.get(e)},dispose:function(){for(let e in i){let t=i[e].deref();t!==void 0&&c(t)}}}}function Cm(e,t,n){let r,i,a;this.setMode=function(e){r=e},this.setIndex=function(e){i=e.type,a=e.bytesPerElement},this.render=function(t,o){e.drawElements(r,o,i,t*a),n.update(o,r,1)},this.renderInstances=function(t,o,s){s!==0&&(e.drawElementsInstanced(r,o,i,t*a,s),n.update(o,r,s))},this.renderMultiDraw=function(e,a,o){if(o===0)return;t.get(`WEBGL_multi_draw`).multiDrawElementsWEBGL(r,a,0,i,e,0,o);let s=0;for(let e=0;e<o;e++)s+=a[e];n.update(s,r,1)}}function wm(e){let t={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};return{memory:t,render:n,programs:null,autoReset:!0,reset:function(){n.calls=0,n.triangles=0,n.points=0,n.lines=0},update:function(t,r,i){switch(n.calls++,r){case e.TRIANGLES:n.triangles+=t/3*i;break;case e.LINES:n.lines+=t/2*i;break;case e.LINE_STRIP:n.lines+=i*(t-1);break;case e.LINE_LOOP:n.lines+=i*t;break;case e.POINTS:n.points+=i*t;break;default:V(`WebGLInfo: Unknown draw mode:`,r)}}}}function Tm(e,t,n){let r=new WeakMap,i=new lr;return{update:function(a,o,s){let c=a.morphTargetInfluences,l=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=l===void 0?0:l.length,d=r.get(o);if(d===void 0||d.count!==u){d!==void 0&&d.texture.dispose();let e=o.morphAttributes.position!==void 0,n=o.morphAttributes.normal!==void 0,a=o.morphAttributes.color!==void 0,s=o.morphAttributes.position||[],c=o.morphAttributes.normal||[],l=o.morphAttributes.color||[],f=0;e===!0&&(f=1),n===!0&&(f=2),a===!0&&(f=3);let p=o.attributes.position.count*f,m=1;p>t.maxTextureSize&&(m=Math.ceil(p/t.maxTextureSize),p=t.maxTextureSize);let h=new Float32Array(p*m*4*u),g=new fr(h,p,m,u);g.type=T,g.needsUpdate=!0;let _=f*4;for(let t=0;t<u;t++){let r=s[t],o=c[t],u=l[t],d=p*m*4*t;for(let t=0;t<r.count;t++){let s=t*_;e===!0&&(i.fromBufferAttribute(r,t),h[d+s+0]=i.x,h[d+s+1]=i.y,h[d+s+2]=i.z,h[d+s+3]=0),n===!0&&(i.fromBufferAttribute(o,t),h[d+s+4]=i.x,h[d+s+5]=i.y,h[d+s+6]=i.z,h[d+s+7]=0),a===!0&&(i.fromBufferAttribute(u,t),h[d+s+8]=i.x,h[d+s+9]=i.y,h[d+s+10]=i.z,h[d+s+11]=u.itemSize===4?i.w:1)}}function v(){g.dispose(),r.delete(o),o.removeEventListener(`dispose`,v)}d={count:u,texture:g,size:new U(p,m)},r.set(o,d),o.addEventListener(`dispose`,v)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)s.getUniforms().setValue(e,`morphTexture`,a.morphTexture,n);else{let t=0;for(let e=0;e<c.length;e++)t+=c[e];let n=o.morphTargetsRelative?1:1-t;s.getUniforms().setValue(e,`morphTargetBaseInfluence`,n),s.getUniforms().setValue(e,`morphTargetInfluences`,c)}s.getUniforms().setValue(e,`morphTargetsTexture`,d.texture,n),s.getUniforms().setValue(e,`morphTargetsTextureSize`,d.size)}}}function Em(e,t,n,r,i){let a=new WeakMap;function o(e){let t=e.target;t.removeEventListener(`dispose`,o),r.releaseStatesOfObject(t),n.remove(t.instanceMatrix),t.instanceColor!==null&&n.remove(t.instanceColor)}return{update:function(r){let s=i.render.frame,c=r.geometry,l=t.get(r,c);if(a.get(l)!==s&&(t.update(l),a.set(l,s)),r.isInstancedMesh&&(r.hasEventListener(`dispose`,o)===!1&&r.addEventListener(`dispose`,o),a.get(r)!==s&&(n.update(r.instanceMatrix,e.ARRAY_BUFFER),r.instanceColor!==null&&n.update(r.instanceColor,e.ARRAY_BUFFER),a.set(r,s))),r.isSkinnedMesh){let e=r.skeleton;a.get(e)!==s&&(e.update(),a.set(e,s))}return l},dispose:function(){a=new WeakMap}}}var eh={1:`LINEAR_TONE_MAPPING`,2:`REINHARD_TONE_MAPPING`,3:`CINEON_TONE_MAPPING`,4:`ACES_FILMIC_TONE_MAPPING`,6:`AGX_TONE_MAPPING`,7:`NEUTRAL_TONE_MAPPING`,5:`CUSTOM_TONE_MAPPING`};function th(e,t,n,r,i,a){let o=new dr(t,n,{type:e,depthBuffer:i,stencilBuffer:a,samples:r?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),s=null,c=null,l=null,u=new So;u.setAttribute(`position`,new so([-1,3,0,-1,-1,0,3,-1,0],3)),u.setAttribute(`uv`,new so([0,2,0,0,2,0],2));let d=new _u({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),f=new nc(u,d),p=new xf(-1,1,1,-1,0,1),m=null,h=null,g=!1,_,v=null,y=[],b=!1,x=performance.now();this.setSize=function(e,t){o.setSize(e,t),s!==null&&s.setSize(e,t),c!==null&&c.setSize(e,t);for(let n=0;n<y.length;n++){let r=y[n];r.setSize&&r.setSize(e,t)}},this.setEffects=function(e){y=e,b=y.length>0&&y[0].isRenderPass===!0;let t=o.width,n=o.height;y.length>0&&s===null&&(s=new dr(t,n,{type:E,depthBuffer:!1,stencilBuffer:!1}),c=new dr(t,n,{type:E,depthBuffer:!1,stencilBuffer:!1}));let r=i===!0&&y.some(e=>e.needsDepthTexture===!0);r!==(o.depthTexture!==null)&&(r===!0&&l===null&&(l=new nu(t,n),a===!0&&(l.format=te,l.type=k)),o.dispose(),o.depthTexture=r?l:null,o.resolveDepthBuffer=r,o.storeMultisampledDepthBuffer=r);for(let e=0;e<y.length;e++){let i=y[e];i.setSize&&i.setSize(t,n),r&&i.needsDepthTexture===!0&&i.setDepthTexture&&i.setDepthTexture(l)}},this.begin=function(e,t){if(g||e.toneMapping===0&&y.length===0)return!1;if(v=t,t!==null){let e=t.width,n=t.height;(o.width!==e||o.height!==n)&&this.setSize(e,n)}return b===!1&&e.setRenderTarget(o),_=e.toneMapping,e.toneMapping=0,!0},this.hasRenderPass=function(){return b},this.end=function(e){e.toneMapping=_,g=!0;let t=performance.now(),n=(t-x)/1e3;x=t;let r=o,i=s;for(let t=0;t<y.length;t++){let a=y[t];a.enabled!==!1&&(a.render(e,i,r,n),a.needsSwap!==!1&&(r=i,i=i===s?c:s))}if(m!==e.outputColorSpace||h!==e.toneMapping){m=e.outputColorSpace,h=e.toneMapping,d.defines={},K.getTransfer(m)===`srgb`&&(d.defines.SRGB_TRANSFER=``);let t=eh[h];t&&(d.defines[t]=``),d.needsUpdate=!0}d.uniforms.tDiffuse.value=r.texture,e.setRenderTarget(v),e.render(f,p),v=null,g=!1},this.isCompositing=function(){return g},this.dispose=function(){o.dispose(),s!==null&&s.dispose(),c!==null&&c.dispose(),l!==null&&l.dispose(),u.dispose(),d.dispose()}}var nh=new cr,rh=new nu(1,1),ih=new ru(1),ah=new fr,oh=new e,sh=new tu,ch=[],lh=[],uh=new Float32Array(16),dh=new Float32Array(9),fh=new Float32Array(4);function ph(e,t,n){let r=e[0];if(r<=0||r>0)return e;let i=t*n,a=ch[i];if(a===void 0&&(a=new Float32Array(i),ch[i]=a),t!==0){r.toArray(a,0);for(let r=1,i=0;r!==t;++r)i+=n,e[r].toArray(a,i)}return a}function mh(e,t){if(e.length!==t.length)return!1;for(let n=0,r=e.length;n<r;n++)if(e[n]!==t[n])return!1;return!0}function hh(e,t){for(let n=0,r=t.length;n<r;n++)e[n]=t[n]}function gh(e,t){let n=lh[t];n===void 0&&(n=new Int32Array(t),lh[t]=n);for(let r=0;r!==t;++r)n[r]=e.allocateTextureUnit();return n}function _h(e,t){let n=this.cache;n[0]!==t&&(e.uniform1f(this.addr,t),n[0]=t)}function vh(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2f(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(mh(n,t))return;e.uniform2fv(this.addr,t),hh(n,t)}}function yh(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3f(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else if(t.r!==void 0)(n[0]!==t.r||n[1]!==t.g||n[2]!==t.b)&&(e.uniform3f(this.addr,t.r,t.g,t.b),n[0]=t.r,n[1]=t.g,n[2]=t.b);else{if(mh(n,t))return;e.uniform3fv(this.addr,t),hh(n,t)}}function bh(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4f(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(mh(n,t))return;e.uniform4fv(this.addr,t),hh(n,t)}}function xh(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(mh(n,t))return;e.uniformMatrix2fv(this.addr,!1,t),hh(n,t)}else{if(mh(n,r))return;fh.set(r),e.uniformMatrix2fv(this.addr,!1,fh),hh(n,r)}}function Sh(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(mh(n,t))return;e.uniformMatrix3fv(this.addr,!1,t),hh(n,t)}else{if(mh(n,r))return;dh.set(r),e.uniformMatrix3fv(this.addr,!1,dh),hh(n,r)}}function Ch(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(mh(n,t))return;e.uniformMatrix4fv(this.addr,!1,t),hh(n,t)}else{if(mh(n,r))return;uh.set(r),e.uniformMatrix4fv(this.addr,!1,uh),hh(n,r)}}function wh(e,t){let n=this.cache;t=Number(t),n[0]!==t&&(e.uniform1i(this.addr,t),n[0]=t)}function Th(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2i(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(mh(n,t))return;e.uniform2iv(this.addr,t),hh(n,t)}}function Eh(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3i(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(mh(n,t))return;e.uniform3iv(this.addr,t),hh(n,t)}}function eg(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4i(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(mh(n,t))return;e.uniform4iv(this.addr,t),hh(n,t)}}function tg(e,t){let n=this.cache;n[0]!==t&&(e.uniform1ui(this.addr,t),n[0]=t)}function ng(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2ui(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(mh(n,t))return;e.uniform2uiv(this.addr,t),hh(n,t)}}function rg(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3ui(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(mh(n,t))return;e.uniform3uiv(this.addr,t),hh(n,t)}}function ig(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4ui(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(mh(n,t))return;e.uniform4uiv(this.addr,t),hh(n,t)}}function ag(e){return e.version===0&&(e.compareFunction=519,e.needsUpdate=!0),e}function og(e,t,n){let r=this.cache,i=n.allocateTextureUnit(),a;r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),a=this.type===e.SAMPLER_2D_SHADOW?ag(rh):nh,n.setTexture2D(t||a,i)}function sg(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture3D(t||oh,i)}function cg(e,t,n){let r=this.cache,i=n.allocateTextureUnit(),a;r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),a=this.type===e.SAMPLER_CUBE_SHADOW?ag(ih):sh,n.setTextureCube(t||a,i)}function lg(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture2DArray(t||ah,i)}function ug(e,t){e.uniform1fv(this.addr,t)}function dg(e,t){let n=ph(t,this.size,2);e.uniform2fv(this.addr,n)}function fg(e,t){let n=ph(t,this.size,3);e.uniform3fv(this.addr,n)}function pg(e,t){let n=ph(t,this.size,4);e.uniform4fv(this.addr,n)}function mg(e,t){let n=ph(t,this.size,4);e.uniformMatrix2fv(this.addr,!1,n)}function hg(e,t){let n=ph(t,this.size,9);e.uniformMatrix3fv(this.addr,!1,n)}function gg(e,t){let n=ph(t,this.size,16);e.uniformMatrix4fv(this.addr,!1,n)}function _g(e,t){e.uniform1iv(this.addr,t)}function vg(e,t){e.uniform2iv(this.addr,t)}function yg(e,t){e.uniform3iv(this.addr,t)}function bg(e,t){e.uniform4iv(this.addr,t)}function xg(e,t){e.uniform1uiv(this.addr,t)}function Sg(e,t){e.uniform2uiv(this.addr,t)}function Cg(e,t){e.uniform3uiv(this.addr,t)}function wg(e,t){e.uniform4uiv(this.addr,t)}function Tg(e,t,n){let r=this.cache,i=t.length,a=gh(n,i),o;mh(r,a)||(e.uniform1iv(this.addr,a),hh(r,a)),o=this.type===e.SAMPLER_2D_SHADOW?ag(rh):nh;for(let e=0;e!==i;++e)n.setTexture2D(t[e]||o,a[e])}function Eg(e,t,n){let r=this.cache,i=t.length,a=gh(n,i);mh(r,a)||(e.uniform1iv(this.addr,a),hh(r,a));for(let e=0;e!==i;++e)n.setTexture3D(t[e]||oh,a[e])}function e_(e,t,n){let r=this.cache,i=t.length,a=gh(n,i),o;mh(r,a)||(e.uniform1iv(this.addr,a),hh(r,a)),o=this.type===e.SAMPLER_CUBE_SHADOW?ag(ih):sh;for(let e=0;e!==i;++e)n.setTextureCube(t[e]||o,a[e])}function t_(e,t,n){let r=this.cache,i=t.length,a=gh(n,i);mh(r,a)||(e.uniform1iv(this.addr,a),hh(r,a));for(let e=0;e!==i;++e)n.setTexture2DArray(t[e]||ah,a[e])}var n_=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=function(e){switch(e){case 5126:return _h;case 35664:return vh;case 35665:return yh;case 35666:return bh;case 35674:return xh;case 35675:return Sh;case 35676:return Ch;case 5124:case 35670:return wh;case 35667:case 35671:return Th;case 35668:case 35672:return Eh;case 35669:case 35673:return eg;case 5125:return tg;case 36294:return ng;case 36295:return rg;case 36296:return ig;case 35678:case 36198:case 36298:case 36306:case 35682:return og;case 35679:case 36299:case 36307:return sg;case 35680:case 36300:case 36308:case 36293:return cg;case 36289:case 36303:case 36311:case 36292:return lg}}(t.type)}},r_=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=function(e){switch(e){case 5126:return ug;case 35664:return dg;case 35665:return fg;case 35666:return pg;case 35674:return mg;case 35675:return hg;case 35676:return gg;case 5124:case 35670:return _g;case 35667:case 35671:return vg;case 35668:case 35672:return yg;case 35669:case 35673:return bg;case 5125:return xg;case 36294:return Sg;case 36295:return Cg;case 36296:return wg;case 35678:case 36198:case 36298:case 36306:case 35682:return Tg;case 35679:case 36299:case 36307:return Eg;case 35680:case 36300:case 36308:case 36293:return e_;case 36289:case 36303:case 36311:case 36292:return t_}}(t.type)}},i_=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let r=this.seq;for(let i=0,a=r.length;i!==a;++i){let a=r[i];a.setValue(e,t[a.id],n)}}},a_=/(\w+)(\])?(\[|\.)?/g;function o_(e,t){e.seq.push(t),e.map[t.id]=t}function s_(e,t,n){let r=e.name,i=r.length;for(a_.lastIndex=0;;){let a=a_.exec(r),o=a_.lastIndex,s=a[1],c=a[2]===`]`,l=a[3];if(c&&(s|=0),l===void 0||l===`[`&&o+2===i){o_(n,l===void 0?new n_(s,e,t):new r_(s,e,t));break}{let e=n.map[s];e===void 0&&(e=new i_(s),o_(n,e)),n=e}}}var c_=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let n=e.getActiveUniform(t,r);s_(n,e.getUniformLocation(t,n.name),this)}let r=[],i=[];for(let t of this.seq)t.type===e.SAMPLER_2D_SHADOW||t.type===e.SAMPLER_CUBE_SHADOW||t.type===e.SAMPLER_2D_ARRAY_SHADOW?r.push(t):i.push(t);r.length>0&&(this.seq=r.concat(i))}setValue(e,t,n,r){let i=this.map[t];i!==void 0&&i.setValue(e,n,r)}setOptional(e,t,n){let r=t[n];r!==void 0&&this.setValue(e,n,r)}static upload(e,t,n,r){for(let i=0,a=t.length;i!==a;++i){let a=t[i],o=n[a.id];o.needsUpdate!==!1&&a.setValue(e,o.value,r)}}static seqWithValue(e,t){let n=[];for(let r=0,i=e.length;r!==i;++r){let i=e[r];i.id in t&&n.push(i)}return n}};function l_(e,t,n){let r=e.createShader(t);return e.shaderSource(r,n),e.compileShader(r),r}var u_=37297,d_=0,f_=new G;function p_(e,t,n){let r=e.getShaderParameter(t,e.COMPILE_STATUS),i=(e.getShaderInfoLog(t)||``).trim();if(r&&i===``)return``;let a=/ERROR: 0:(\d+)/.exec(i);if(a){let r=parseInt(a[1]);return n.toUpperCase()+`

`+i+`

`+function(e,t){let n=e.split(`
`),r=[],i=Math.max(t-6,0),a=Math.min(t+6,n.length);for(let e=i;e<a;e++){let i=e+1;r.push(`${i===t?`>`:` `} ${i}: ${n[e]}`)}return r.join(`
`)}(e.getShaderSource(t),r)}return i}var m_={1:`Linear`,2:`Reinhard`,3:`Cineon`,4:`ACESFilmic`,6:`AgX`,7:`Neutral`,5:`Custom`},h_=new W;function g_(e){return e!==``}function __(e,t){let n=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return e.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function v_(e,t){return e.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var y_=/^[ \t]*#include +<([\w\d./]+)>/gm;function b_(e){return e.replace(y_,x_)}function x_(e,t){let n=Y[t];if(n===void 0)throw Error(`THREE.WebGLProgram: Can not resolve #include <`+t+`>`);return b_(n)}var S_=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function C_(e){return e.replace(S_,w_)}function w_(e,t,n,r){let i=``;for(let e=parseInt(t);e<parseInt(n);e++)i+=r.replace(/\[\s*i\s*\]/g,`[ `+e+` ]`).replace(/UNROLLED_LOOP_INDEX/g,e);return i}function T_(e){let t=`precision ${e.precision} float;
	precision ${e.precision} int;
	precision ${e.precision} sampler2D;
	precision ${e.precision} samplerCube;
	precision ${e.precision} sampler3D;
	precision ${e.precision} sampler2DArray;
	precision ${e.precision} sampler2DShadow;
	precision ${e.precision} samplerCubeShadow;
	precision ${e.precision} sampler2DArrayShadow;
	precision ${e.precision} isampler2D;
	precision ${e.precision} isampler3D;
	precision ${e.precision} isamplerCube;
	precision ${e.precision} isampler2DArray;
	precision ${e.precision} usampler2D;
	precision ${e.precision} usampler3D;
	precision ${e.precision} usamplerCube;
	precision ${e.precision} usampler2DArray;
	`;return e.precision===`highp`?t+=`
#define HIGH_PRECISION`:e.precision===`mediump`?t+=`
#define MEDIUM_PRECISION`:e.precision===`lowp`&&(t+=`
#define LOW_PRECISION`),t}var E_={1:`SHADOWMAP_TYPE_PCF`,3:`SHADOWMAP_TYPE_VSM`},e1={302:`ENVMAP_MODE_REFRACTION`},t1={0:`ENVMAP_BLENDING_MULTIPLY`,1:`ENVMAP_BLENDING_MIX`,2:`ENVMAP_BLENDING_ADD`};function n1(e,t,n,r){let i=e.getContext(),a=n.defines,o=n.vertexShader,s=n.fragmentShader,c=function(e){return E_[e.shadowMapType]||`SHADOWMAP_TYPE_BASIC`}(n),l=n.envMapPMREM===!0?`ENVMAP_TYPE_PMREM`:`ENVMAP_TYPE_CUBE`,u=n.envMap===!1?`ENVMAP_MODE_REFLECTION`:e1[n.envMapMode]||`ENVMAP_MODE_REFLECTION`,d=n.envMap===!1?`ENVMAP_BLENDING_NONE`:t1[n.combine]||`ENVMAP_BLENDING_NONE`,f=[n.extensionClipCullDistance?`#extension GL_ANGLE_clip_cull_distance : require`:``,n.extensionMultiDraw?`#extension GL_ANGLE_multi_draw : require`:``].filter(g_).join(`
`),p=function(e){let t=[];for(let n in e){let r=e[n];r!==!1&&t.push(`#define `+n+` `+r)}return t.join(`
`)}(a),m=i.createProgram(),h,g,_=n.glslVersion?`#version `+n.glslVersion+`
`:``;n.isRawShaderMaterial?((h=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(g_).join(`
`)).length>0&&(h+=`
`),(g=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(g_).join(`
`)).length>0&&(g+=`
`)):(h=[T_(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.extensionClipCullDistance?`#define USE_CLIP_DISTANCE`:``,n.batching?`#define USE_BATCHING`:``,n.batchingColor?`#define USE_BATCHING_COLOR`:``,n.instancing?`#define USE_INSTANCING`:``,n.instancingColor?`#define USE_INSTANCING_COLOR`:``,n.instancingMorph?`#define USE_INSTANCING_MORPH`:``,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.map?`#define USE_MAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+u:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.displacementMap?`#define USE_DISPLACEMENTMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.mapUv?`#define MAP_UV `+n.mapUv:``,n.alphaMapUv?`#define ALPHAMAP_UV `+n.alphaMapUv:``,n.lightMapUv?`#define LIGHTMAP_UV `+n.lightMapUv:``,n.aoMapUv?`#define AOMAP_UV `+n.aoMapUv:``,n.emissiveMapUv?`#define EMISSIVEMAP_UV `+n.emissiveMapUv:``,n.bumpMapUv?`#define BUMPMAP_UV `+n.bumpMapUv:``,n.normalMapUv?`#define NORMALMAP_UV `+n.normalMapUv:``,n.displacementMapUv?`#define DISPLACEMENTMAP_UV `+n.displacementMapUv:``,n.metalnessMapUv?`#define METALNESSMAP_UV `+n.metalnessMapUv:``,n.roughnessMapUv?`#define ROUGHNESSMAP_UV `+n.roughnessMapUv:``,n.anisotropyMapUv?`#define ANISOTROPYMAP_UV `+n.anisotropyMapUv:``,n.clearcoatMapUv?`#define CLEARCOATMAP_UV `+n.clearcoatMapUv:``,n.clearcoatNormalMapUv?`#define CLEARCOAT_NORMALMAP_UV `+n.clearcoatNormalMapUv:``,n.clearcoatRoughnessMapUv?`#define CLEARCOAT_ROUGHNESSMAP_UV `+n.clearcoatRoughnessMapUv:``,n.diffuseRoughnessMapUv?`#define DIFFUSE_ROUGHNESSMAP_UV `+n.diffuseRoughnessMapUv:``,n.iridescenceMapUv?`#define IRIDESCENCEMAP_UV `+n.iridescenceMapUv:``,n.iridescenceThicknessMapUv?`#define IRIDESCENCE_THICKNESSMAP_UV `+n.iridescenceThicknessMapUv:``,n.sheenColorMapUv?`#define SHEEN_COLORMAP_UV `+n.sheenColorMapUv:``,n.sheenRoughnessMapUv?`#define SHEEN_ROUGHNESSMAP_UV `+n.sheenRoughnessMapUv:``,n.specularMapUv?`#define SPECULARMAP_UV `+n.specularMapUv:``,n.specularColorMapUv?`#define SPECULAR_COLORMAP_UV `+n.specularColorMapUv:``,n.specularIntensityMapUv?`#define SPECULAR_INTENSITYMAP_UV `+n.specularIntensityMapUv:``,n.transmissionMapUv?`#define TRANSMISSIONMAP_UV `+n.transmissionMapUv:``,n.thicknessMapUv?`#define THICKNESSMAP_UV `+n.thicknessMapUv:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexNormals?`#define HAS_NORMAL`:``,n.vertexColors?`#define USE_COLOR`:``,n.vertexAlphas?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.flatShading?`#define FLAT_SHADED`:``,n.skinning?`#define USE_SKINNING`:``,n.morphTargets?`#define USE_MORPHTARGETS`:``,n.morphNormals&&n.flatShading===!1?`#define USE_MORPHNORMALS`:``,n.morphColors?`#define USE_MORPHCOLORS`:``,n.morphTargetsCount>0?`#define MORPHTARGETS_TEXTURE_STRIDE `+n.morphTextureStride:``,n.morphTargetsCount>0?`#define MORPHTARGETS_COUNT `+n.morphTargetsCount:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.sizeAttenuation?`#define USE_SIZEATTENUATION`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 modelMatrix;`,`uniform mat4 modelViewMatrix;`,`uniform mat4 projectionMatrix;`,`uniform mat4 viewMatrix;`,`uniform mat3 normalMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,`#ifdef USE_INSTANCING`,`	attribute mat4 instanceMatrix;`,`#endif`,`#ifdef USE_INSTANCING_COLOR`,`	attribute vec3 instanceColor;`,`#endif`,`#ifdef USE_INSTANCING_MORPH`,`	uniform sampler2D morphTexture;`,`#endif`,`attribute vec3 position;`,`attribute vec3 normal;`,`attribute vec2 uv;`,`#ifdef USE_UV1`,`	attribute vec2 uv1;`,`#endif`,`#ifdef USE_UV2`,`	attribute vec2 uv2;`,`#endif`,`#ifdef USE_UV3`,`	attribute vec2 uv3;`,`#endif`,`#ifdef USE_TANGENT`,`	attribute vec4 tangent;`,`#endif`,`#if defined( USE_COLOR_ALPHA )`,`	attribute vec4 color;`,`#elif defined( USE_COLOR )`,`	attribute vec3 color;`,`#endif`,`#ifdef USE_SKINNING`,`	attribute vec4 skinIndex;`,`	attribute vec4 skinWeight;`,`#endif`,`
`].filter(g_).join(`
`),g=[T_(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.alphaToCoverage?`#define ALPHA_TO_COVERAGE`:``,n.map?`#define USE_MAP`:``,n.matcap?`#define USE_MATCAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+l:``,n.envMap?`#define `+u:``,n.envMap?`#define `+d:``,n.envMapPMREM?`#define ENVMAP_MAX_LOD `+n.envMapMaxLod+`.0`:``,n.envMapPMREM?`#define ENVMAP_SIZE `+n.envMapSize+`.0`:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.packedNormalMap?`#define USE_PACKED_NORMALMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoat?`#define USE_CLEARCOAT`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughness?`#define USE_DIFFUSE_ROUGHNESS`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.dispersion?`#define USE_DISPERSION`:``,n.retroreflection?`#define USE_RETROREFLECTION`:``,n.iridescence?`#define USE_IRIDESCENCE`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaTest?`#define USE_ALPHATEST`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.sheen?`#define USE_SHEEN`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexColors||n.instancingColor?`#define USE_COLOR`:``,n.vertexAlphas||n.batchingColor?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.gradientMap?`#define USE_GRADIENTMAP`:``,n.flatShading?`#define FLAT_SHADED`:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.premultipliedAlpha?`#define PREMULTIPLIED_ALPHA`:``,n.decodeVideoTexture?`#define DECODE_VIDEO_TEXTURE`:``,n.decodeVideoTextureEmissive?`#define DECODE_VIDEO_TEXTURE_EMISSIVE`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 viewMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,n.toneMapping===0?``:`#define TONE_MAPPING`,n.toneMapping===0?``:Y.tonemapping_pars_fragment,n.toneMapping===0?``:function(e,t){let n=m_[t];return n===void 0?(B(`WebGLProgram: Unsupported toneMapping:`,t),`vec3 toneMapping( vec3 color ) { return LinearToneMapping( color ); }`):`vec3 toneMapping( vec3 color ) { return `+n+`ToneMapping( color ); }`}(`toneMapping`,n.toneMapping),n.dithering?`#define DITHERING`:``,n.opaque?`#define OPAQUE`:``,Y.colorspace_pars_fragment,function(e,t){let n=function(e){K._getMatrix(f_,K.workingColorSpace,e);let t=`mat3( ${f_.elements.map(e=>e.toFixed(4))} )`;switch(K.getTransfer(e)){case St:return[t,`LinearTransferOETF`];case Ct:return[t,`sRGBTransferOETF`];default:return B(`WebGLProgram: Unsupported color space: `,e),[t,`LinearTransferOETF`]}}(t);return[`vec4 ${e}( vec4 value ) {`,`	return ${n[1]}( vec4( ${n[0]} * value.rgb, value.a ) );`,`}`].join(`
`)}(`linearToOutputTexel`,n.outputColorSpace),(K.getLuminanceCoefficients(h_),[`float luminance( const in vec3 rgb ) {`,`	const vec3 weights = vec3( ${h_.x.toFixed(4)}, ${h_.y.toFixed(4)}, ${h_.z.toFixed(4)} );`,`	return dot( weights, rgb );`,`}`].join(`
`)),n.useDepthPacking?`#define DEPTH_PACKING `+n.depthPacking:``,`
`].filter(g_).join(`
`)),o=b_(o),o=__(o,n),o=v_(o,n),s=b_(s),s=__(s,n),s=v_(s,n),o=C_(o),s=C_(s),n.isRawShaderMaterial!==!0&&(_=`#version 300 es
`,h=[f,`#define attribute in`,`#define varying out`,`#define texture2D texture`].join(`
`)+`
`+h,g=[`#define varying in`,n.glslVersion===`300 es`?``:`layout(location = 0) out highp vec4 pc_fragColor;`,n.glslVersion===`300 es`?``:`#define gl_FragColor pc_fragColor`,`#define gl_FragDepthEXT gl_FragDepth`,`#define texture2D texture`,`#define textureCube texture`,`#define texture2DProj textureProj`,`#define texture2DLodEXT textureLod`,`#define texture2DProjLodEXT textureProjLod`,`#define textureCubeLodEXT textureLod`,`#define texture2DGradEXT textureGrad`,`#define texture2DProjGradEXT textureProjGrad`,`#define textureCubeGradEXT textureGrad`].join(`
`)+`
`+g);let v=_+h+o,y=_+g+s,b=l_(i,i.VERTEX_SHADER,v),x=l_(i,i.FRAGMENT_SHADER,y);i.attachShader(m,b),i.attachShader(m,x),n.index0AttributeName===void 0?n.hasPositionAttribute===!0&&i.bindAttribLocation(m,0,`position`):i.bindAttribLocation(m,0,n.index0AttributeName),i.linkProgram(m);function S(t){if(e.debug.checkShaderErrors){let n=i.getProgramInfoLog(m)||``,r=i.getShaderInfoLog(b)||``,a=i.getShaderInfoLog(x)||``,o=n.trim(),s=r.trim(),c=a.trim(),l=!0,u=!0;if(i.getProgramParameter(m,i.LINK_STATUS)===!1){if(l=!1,typeof e.debug.onShaderError==`function`)e.debug.onShaderError(i,m,b,x);else{let e=p_(i,b,`vertex`),n=p_(i,x,`fragment`);V(`WebGLProgram: Shader Error `+i.getError()+` - VALIDATE_STATUS `+i.getProgramParameter(m,i.VALIDATE_STATUS)+`

Material Name: `+t.name+`
Material Type: `+t.type+`

Program Info Log: `+o+`
`+e+`
`+n)}}else o===``?(s===``||c===``)&&(u=!1):B(`WebGLProgram: Program Info Log:`,o);u&&(t.diagnostics={runnable:l,programLog:o,vertexShader:{log:s,prefix:h},fragmentShader:{log:c,prefix:g}})}i.deleteShader(b),i.deleteShader(x),C=new c_(i,m),w=function(e,t){let n={},r=e.getProgramParameter(t,e.ACTIVE_ATTRIBUTES);for(let i=0;i<r;i++){let r=e.getActiveAttrib(t,i),a=r.name,o=1;r.type===e.FLOAT_MAT2&&(o=2),r.type===e.FLOAT_MAT3&&(o=3),r.type===e.FLOAT_MAT4&&(o=4),n[a]={type:r.type,location:e.getAttribLocation(t,a),locationSize:o}}return n}(i,m)}let C;this.getUniforms=function(){return C===void 0&&S(this),C};let w;this.getAttributes=function(){return w===void 0&&S(this),w};let T=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return T===!1&&(T=i.getProgramParameter(m,u_)),T},this.destroy=function(){r.releaseStatesOfProgram(this),i.deleteProgram(m),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=d_++,this.cacheKey=t,this.usedTimes=1,this.program=m,this.vertexShader=b,this.fragmentShader=x,this}var r1=0,i1=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let r=this._getShaderCacheForMaterial(e);return r.has(t)===!1&&(r.add(t),t.usedTimes++),r.has(n)===!1&&(r.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let e of t)e.usedTimes--,e.usedTimes===0&&this.shaderCache.delete(e.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new a1(e),t.set(e,n)),n}},a1=class{constructor(e){this.id=r1++,this.code=e,this.usedTimes=0}};function o1(e,t,n,r,i,a){let o=new wr,s=new i1,c=new Set,l=[],u=new Map,d=r.logarithmicDepthBuffer,f={MeshDepthMaterial:`depth`,MeshDistanceMaterial:`distance`,MeshNormalMaterial:`normal`,MeshBasicMaterial:`basic`,MeshLambertMaterial:`lambert`,MeshPhongMaterial:`phong`,MeshToonMaterial:`toon`,MeshStandardMaterial:`physical`,MeshPhysicalMaterial:`physical`,MeshMatcapMaterial:`matcap`,LineBasicMaterial:`basic`,LineDashedMaterial:`dashed`,PointsMaterial:`points`,ShadowMaterial:`shadow`,SpriteMaterial:`sprite`};function p(e){return c.add(e),e===0?`uv`:`uv${e}`}return{getParameters:function(i,o,l,u,m,h){var g;let _=u.fog,v=m.geometry,y=i.isMeshStandardMaterial||i.isMeshLambertMaterial||i.isMeshPhongMaterial?u.environment:null,b=i.isMeshStandardMaterial||i.isMeshLambertMaterial&&!i.envMap||i.isMeshPhongMaterial&&!i.envMap,x=t.get(i.envMap||y,b),S=f[i.type],C=r.precision;i.precision!==null&&(C=r.getMaxPrecision(i.precision))!==i.precision&&B(`WebGLProgram.getParameters:`,i.precision,`not supported, using`,C,`instead.`);let w=v.morphAttributes.position||v.morphAttributes.normal||v.morphAttributes.color,T=w===void 0?0:w.length,E=0,D,O,k,A;if(v.morphAttributes.position!==void 0&&(E=1),v.morphAttributes.normal!==void 0&&(E=2),v.morphAttributes.color!==void 0&&(E=3),S){let e=nm[S];D=e.vertexShader,O=e.fragmentShader}else{D=i.vertexShader,O=i.fragmentShader;let e=s.getVertexShaderStage(i),t=s.getFragmentShaderStage(i);s.update(i,e,t),k=e.id,A=t.id}let j=e.getRenderTarget(),M=e.state.buffers.depth.getReversed(),N=m.isInstancedMesh===!0,ee=m.isBatchedMesh===!0,P=!!i.map,te=!!i.matcap,F=!!x,ne=F&&x.isPMREMTexture===!0,re=!!i.aoMap,ie=!!i.lightMap,ae=!!i.bumpMap&&i.wireframe===!1,oe=!!i.normalMap,se=!!i.displacementMap,ce=!!i.emissiveMap,le=!!i.metalnessMap,ue=!!i.roughnessMap,de=i.anisotropy>0,fe=i.clearcoat>0,pe=i.diffuseRoughness>0,me=i.dispersion>0,he=i.retroreflectivity>0,ge=i.iridescence>0,_e=i.sheen>0,ve=i.transmission>0,ye=de&&!!i.anisotropyMap,be=fe&&!!i.clearcoatMap,xe=fe&&!!i.clearcoatNormalMap,Se=fe&&!!i.clearcoatRoughnessMap,Ce=pe&&!!i.diffuseRoughnessMap,we=ge&&!!i.iridescenceMap,Te=ge&&!!i.iridescenceThicknessMap,Ee=_e&&!!i.sheenColorMap,et=_e&&!!i.sheenRoughnessMap,tt=!!i.specularMap,nt=!!i.specularColorMap,rt=!!i.specularIntensityMap,it=ve&&!!i.transmissionMap,at=ve&&!!i.thicknessMap,ot=!!i.gradientMap,st=!!i.alphaMap,ct=i.alphaTest>0,lt=!!i.alphaHash,I=!!i.extensions,ut=0;i.toneMapped&&(j===null||j.isXRRenderTarget===!0)&&(ut=e.toneMapping);let dt=ne?x.isCompressedCubeTexture?x.image[0].mipmaps:x.mipmaps:null,ft={shaderID:S,shaderType:i.type,shaderName:i.name,vertexShader:D,fragmentShader:O,defines:i.defines,customVertexShaderID:k,customFragmentShaderID:A,isRawShaderMaterial:i.isRawShaderMaterial===!0,glslVersion:i.glslVersion,precision:C,batching:ee,batchingColor:ee&&m._colorsTexture!==null,instancing:N,instancingColor:N&&m.instanceColor!==null,instancingMorph:N&&m.morphTexture!==null,outputColorSpace:j===null?e.outputColorSpace:j.isXRRenderTarget===!0?j.texture.colorSpace:K.workingColorSpace,alphaToCoverage:!!i.alphaToCoverage,map:P,matcap:te,envMap:F,envMapMode:F&&x.mapping,envMapPMREM:ne,envMapMaxLod:ne?dt.length-1:null,envMapSize:ne?dt[0].width:null,aoMap:re,lightMap:ie,bumpMap:ae,normalMap:oe,displacementMap:se,emissiveMap:ce,normalMapObjectSpace:oe&&i.normalMapType===1,normalMapTangentSpace:oe&&i.normalMapType===0,packedNormalMap:oe&&i.normalMapType===0&&((g=i.normalMap.format)===1030||g===37490||g===36285),metalnessMap:le,roughnessMap:ue,anisotropy:de,anisotropyMap:ye,clearcoat:fe,clearcoatMap:be,clearcoatNormalMap:xe,clearcoatRoughnessMap:Se,diffuseRoughness:pe,diffuseRoughnessMap:Ce,dispersion:me,retroreflection:he,iridescence:ge,iridescenceMap:we,iridescenceThicknessMap:Te,sheen:_e,sheenColorMap:Ee,sheenRoughnessMap:et,specularMap:tt,specularColorMap:nt,specularIntensityMap:rt,transmission:ve,transmissionMap:it,thicknessMap:at,gradientMap:ot,opaque:i.transparent===!1&&i.blending===1&&i.alphaToCoverage===!1,alphaMap:st,alphaTest:ct,alphaHash:lt,combine:i.combine,mapUv:P&&p(i.map.channel),aoMapUv:re&&p(i.aoMap.channel),lightMapUv:ie&&p(i.lightMap.channel),bumpMapUv:ae&&p(i.bumpMap.channel),normalMapUv:oe&&p(i.normalMap.channel),displacementMapUv:se&&p(i.displacementMap.channel),emissiveMapUv:ce&&p(i.emissiveMap.channel),metalnessMapUv:le&&p(i.metalnessMap.channel),roughnessMapUv:ue&&p(i.roughnessMap.channel),anisotropyMapUv:ye&&p(i.anisotropyMap.channel),clearcoatMapUv:be&&p(i.clearcoatMap.channel),clearcoatNormalMapUv:xe&&p(i.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Se&&p(i.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:Ce&&p(i.diffuseRoughnessMap.channel),iridescenceMapUv:we&&p(i.iridescenceMap.channel),iridescenceThicknessMapUv:Te&&p(i.iridescenceThicknessMap.channel),sheenColorMapUv:Ee&&p(i.sheenColorMap.channel),sheenRoughnessMapUv:et&&p(i.sheenRoughnessMap.channel),specularMapUv:tt&&p(i.specularMap.channel),specularColorMapUv:nt&&p(i.specularColorMap.channel),specularIntensityMapUv:rt&&p(i.specularIntensityMap.channel),transmissionMapUv:it&&p(i.transmissionMap.channel),thicknessMapUv:at&&p(i.thicknessMap.channel),alphaMapUv:st&&p(i.alphaMap.channel),vertexTangents:!!v.attributes.tangent&&(oe||de),vertexNormals:!!v.attributes.normal,vertexColors:i.vertexColors,vertexAlphas:i.vertexColors===!0&&!!v.attributes.color&&v.attributes.color.itemSize===4,pointsUvs:m.isPoints===!0&&!!v.attributes.uv&&(P||st),fog:!!_,useFog:i.fog===!0,fogExp2:!!_&&_.isFogExp2,flatShading:i.wireframe===!1&&(i.flatShading===!0||v.attributes.normal===void 0&&oe===!1&&(i.isMeshLambertMaterial||i.isMeshPhongMaterial||i.isMeshStandardMaterial||i.isMeshPhysicalMaterial)),sizeAttenuation:i.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:M,skinning:m.isSkinnedMesh===!0,hasPositionAttribute:v.attributes.position!==void 0,morphTargets:v.morphAttributes.position!==void 0,morphNormals:v.morphAttributes.normal!==void 0,morphColors:v.morphAttributes.color!==void 0,morphTargetsCount:T,morphTextureStride:E,numSunLights:o.sun.length,numDirLights:o.directional.length,numPointLights:o.point.length,numSpotLights:o.spot.length,numSpotLightMaps:o.spotLightMap.length,numRectAreaLights:o.rectArea.length,numHemiLights:o.hemi.length,numSunLightShadows:o.sunShadowMap.length,numDirLightShadows:o.directionalShadowMap.length,numPointLightShadows:o.pointShadowMap.length,numSpotLightShadows:o.spotShadowMap.length,numSpotLightShadowsWithMaps:o.numSpotLightShadowsWithMaps,numLightProbeGrids:h.filter(e=>e.texture!==null).length,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:i.dithering,shadowMapEnabled:e.shadowMap.enabled&&l.length>0,shadowMapType:e.shadowMap.type,toneMapping:ut,decodeVideoTexture:P&&i.map.isVideoTexture===!0&&K.getTransfer(i.map.colorSpace)===`srgb`,decodeVideoTextureEmissive:ce&&i.emissiveMap.isVideoTexture===!0&&K.getTransfer(i.emissiveMap.colorSpace)===`srgb`,premultipliedAlpha:i.premultipliedAlpha,doubleSided:i.side===2,flipSided:i.side===1,useDepthPacking:i.depthPacking>=0,depthPacking:i.depthPacking||0,index0AttributeName:i.index0AttributeName,extensionClipCullDistance:I&&i.extensions.clipCullDistance===!0&&n.has(`WEBGL_clip_cull_distance`),extensionMultiDraw:(I&&i.extensions.multiDraw===!0||ee)&&n.has(`WEBGL_multi_draw`),rendererExtensionParallelShaderCompile:n.has(`KHR_parallel_shader_compile`),customProgramCacheKey:i.customProgramCacheKey()};return ft.vertexUv1s=c.has(1),ft.vertexUv2s=c.has(2),ft.vertexUv3s=c.has(3),c.clear(),ft},getProgramCacheKey:function(e){let t=[];if(e.shaderID?t.push(e.shaderID):(t.push(e.customVertexShaderID),t.push(e.customFragmentShaderID)),e.defines!==void 0)for(let n in e.defines)t.push(n),t.push(e.defines[n]);return e.isRawShaderMaterial===!1&&(t.push(e.precision),t.push(e.outputColorSpace),t.push(e.envMapMode),t.push(e.envMapPMREM),t.push(e.envMapMaxLod),t.push(e.envMapSize),t.push(e.mapUv),t.push(e.alphaMapUv),t.push(e.lightMapUv),t.push(e.aoMapUv),t.push(e.bumpMapUv),t.push(e.normalMapUv),t.push(e.displacementMapUv),t.push(e.emissiveMapUv),t.push(e.metalnessMapUv),t.push(e.roughnessMapUv),t.push(e.anisotropyMapUv),t.push(e.clearcoatMapUv),t.push(e.clearcoatNormalMapUv),t.push(e.clearcoatRoughnessMapUv),t.push(e.diffuseRoughnessMapUv),t.push(e.iridescenceMapUv),t.push(e.iridescenceThicknessMapUv),t.push(e.sheenColorMapUv),t.push(e.sheenRoughnessMapUv),t.push(e.specularMapUv),t.push(e.specularColorMapUv),t.push(e.specularIntensityMapUv),t.push(e.transmissionMapUv),t.push(e.thicknessMapUv),t.push(e.combine),t.push(e.fogExp2),t.push(e.sizeAttenuation),t.push(e.morphTargetsCount),t.push(e.numSunLights),t.push(e.numDirLights),t.push(e.numPointLights),t.push(e.numSpotLights),t.push(e.numSpotLightMaps),t.push(e.numHemiLights),t.push(e.numRectAreaLights),t.push(e.numSunLightShadows),t.push(e.numDirLightShadows),t.push(e.numPointLightShadows),t.push(e.numSpotLightShadows),t.push(e.numSpotLightShadowsWithMaps),t.push(e.numLightProbeGrids),t.push(e.shadowMapType),t.push(e.toneMapping),t.push(e.numClippingPlanes),t.push(e.numClipIntersection),t.push(e.depthPacking),o.disableAll(),e.instancing&&o.enable(0),e.instancingColor&&o.enable(1),e.instancingMorph&&o.enable(2),e.matcap&&o.enable(3),e.envMap&&o.enable(4),e.normalMapObjectSpace&&o.enable(5),e.normalMapTangentSpace&&o.enable(6),e.clearcoat&&o.enable(7),e.iridescence&&o.enable(8),e.alphaTest&&o.enable(9),e.vertexColors&&o.enable(10),e.vertexAlphas&&o.enable(11),e.vertexUv1s&&o.enable(12),e.vertexUv2s&&o.enable(13),e.vertexUv3s&&o.enable(14),e.vertexTangents&&o.enable(15),e.anisotropy&&o.enable(16),e.alphaHash&&o.enable(17),e.batching&&o.enable(18),e.dispersion&&o.enable(19),e.retroreflection&&o.enable(24),e.diffuseRoughness&&o.enable(25),e.batchingColor&&o.enable(20),e.gradientMap&&o.enable(21),e.packedNormalMap&&o.enable(22),e.vertexNormals&&o.enable(23),t.push(o.mask),o.disableAll(),e.fog&&o.enable(0),e.useFog&&o.enable(1),e.flatShading&&o.enable(2),e.logarithmicDepthBuffer&&o.enable(3),e.reversedDepthBuffer&&o.enable(4),e.skinning&&o.enable(5),e.morphTargets&&o.enable(6),e.morphNormals&&o.enable(7),e.morphColors&&o.enable(8),e.premultipliedAlpha&&o.enable(9),e.shadowMapEnabled&&o.enable(10),e.doubleSided&&o.enable(11),e.flipSided&&o.enable(12),e.useDepthPacking&&o.enable(13),e.dithering&&o.enable(14),e.transmission&&o.enable(15),e.sheen&&o.enable(16),e.opaque&&o.enable(17),e.pointsUvs&&o.enable(18),e.decodeVideoTexture&&o.enable(19),e.decodeVideoTextureEmissive&&o.enable(20),e.alphaToCoverage&&o.enable(21),e.numLightProbeGrids>0&&o.enable(22),e.hasPositionAttribute&&o.enable(23),t.push(o.mask)),t.push(e.customProgramCacheKey),t.join()},getUniforms:function(e){let t=f[e.type],n;if(t){let e=nm[t];n=pu.clone(e.uniforms)}else n=e.uniforms;return n},acquireProgram:function(t,n){let r=u.get(n);return r===void 0?(r=new n1(e,n,t,i),l.push(r),u.set(n,r)):++r.usedTimes,r},releaseProgram:function(e){if(--e.usedTimes===0){let t=l.indexOf(e);l[t]=l[l.length-1],l.pop(),u.delete(e.cacheKey),e.destroy()}},releaseShaderCache:function(e){s.remove(e)},programs:l,dispose:function(){s.dispose()}}}function s1(){let e=new WeakMap;return{has:function(t){return e.has(t)},get:function(t){let n=e.get(t);return n===void 0&&(n={},e.set(t,n)),n},remove:function(t){e.delete(t)},update:function(t,n,r){e.get(t)[n]=r},dispose:function(){e=new WeakMap}}}function c1(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.material.id===t.material.id?e.materialVariant===t.materialVariant?e.z===t.z?e.id-t.id:e.z-t.z:e.materialVariant-t.materialVariant:e.material.id-t.material.id:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function l1(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.z===t.z?e.id-t.id:t.z-e.z:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function u1(){let e=[],t=0,n=[],r=[],i=[];function a(e){let t=0;return e.isInstancedMesh&&(t+=2),e.isSkinnedMesh&&(t+=1),t}function o(n,r,i,o,s,c){let l=e[t];return l===void 0?(l={id:n.id,object:n,geometry:r,material:i,materialVariant:a(n),groupOrder:o,renderOrder:n.renderOrder,z:s,group:c},e[t]=l):(l.id=n.id,l.object=n,l.geometry=r,l.material=i,l.materialVariant=a(n),l.groupOrder=o,l.renderOrder=n.renderOrder,l.z=s,l.group=c),t++,l}return{opaque:n,transmissive:r,transparent:i,init:function(){t=0,n.length=0,r.length=0,i.length=0},push:function(e,t,a,s,c,l,u){u.reversedDepth===!0&&(c=-c);let d=o(e,t,a,s,c,l);a.transmission>0?r.push(d):a.transparent===!0?i.push(d):n.push(d)},unshift:function(e,t,a,s,c,l){let u=o(e,t,a,s,c,l);a.transmission>0?r.unshift(u):a.transparent===!0?i.unshift(u):n.unshift(u)},finish:function(){for(let n=t,r=e.length;n<r;n++){let t=e[n];if(t.id===null)break;t.id=null,t.object=null,t.geometry=null,t.material=null,t.group=null}},sort:function(e,t){n.length>1&&n.sort(e||c1),r.length>1&&r.sort(t||l1),i.length>1&&i.sort(t||l1)}}}function d1(){let e=new WeakMap;return{get:function(t,n){let r=e.get(t),i;return r===void 0?(i=new u1,e.set(t,[i])):n>=r.length?(i=new u1,r.push(i)):i=r[n],i},dispose:function(){e=new WeakMap}}}function f1(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:n={direction:new W,color:new J};break;case`SpotLight`:n={position:new W,direction:new W,color:new J,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case`PointLight`:n={position:new W,color:new J,distance:0,decay:0};break;case`HemisphereLight`:n={direction:new W,skyColor:new J,groundColor:new J};break;case`RectAreaLight`:n={color:new J,position:new W,halfWidth:new W,halfHeight:new W}}return e[t.id]=n,n}}}var p1=0;function m1(e,t){return(t.castShadow?2:0)-(e.castShadow?2:0)+ +!!t.map-!!e.map}function h1(e){let t=new f1,n=function(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:case`SpotLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new U};break;case`PointLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new U,shadowCameraNear:1,shadowCameraFar:1e3}}return e[t.id]=n,n}}}(),r={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},i=new W,a=new q,o=new q;return{setup:function(i){let a=0,o=0,s=0,c=0,l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=0;i.sort(m1);for(let e=0,x=i.length;e<x;e++){let x=i[e],S=x.color,C=x.intensity,w=x.distance,T=null;if(x.shadow&&x.shadow.map&&(T=x.shadow.map.texture.format===1030?x.shadow.map.texture:x.shadow.map.depthTexture||x.shadow.map.texture),x.isAmbientLight)a+=S.r*C,o+=S.g*C,s+=S.b*C;else if(x.isSunLight){let e=t.get(x);if(e.color.copy(x.color).multiplyScalar(x.intensity),x.castShadow){let e=x.shadow,t=n.get(x);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize.copy(e.mapSize).multiply(e.getFrameExtents()),r.sunShadow[l]=t,r.sunShadowMap[l]=T;let i=e.getViewportCount();for(let t=0;t<i;t++)r.sunShadowMatrix[u+t]=e.getMatrix(t),r.sunShadowCascade[u+t]=e._cascadeData[t];u+=i,l++}r.sun[c]=e,c++}else if(x.isDirectionalLight){let e=t.get(x);if(e.color.copy(x.color).multiplyScalar(x.intensity),x.castShadow){let e=x.shadow,t=n.get(x);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,r.directionalShadow[d]=t,r.directionalShadowMap[d]=T,r.directionalShadowMatrix[d]=x.shadow.matrix,g++}r.directional[d]=e,d++}else if(x.isSpotLight){let e=t.get(x);e.position.setFromMatrixPosition(x.matrixWorld),e.color.copy(S).multiplyScalar(C),e.distance=w,e.coneCos=Math.cos(x.angle),e.penumbraCos=Math.cos(x.angle*(1-x.penumbra)),e.decay=x.decay,r.spot[p]=e;let i=x.shadow;if(x.map&&(r.spotLightMap[y]=x.map,y++,i.updateMatrices(x),x.castShadow&&b++),r.spotLightMatrix[p]=i.matrix,x.castShadow){let e=n.get(x);e.shadowIntensity=i.intensity,e.shadowBias=i.bias,e.shadowNormalBias=i.normalBias,e.shadowRadius=i.radius,e.shadowMapSize=i.mapSize,r.spotShadow[p]=e,r.spotShadowMap[p]=T,v++}p++}else if(x.isRectAreaLight){let e=t.get(x);e.color.copy(S).multiplyScalar(C),e.halfWidth.set(x.width*.5,0,0),e.halfHeight.set(0,x.height*.5,0),r.rectArea[m]=e,m++}else if(x.isPointLight){let e=t.get(x);if(e.color.copy(x.color).multiplyScalar(x.intensity),e.distance=x.distance,e.decay=x.decay,x.castShadow){let e=x.shadow,t=n.get(x);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,t.shadowCameraNear=e.camera.near,t.shadowCameraFar=e.camera.far,r.pointShadow[f]=t,r.pointShadowMap[f]=T,r.pointShadowMatrix[f]=x.shadow.matrix,_++}r.point[f]=e,f++}else if(x.isHemisphereLight){let e=t.get(x);e.skyColor.copy(x.color).multiplyScalar(C),e.groundColor.copy(x.groundColor).multiplyScalar(C),r.hemi[h]=e,h++}}m>0&&(e.has(`OES_texture_float_linear`)===!0?(r.rectAreaLTC1=X.LTC_FLOAT_1,r.rectAreaLTC2=X.LTC_FLOAT_2):(r.rectAreaLTC1=X.LTC_HALF_1,r.rectAreaLTC2=X.LTC_HALF_2)),r.ambient[0]=a,r.ambient[1]=o,r.ambient[2]=s;let x=r.hash;(x.sunLength!==c||x.directionalLength!==d||x.pointLength!==f||x.spotLength!==p||x.rectAreaLength!==m||x.hemiLength!==h||x.numSunShadows!==l||x.numDirectionalShadows!==g||x.numPointShadows!==_||x.numSpotShadows!==v||x.numSpotMaps!==y)&&(r.sun.length=c,r.directional.length=d,r.spot.length=p,r.rectArea.length=m,r.point.length=f,r.hemi.length=h,r.sunShadow.length=l,r.sunShadowMap.length=l,r.sunShadowMatrix.length=u,r.sunShadowCascade.length=u,r.directionalShadow.length=g,r.directionalShadowMap.length=g,r.directionalShadowMatrix.length=g,r.pointShadow.length=_,r.pointShadowMap.length=_,r.pointShadowMatrix.length=_,r.spotShadow.length=v,r.spotShadowMap.length=v,r.spotLightMatrix.length=v+y-b,r.spotLightMap.length=y,r.numSpotLightShadowsWithMaps=b,x.sunLength=c,x.directionalLength=d,x.pointLength=f,x.spotLength=p,x.rectAreaLength=m,x.hemiLength=h,x.numSunShadows=l,x.numDirectionalShadows=g,x.numPointShadows=_,x.numSpotShadows=v,x.numSpotMaps=y,r.version=p1++)},setupView:function(e,t){let n=0,s=0,c=0,l=0,u=0,d=0,f=t.matrixWorldInverse;for(let t=0,p=e.length;t<p;t++){let p=e[t];if(p.isSunLight){let e=r.sun[n];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),n++}else if(p.isDirectionalLight){let e=r.directional[s];e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),s++}else if(p.isSpotLight){let e=r.spot[l];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),l++}else if(p.isRectAreaLight){let e=r.rectArea[u];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),o.identity(),a.copy(p.matrixWorld),a.premultiply(f),o.extractRotation(a),e.halfWidth.set(p.width*.5,0,0),e.halfHeight.set(0,p.height*.5,0),e.halfWidth.applyMatrix4(o),e.halfHeight.applyMatrix4(o),u++}else if(p.isPointLight){let e=r.point[c];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),c++}else if(p.isHemisphereLight){let e=r.hemi[d];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),d++}}},state:r}}function g1(e){let t=new h1(e),n=[],r=[],i=[],a={lightsArray:n,shadowsArray:r,lightProbeGridArray:i,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:function(e){a.camera=e,n.length=0,r.length=0,i.length=0},state:a,setupLights:function(){t.setup(n),i.sort((e,t)=>e.priority-t.priority||e.id-t.id)},setupLightsView:function(e){t.setupView(n,e)},pushLight:function(e){e.isLightProbeGrid?i.push(e):n.push(e)},pushShadow:function(e){r.push(e)}}}function _1(e){let t=new WeakMap;return{get:function(n,r=0){let i=t.get(n),a;return i===void 0?(a=new g1(e),t.set(n,[a])):r>=i.length?(a=new g1(e),i.push(a)):a=i[r],a},dispose:function(){t=new WeakMap}}}var v1=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,y1=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,b1=[new W(1,0,0),new W(-1,0,0),new W(0,1,0),new W(0,-1,0),new W(0,0,1),new W(0,0,-1)],x1=[new W(0,-1,0),new W(0,-1,0),new W(0,0,1),new W(0,0,-1),new W(0,-1,0),new W(0,-1,0)],S1=new q,C1=new W,w1=new W;function T1(e,t,n){let r=new il,i=new U,a=new U,o=new lr,s=new bu,c=new xu,l={},u=n.maxTextureSize,d={0:1,1:0,2:2},f=new gu({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new U},radius:{value:4}},vertexShader:v1,fragmentShader:y1}),m=f.clone();m.defines.HORIZONTAL_PASS=1;let h=new So;h.setAttribute(`position`,new io(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let _=new nc(h,f),v=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=1;let y=this.type;this.render=function(t,n,s){if(v.enabled===!1||v.autoUpdate===!1&&v.needsUpdate===!1||t.length===0)return;this.type===2&&(B(`WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.`),this.type=1);let c=e.getRenderTarget(),l=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),f=e.state;f.setBlending(0),f.buffers.depth.getReversed()===!0?f.buffers.color.setClear(0,0,0,0):f.buffers.color.setClear(1,1,1,1),f.buffers.depth.setTest(!0),f.setScissorTest(!1);let m=y!==this.type;m&&n.traverse(function(e){e.material&&(Array.isArray(e.material)?e.material.forEach(e=>e.needsUpdate=!0):e.material.needsUpdate=!0)});for(let c=0,l=t.length;c<l;c++){let l=t[c],d=l.shadow;if(d===void 0){B(`WebGLShadowMap:`,l,`has no shadow.`);continue}if(d.autoUpdate===!1&&d.needsUpdate===!1)continue;i.copy(d.mapSize);let h=d.getFrameExtents();i.multiply(h),a.copy(d.mapSize),(i.x>u||i.y>u)&&(i.x>u&&(a.x=Math.floor(u/h.x),i.x=a.x*h.x,d.mapSize.x=a.x),i.y>u&&(a.y=Math.floor(u/h.y),i.y=a.y*h.y,d.mapSize.y=a.y));let _=e.state.buffers.depth.getReversed();if(d.camera._reversedDepth=_,d.map===null||m===!0){if(d.map!==null&&(d.map.depthTexture!==null&&(d.map.depthTexture.dispose(),d.map.depthTexture=null),d.map.dispose()),this.type===3){if(l.isPointLight){B(`WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.`);continue}d.map=new dr(i.x,i.y,{format:re,type:E,minFilter:g,magFilter:g,generateMipmaps:!1}),d.map.texture.name=l.name+`.shadowMap`,d.map.depthTexture=new nu(i.x,i.y,T),d.map.depthTexture.name=l.name+`.shadowMapDepth`,d.map.depthTexture.format=P,d.map.depthTexture.compareFunction=null,d.map.depthTexture.minFilter=p,d.map.depthTexture.magFilter=p}else l.isPointLight?(d.map=new yp(i.x),d.map.depthTexture=new ru(i.x,w)):(d.map=new dr(i.x,i.y),d.map.depthTexture=new nu(i.x,i.y,w)),d.map.depthTexture.name=l.name+`.shadowMap`,d.map.depthTexture.format=P,this.type===1?(d.map.depthTexture.compareFunction=_?518:515,d.map.depthTexture.minFilter=g,d.map.depthTexture.magFilter=g):(d.map.depthTexture.compareFunction=null,d.map.depthTexture.minFilter=p,d.map.depthTexture.magFilter=p);d.camera.updateProjectionMatrix()}d.map.isWebGLCubeRenderTarget!==!0&&(d.map.width!==i.x||d.map.height!==i.y)&&d.map.setSize(i.x,i.y);let v=d.map.isWebGLCubeRenderTarget?6:d.getViewportCount();l.isPointLight!==!0&&d.updateMatrices(l,s);let y=d.camera.layers.mask&0xfffffffe?d.camera.layers:s.layers;for(let t=0;t<v;t++){let i=d.getCamera(t);if(l.isPointLight){let e=d.camera,n=d.matrix,r=l.distance||e.far;r!==e.far&&(e.far=r,e.updateProjectionMatrix()),C1.setFromMatrixPosition(l.matrixWorld),e.position.copy(C1),w1.copy(e.position),w1.add(b1[t]),e.up.copy(x1[t]),e.lookAt(w1),e.updateMatrixWorld(),n.makeTranslation(-C1.x,-C1.y,-C1.z),S1.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),d._frustum.setFromProjectionMatrix(S1,e.coordinateSystem,e.reversedDepth)}if(d.map.isWebGLCubeRenderTarget)e.setRenderTarget(d.map,t),e.clear();else{t===0&&(e.setRenderTarget(d.map),e.clear());let n=d.getViewport(t);o.set(a.x*n.x,a.y*n.y,a.x*n.z,a.y*n.w),f.viewport(o)}r=d.getFrustum(t),S(n,s,i,l,y,this.type)}d.isPointLightShadow!==!0&&this.type===3&&b(d,s),d.needsUpdate=!1}y=this.type,v.needsUpdate=!1,e.setRenderTarget(c,l,d)};function b(n,r){let a=t.update(_);f.defines.VSM_SAMPLES!==n.blurSamples&&(f.defines.VSM_SAMPLES=n.blurSamples,m.defines.VSM_SAMPLES=n.blurSamples,f.needsUpdate=!0,m.needsUpdate=!0),n.mapPass===null?n.mapPass=new dr(i.x,i.y,{format:re,type:E}):(n.mapPass.width!==n.map.width||n.mapPass.height!==n.map.height)&&n.mapPass.setSize(n.map.width,n.map.height),f.uniforms.shadow_pass.value=n.map.depthTexture,f.uniforms.resolution.value.set(n.map.width,n.map.height),f.uniforms.radius.value=n.radius,e.setRenderTarget(n.mapPass),e.clear(),e.renderBufferDirect(r,null,a,f,_,null),m.uniforms.shadow_pass.value=n.mapPass.texture,m.uniforms.resolution.value.set(n.map.width,n.map.height),m.uniforms.radius.value=n.radius,e.setRenderTarget(n.map),e.clear(),e.renderBufferDirect(r,null,a,m,_,null)}function x(t,n,r,i){let a=null,o=r.isPointLight===!0?t.customDistanceMaterial:t.customDepthMaterial;if(o!==void 0)a=o;else if(a=r.isPointLight===!0?c:s,e.localClippingEnabled&&n.clipShadows===!0&&Array.isArray(n.clippingPlanes)&&n.clippingPlanes.length!==0||n.displacementMap&&n.displacementScale!==0||n.alphaMap&&n.alphaTest>0||n.map&&n.alphaTest>0||n.alphaToCoverage===!0){let e=a.uuid,t=n.uuid,r=l[e];r===void 0&&(r={},l[e]=r);let i=r[t];i===void 0&&(i=a.clone(),r[t]=i,n.addEventListener(`dispose`,C)),a=i}if(a.visible=n.visible,a.wireframe=n.wireframe,i===3?a.side=n.shadowSide===null?n.side:n.shadowSide:a.side=n.shadowSide===null?d[n.side]:n.shadowSide,a.alphaMap=n.alphaMap,a.alphaTest=n.alphaToCoverage===!0?.5:n.alphaTest,a.map=n.map,a.clipShadows=n.clipShadows,a.clippingPlanes=n.clippingPlanes,a.clipIntersection=n.clipIntersection,a.displacementMap=n.displacementMap,a.displacementScale=n.displacementScale,a.displacementBias=n.displacementBias,a.wireframeLinewidth=n.wireframeLinewidth,a.linewidth=n.linewidth,r.isPointLight===!0&&a.isMeshDistanceMaterial===!0){let t=e.properties.get(a);t.light=r}return a}function S(n,i,a,o,s,c){if(n.visible===!1)return;if(n.layers.test(s)&&(n.isMesh||n.isLine||n.isPoints)&&(n.castShadow||n.receiveShadow&&c===3)&&(!n.frustumCulled||n.intersectsFrustum(r))){n.modelViewMatrix.multiplyMatrices(a.matrixWorldInverse,n.matrixWorld);let r=t.update(n),s=n.material;if(Array.isArray(s)){let t=r.groups;for(let l=0,u=t.length;l<u;l++){let u=t[l],d=s[u.materialIndex];if(d&&d.visible){let t=x(n,d,o,c);n.onBeforeShadow(e,n,i,a,r,t,u),e.renderBufferDirect(a,null,r,t,n,u),n.onAfterShadow(e,n,i,a,r,t,u)}}}else if(s.visible){let t=x(n,s,o,c);n.onBeforeShadow(e,n,i,a,r,t,null),e.renderBufferDirect(a,null,r,t,n,null),n.onAfterShadow(e,n,i,a,r,t,null)}}let l=n.children;for(let e=0,t=l.length;e<t;e++)S(l[e],i,a,o,s,c)}function C(e){e.target.removeEventListener(`dispose`,C);for(let t in l){let n=l[t],r=e.target.uuid;r in n&&(n[r].dispose(),delete n[r])}}}function E1(e,t){let n=new function(){let t=!1,n=new lr,r=null,i=new lr(0,0,0,0);return{setMask:function(n){r!==n&&!t&&(e.colorMask(n,n,n,n),r=n)},setLocked:function(e){t=e},setClear:function(t,r,a,o,s){s===!0&&(t*=o,r*=o,a*=o),n.set(t,r,a,o),i.equals(n)===!1&&(e.clearColor(t,r,a,o),i.copy(n))},reset:function(){t=!1,r=null,i.set(-1,0,0,0)}}},r=new function(){let n=!1,r=!1,i=null,a=null,o=null;return{setReversed:function(e){if(r!==e){let n=t.get(`EXT_clip_control`);e?n.clipControlEXT(n.LOWER_LEFT_EXT,n.ZERO_TO_ONE_EXT):n.clipControlEXT(n.LOWER_LEFT_EXT,n.NEGATIVE_ONE_TO_ONE_EXT),r=e;let i=o;o=null,this.setClear(i)}},getReversed:function(){return r},setTest:function(t){t?ae(e.DEPTH_TEST):oe(e.DEPTH_TEST)},setMask:function(t){i!==t&&!n&&(e.depthMask(t),i=t)},setFunc:function(t){if(r&&(t=on[t]),a!==t){switch(t){case 0:e.depthFunc(e.NEVER);break;case 1:e.depthFunc(e.ALWAYS);break;case 2:e.depthFunc(e.LESS);break;case 3:e.depthFunc(e.LEQUAL);break;case 4:e.depthFunc(e.EQUAL);break;case 5:e.depthFunc(e.GEQUAL);break;case 6:e.depthFunc(e.GREATER);break;case 7:e.depthFunc(e.NOTEQUAL);break;default:e.depthFunc(e.LEQUAL)}a=t}},setLocked:function(e){n=e},setClear:function(t){o!==t&&(o=t,r&&(t=1-t),e.clearDepth(t))},reset:function(){n=!1,i=null,a=null,o=null,r=!1}}},i=new function(){let t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null;return{setTest:function(n){t||(n?ae(e.STENCIL_TEST):oe(e.STENCIL_TEST))},setMask:function(r){n!==r&&!t&&(e.stencilMask(r),n=r)},setFunc:function(t,n,o){(r!==t||i!==n||a!==o)&&(e.stencilFunc(t,n,o),r=t,i=n,a=o)},setOp:function(t,n,r){(o!==t||s!==n||c!==r)&&(e.stencilOp(t,n,r),o=t,s=n,c=r)},setLocked:function(e){t=e},setClear:function(t){l!==t&&(e.clearStencil(t),l=t)},reset:function(){t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null}}},a={},o=new WeakMap,s={},c={},l={},u=new WeakMap,d=[],f=null,p=!1,m=null,h=null,g=null,_=null,v=null,y=null,b=null,x=new J(0,0,0),S=0,C=!1,w=null,T=null,E=null,D=null,O=null,k=e.getParameter(e.MAX_COMBINED_TEXTURE_IMAGE_UNITS),A=!1,j=0,M=e.getParameter(e.VERSION);M.indexOf(`WebGL`)===-1?M.indexOf(`OpenGL ES`)!==-1&&(j=parseFloat(/^OpenGL ES (\d)/.exec(M)[1]),A=j>=2):(j=parseFloat(/^WebGL (\d)/.exec(M)[1]),A=j>=1);let N=null,ee={},P=e.getParameter(e.SCISSOR_BOX),te=e.getParameter(e.VIEWPORT),F=new lr().fromArray(P),ne=new lr().fromArray(te);function re(t,n,r,i){let a=new Uint8Array(4),o=e.createTexture();e.bindTexture(t,o),e.texParameteri(t,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(t,e.TEXTURE_MAG_FILTER,e.NEAREST);for(let o=0;o<r;o++)t===e.TEXTURE_3D||t===e.TEXTURE_2D_ARRAY?e.texImage3D(n,0,e.RGBA,1,1,i,0,e.RGBA,e.UNSIGNED_BYTE,a):e.texImage2D(n+o,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,a);return o}let ie={};ie[e.TEXTURE_2D]=re(e.TEXTURE_2D,e.TEXTURE_2D,1),ie[e.TEXTURE_CUBE_MAP]=re(e.TEXTURE_CUBE_MAP,e.TEXTURE_CUBE_MAP_POSITIVE_X,6),ie[e.TEXTURE_2D_ARRAY]=re(e.TEXTURE_2D_ARRAY,e.TEXTURE_2D_ARRAY,1,1),ie[e.TEXTURE_3D]=re(e.TEXTURE_3D,e.TEXTURE_3D,1,1),n.setClear(0,0,0,1),r.setClear(1),i.setClear(0),ae(e.DEPTH_TEST),r.setFunc(3),ue(!1),de(1),ae(e.CULL_FACE),le(0);function ae(t){s[t]!==!0&&(e.enable(t),s[t]=!0)}function oe(t){s[t]!==!1&&(e.disable(t),s[t]=!1)}let se={100:e.FUNC_ADD,101:e.FUNC_SUBTRACT,102:e.FUNC_REVERSE_SUBTRACT};se[103]=e.MIN,se[104]=e.MAX;let ce={200:e.ZERO,201:e.ONE,202:e.SRC_COLOR,204:e.SRC_ALPHA,210:e.SRC_ALPHA_SATURATE,208:e.DST_COLOR,206:e.DST_ALPHA,203:e.ONE_MINUS_SRC_COLOR,205:e.ONE_MINUS_SRC_ALPHA,209:e.ONE_MINUS_DST_COLOR,207:e.ONE_MINUS_DST_ALPHA,211:e.CONSTANT_COLOR,212:e.ONE_MINUS_CONSTANT_COLOR,213:e.CONSTANT_ALPHA,214:e.ONE_MINUS_CONSTANT_ALPHA};function le(t,n,r,i,a,o,s,c,l,u){if(t===0)p===!0&&(oe(e.BLEND),p=!1);else if(p===!1&&(ae(e.BLEND),p=!0),t!==5){if(t!==m||u!==C){if((h!==100||v!==100)&&(e.blendEquation(e.FUNC_ADD),h=100,v=100),u)switch(t){case 1:e.blendFuncSeparate(e.ONE,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFunc(e.ONE,e.ONE);break;case 3:e.blendFuncSeparate(e.ZERO,e.ONE_MINUS_SRC_COLOR,e.ZERO,e.ONE);break;case 4:e.blendFuncSeparate(e.DST_COLOR,e.ONE_MINUS_SRC_ALPHA,e.ZERO,e.ONE);break;default:V(`WebGLState: Invalid blending: `,t)}else switch(t){case 1:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE);break;case 3:V(`WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true`);break;case 4:V(`WebGLState: MultiplyBlending requires material.premultipliedAlpha = true`);break;default:V(`WebGLState: Invalid blending: `,t)}g=null,_=null,y=null,b=null,x.set(0,0,0),S=0,m=t,C=u}}else a||=n,o||=r,s||=i,(n!==h||a!==v)&&(e.blendEquationSeparate(se[n],se[a]),h=n,v=a),(r!==g||i!==_||o!==y||s!==b)&&(e.blendFuncSeparate(ce[r],ce[i],ce[o],ce[s]),g=r,_=i,y=o,b=s),(c.equals(x)===!1||l!==S)&&(e.blendColor(c.r,c.g,c.b,l),x.copy(c),S=l),m=t,C=!1}function ue(t){w!==t&&(t?e.frontFace(e.CW):e.frontFace(e.CCW),w=t)}function de(t){t===0?oe(e.CULL_FACE):(ae(e.CULL_FACE),t!==T&&(t===1?e.cullFace(e.BACK):t===2?e.cullFace(e.FRONT):e.cullFace(e.FRONT_AND_BACK))),T=t}function fe(t,n,i){t?(ae(e.POLYGON_OFFSET_FILL),(D!==n||O!==i)&&(D=n,O=i,r.getReversed()&&(n=-n,i=-i),e.polygonOffset(n,i))):oe(e.POLYGON_OFFSET_FILL)}return{buffers:{color:n,depth:r,stencil:i},enable:ae,disable:oe,bindFramebuffer:function(t,n){return t===e.FRAMEBUFFER?l[e.DRAW_FRAMEBUFFER]===n&&l[e.READ_FRAMEBUFFER]===n?!1:(e.bindFramebuffer(e.FRAMEBUFFER,n),l[e.DRAW_FRAMEBUFFER]=n,l[e.READ_FRAMEBUFFER]=n,!0):l[t]!==n&&(e.bindFramebuffer(t,n),l[t]=n,!0)},getBoundFramebuffer:function(t){return t===e.FRAMEBUFFER&&(t=e.DRAW_FRAMEBUFFER),l[t]||null},drawBuffers:function(t,n){let r=d,i=!1;if(t){(r=u.get(n))===void 0&&(r=[],u.set(n,r));let a=t.textures;if(r.length!==a.length||r[0]!==e.COLOR_ATTACHMENT0){for(let t=0,n=a.length;t<n;t++)r[t]=e.COLOR_ATTACHMENT0+t;r.length=a.length,i=!0}}else r[0]!==e.BACK&&(r[0]=e.BACK,i=!0);i&&e.drawBuffers(r)},useProgram:function(t){return f!==t&&(e.useProgram(t),f=t,!0)},setBlending:le,setMaterial:function(t,a){t.side===2?oe(e.CULL_FACE):ae(e.CULL_FACE);let o=t.side===1;a&&(o=!o),ue(o),t.blending===1&&t.transparent===!1?le(0):le(t.blending,t.blendEquation,t.blendSrc,t.blendDst,t.blendEquationAlpha,t.blendSrcAlpha,t.blendDstAlpha,t.blendColor,t.blendAlpha,t.premultipliedAlpha),r.setFunc(t.depthFunc),r.setTest(t.depthTest),r.setMask(t.depthWrite),n.setMask(t.colorWrite);let s=t.stencilWrite;i.setTest(s),s&&(i.setMask(t.stencilWriteMask),i.setFunc(t.stencilFunc,t.stencilRef,t.stencilFuncMask),i.setOp(t.stencilFail,t.stencilZFail,t.stencilZPass)),fe(t.polygonOffset,t.polygonOffsetFactor,t.polygonOffsetUnits),t.alphaToCoverage===!0?ae(e.SAMPLE_ALPHA_TO_COVERAGE):oe(e.SAMPLE_ALPHA_TO_COVERAGE)},setFlipSided:ue,setCullFace:de,setLineWidth:function(t){t!==E&&(A&&e.lineWidth(t),E=t)},setPolygonOffset:fe,setScissorTest:function(t){t?ae(e.SCISSOR_TEST):oe(e.SCISSOR_TEST)},activeTexture:function(t){t===void 0&&(t=e.TEXTURE0+k-1),N!==t&&(e.activeTexture(t),N=t)},bindTexture:function(t,n,r){r===void 0&&(r=N===null?e.TEXTURE0+k-1:N);let i=ee[r];i===void 0&&(i={type:void 0,texture:void 0},ee[r]=i),(i.type!==t||i.texture!==n)&&(N!==r&&(e.activeTexture(r),N=r),e.bindTexture(t,n||ie[t]),i.type=t,i.texture=n)},unbindTexture:function(){let t=ee[N];t!==void 0&&t.type!==void 0&&(e.bindTexture(t.type,null),t.type=void 0,t.texture=void 0)},compressedTexImage2D:function(){try{e.compressedTexImage2D(...arguments)}catch(e){V(`WebGLState:`,e)}},compressedTexImage3D:function(){try{e.compressedTexImage3D(...arguments)}catch(e){V(`WebGLState:`,e)}},texImage2D:function(){try{e.texImage2D(...arguments)}catch(e){V(`WebGLState:`,e)}},texImage3D:function(){try{e.texImage3D(...arguments)}catch(e){V(`WebGLState:`,e)}},pixelStorei:function(t,n){c[t]!==n&&(e.pixelStorei(t,n),c[t]=n)},getParameter:function(t){return c[t]===void 0?e.getParameter(t):c[t]},updateUBOMapping:function(t,n){let r=o.get(n);r===void 0&&(r=new WeakMap,o.set(n,r));let i=r.get(t);i===void 0&&(i=e.getUniformBlockIndex(n,t.name),e.uniformBlockBinding(n,i,i),r.set(t,i))},uniformBlockBinding:function(t,n,r){let i=o.get(n).get(t);a[i]!==r&&(e.bindBufferBase(e.UNIFORM_BUFFER,i,r),a[i]=r)},texStorage2D:function(){try{e.texStorage2D(...arguments)}catch(e){V(`WebGLState:`,e)}},texStorage3D:function(){try{e.texStorage3D(...arguments)}catch(e){V(`WebGLState:`,e)}},texSubImage2D:function(){try{e.texSubImage2D(...arguments)}catch(e){V(`WebGLState:`,e)}},texSubImage3D:function(){try{e.texSubImage3D(...arguments)}catch(e){V(`WebGLState:`,e)}},compressedTexSubImage2D:function(){try{e.compressedTexSubImage2D(...arguments)}catch(e){V(`WebGLState:`,e)}},compressedTexSubImage3D:function(){try{e.compressedTexSubImage3D(...arguments)}catch(e){V(`WebGLState:`,e)}},scissor:function(t){F.equals(t)===!1&&(e.scissor(t.x,t.y,t.z,t.w),F.copy(t))},viewport:function(t){ne.equals(t)===!1&&(e.viewport(t.x,t.y,t.z,t.w),ne.copy(t))},reset:function(){e.disable(e.BLEND),e.disable(e.CULL_FACE),e.disable(e.DEPTH_TEST),e.disable(e.POLYGON_OFFSET_FILL),e.disable(e.SCISSOR_TEST),e.disable(e.STENCIL_TEST),e.disable(e.SAMPLE_ALPHA_TO_COVERAGE),e.blendEquation(e.FUNC_ADD),e.blendFunc(e.ONE,e.ZERO),e.blendFuncSeparate(e.ONE,e.ZERO,e.ONE,e.ZERO),e.blendColor(0,0,0,0),e.colorMask(!0,!0,!0,!0),e.clearColor(0,0,0,0),e.depthMask(!0),e.depthFunc(e.LESS),r.setReversed(!1),e.clearDepth(1),e.stencilMask(0xffffffff),e.stencilFunc(e.ALWAYS,0,0xffffffff),e.stencilOp(e.KEEP,e.KEEP,e.KEEP),e.clearStencil(0),e.cullFace(e.BACK),e.frontFace(e.CCW),e.polygonOffset(0,0),e.activeTexture(e.TEXTURE0),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),e.bindFramebuffer(e.READ_FRAMEBUFFER,null),e.useProgram(null),e.lineWidth(1),e.scissor(0,0,e.canvas.width,e.canvas.height),e.viewport(0,0,e.canvas.width,e.canvas.height),e.pixelStorei(e.PACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,e.BROWSER_DEFAULT_WEBGL),e.pixelStorei(e.PACK_ROW_LENGTH,0),e.pixelStorei(e.PACK_SKIP_PIXELS,0),e.pixelStorei(e.PACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_ROW_LENGTH,0),e.pixelStorei(e.UNPACK_IMAGE_HEIGHT,0),e.pixelStorei(e.UNPACK_SKIP_PIXELS,0),e.pixelStorei(e.UNPACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_SKIP_IMAGES,0),s={},c={},N=null,ee={},l={},a={},u=new WeakMap,d=[],f=null,p=!1,m=null,h=null,g=null,_=null,v=null,y=null,b=null,x=new J(0,0,0),S=0,C=!1,w=null,T=null,E=null,D=null,O=null,F.set(0,0,e.canvas.width,e.canvas.height),ne.set(0,0,e.canvas.width,e.canvas.height),n.reset(),r.reset(),i.reset()}}}function e0(e,t,n,r,i,a,o){let s=t.has(`WEBGL_multisampled_render_to_texture`)?t.get(`WEBGL_multisampled_render_to_texture`):null,c=typeof navigator>`u`?!1:/OculusBrowser/g.test(navigator.userAgent),l=new U,y=new WeakMap,b=new Set,x,S=new WeakMap,C=new Set,w=new FinalizationRegistry(e=>C.delete(e)),T=!1;try{T=typeof OffscreenCanvas<`u`&&new OffscreenCanvas(1,1).getContext(`2d`)!==null}catch{}function E(e,t){return T?new OffscreenCanvas(e,t):en(`canvas`)}function D(e,t,n){let r=1,i=we(e);if((i.width>n||i.height>n)&&(r=n/Math.max(i.width,i.height)),r<1){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap||typeof VideoFrame<`u`&&e instanceof VideoFrame){let n=Math.floor(r*i.width),a=Math.floor(r*i.height);x===void 0&&(x=E(n,a));let o=t?E(n,a):x;return o.width=n,o.height=a,o.getContext(`2d`).drawImage(e,0,0,n,a),B(`WebGLRenderer: Texture has been resized from (`+i.width+`x`+i.height+`) to (`+n+`x`+a+`).`),o}return`data`in e&&B(`WebGLRenderer: Image in DataTexture is too big (`+i.width+`x`+i.height+`).`),e}return e}function O(e){return e.type===1015&&(t.has(`OES_texture_float_linear`)===!1||t.has(`EXT_color_buffer_float`)===!1)?!1:e.generateMipmaps}function k(t){e.generateMipmap(t)}function A(t){return t.isWebGLCubeRenderTarget?e.TEXTURE_CUBE_MAP:t.isWebGL3DRenderTarget?e.TEXTURE_3D:t.isWebGLArrayRenderTarget||t.isCompressedArrayTexture?e.TEXTURE_2D_ARRAY:e.TEXTURE_2D}function j(n,r,i,a,o,s=!1){if(n!==null){if(e[n]!==void 0)return e[n];B(`WebGLRenderer: Attempt to use non-existing WebGL internal format '`+n+`'`)}let c;a&&((c=t.get(`EXT_texture_norm16`))||B(`WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension`));let l=r;if(r===e.RED&&(i===e.FLOAT&&(l=e.R32F),i===e.HALF_FLOAT&&(l=e.R16F),i===e.UNSIGNED_BYTE&&(l=e.R8),i===e.UNSIGNED_SHORT&&c&&(l=c.R16_EXT),i===e.SHORT&&c&&(l=c.R16_SNORM_EXT)),r===e.RED_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.R8UI),i===e.UNSIGNED_SHORT&&(l=e.R16UI),i===e.UNSIGNED_INT&&(l=e.R32UI),i===e.BYTE&&(l=e.R8I),i===e.SHORT&&(l=e.R16I),i===e.INT&&(l=e.R32I)),r===e.RG&&(i===e.FLOAT&&(l=e.RG32F),i===e.HALF_FLOAT&&(l=e.RG16F),i===e.UNSIGNED_BYTE&&(l=e.RG8),i===e.UNSIGNED_SHORT&&c&&(l=c.RG16_EXT),i===e.SHORT&&c&&(l=c.RG16_SNORM_EXT)),r===e.RG_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RG8UI),i===e.UNSIGNED_SHORT&&(l=e.RG16UI),i===e.UNSIGNED_INT&&(l=e.RG32UI),i===e.BYTE&&(l=e.RG8I),i===e.SHORT&&(l=e.RG16I),i===e.INT&&(l=e.RG32I)),r===e.RGB_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RGB8UI),i===e.UNSIGNED_SHORT&&(l=e.RGB16UI),i===e.UNSIGNED_INT&&(l=e.RGB32UI),i===e.BYTE&&(l=e.RGB8I),i===e.SHORT&&(l=e.RGB16I),i===e.INT&&(l=e.RGB32I)),r===e.RGBA_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RGBA8UI),i===e.UNSIGNED_SHORT&&(l=e.RGBA16UI),i===e.UNSIGNED_INT&&(l=e.RGBA32UI),i===e.BYTE&&(l=e.RGBA8I),i===e.SHORT&&(l=e.RGBA16I),i===e.INT&&(l=e.RGBA32I)),r===e.RGB&&(i===e.UNSIGNED_SHORT&&c&&(l=c.RGB16_EXT),i===e.SHORT&&c&&(l=c.RGB16_SNORM_EXT),i===e.UNSIGNED_INT_5_9_9_9_REV&&(l=e.RGB9_E5),i===e.UNSIGNED_INT_10F_11F_11F_REV&&(l=e.R11F_G11F_B10F)),r===e.RGBA){let t=s?St:K.getTransfer(o);i===e.FLOAT&&(l=e.RGBA32F),i===e.HALF_FLOAT&&(l=e.RGBA16F),i===e.UNSIGNED_BYTE&&(l=t===`srgb`?e.SRGB8_ALPHA8:e.RGBA8),i===e.UNSIGNED_SHORT&&c&&(l=c.RGBA16_EXT),i===e.SHORT&&c&&(l=c.RGBA16_SNORM_EXT),i===e.UNSIGNED_SHORT_4_4_4_4&&(l=e.RGBA4),i===e.UNSIGNED_SHORT_5_5_5_1&&(l=e.RGB5_A1)}return(l===e.R16F||l===e.R32F||l===e.RG16F||l===e.RG32F||l===e.RGBA16F||l===e.RGBA32F)&&t.get(`EXT_color_buffer_float`),l}function M(t,n){let r;return t?n===null||n===1014||n===1020?r=e.DEPTH24_STENCIL8:n===1015?r=e.DEPTH32F_STENCIL8:n===1012&&(r=e.DEPTH24_STENCIL8,B(`DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.`)):n===null||n===1014||n===1020?r=e.DEPTH_COMPONENT24:n===1015?r=e.DEPTH_COMPONENT32F:n===1012&&(r=e.DEPTH_COMPONENT16),r}function N(e,t){return O(e)===!0||e.isFramebufferTexture&&e.minFilter!==1003&&e.minFilter!==1006?Math.log2(Math.max(t.width,t.height))+1:e.mipmaps.length>0?e.mipmaps.length:e.isCompressedTexture&&Array.isArray(e.image)?t.mipmaps.length:1}function ee(e){let t=new WeakRef(e);r.get(e).__ref=t,C.add(t),w.register(e,t,t)}function P(e){let t=r.get(e).__ref;t!==void 0&&(C.delete(t),w.unregister(t))}function F(e){re(e.target)}function ne(e){ie(e.target)}function re(e){e.removeEventListener(`dispose`,F),P(e),function(e){let t=r.get(e);if(t.__webglInit===void 0)return;let n=e.source,i=S.get(n);if(i){let r=i[t.__cacheKey];r.usedTimes--,r.usedTimes===0&&ae(e),Object.keys(i).length===0&&S.delete(n)}r.remove(e)}(e),e.isVideoTexture&&y.delete(e),e.isHTMLTexture&&b.delete(e)}function ie(t){t.removeEventListener(`dispose`,ne),P(t),function(t){let n=r.get(t);n.__depthDisposeCallback&&n.__depthDisposeCallback();let i=t.depthTexture;if(i&&i.renderTarget===t&&re(i),t.isWebGLCubeRenderTarget)for(let t=0;t<6;t++){if(Array.isArray(n.__webglFramebuffer[t]))for(let r=0;r<n.__webglFramebuffer[t].length;r++)e.deleteFramebuffer(n.__webglFramebuffer[t][r]);else e.deleteFramebuffer(n.__webglFramebuffer[t]);n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer[t])}else{if(Array.isArray(n.__webglFramebuffer))for(let t=0;t<n.__webglFramebuffer.length;t++)e.deleteFramebuffer(n.__webglFramebuffer[t]);else e.deleteFramebuffer(n.__webglFramebuffer);if(n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer),n.__webglMultisampledFramebuffer&&e.deleteFramebuffer(n.__webglMultisampledFramebuffer),n.__webglColorRenderbuffer)for(let t=0;t<n.__webglColorRenderbuffer.length;t++)n.__webglColorRenderbuffer[t]&&e.deleteRenderbuffer(n.__webglColorRenderbuffer[t]);n.__webglDepthRenderbuffer&&e.deleteRenderbuffer(n.__webglDepthRenderbuffer)}let a=t.textures;for(let t=0,n=a.length;t<n;t++){let n=r.get(a[t]);n.__webglTexture&&(e.deleteTexture(n.__webglTexture),o.memory.textures--),r.remove(a[t])}r.remove(t)}(t)}function ae(t){let n=r.get(t);e.deleteTexture(n.__webglTexture);let i=t.source,a=S.get(i);delete a[n.__cacheKey],o.memory.textures--}let oe=0;function se(t,i){let a=r.get(t);if(t.isVideoTexture&&function(e){let t=o.render.frame;y.get(e)!==t&&(y.set(e,t),e.update())}(t),t.isRenderTargetTexture===!1&&t.isExternalTexture!==!0&&t.version>0&&a.__version!==t.version){let e=t.image;if(e===null)B(`WebGLRenderer: Texture marked for update but no image data found.`);else if(e.complete===!1)B(`WebGLRenderer: Texture marked for update but image is incomplete`);else{he(a,t,i);return}}else t.isExternalTexture&&(a.__webglTexture=t.sourceTexture?t.sourceTexture:null);n.bindTexture(e.TEXTURE_2D,a.__webglTexture,e.TEXTURE0+i)}function ce(t,o){let s=r.get(t);t.version>0&&s.__version!==t.version?function(t,o,s){if(o.image.length!==6)return;let c=pe(t,o),l=o.source;n.bindTexture(e.TEXTURE_CUBE_MAP,t.__webglTexture,e.TEXTURE0+s);let u=r.get(l);if(l.version!==u.__version||c===!0){n.activeTexture(e.TEXTURE0+s);let t=K.getPrimaries(K.workingColorSpace),r=o.colorSpace===``?null:K.getPrimaries(o.colorSpace),d=o.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,o.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,o.premultiplyAlpha),n.pixelStorei(e.UNPACK_ALIGNMENT,o.unpackAlignment),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,d);let f=o.isCompressedTexture||o.image[0].isCompressedTexture,p=o.image[0]&&o.image[0].isDataTexture,m=[];for(let e=0;e<6;e++)!f&&!p?m[e]=D(o.image[e],!0,i.maxCubemapSize):m[e]=p?o.image[e].image:o.image[e],m[e]=Ce(o,m[e]);let h=m[0],g=a.convert(o.format,o.colorSpace),_=a.convert(o.type),v=j(o.internalFormat,g,_,o.normalized,o.colorSpace),y=o.isVideoTexture!==!0,b=u.__version===void 0||c===!0,x=l.dataReady,S=N(o,h),C;if(fe(e.TEXTURE_CUBE_MAP,o),o.isDepthTexture){if(v=M(o.format===te,o.type),b){if(y)n.texStorage2D(e.TEXTURE_CUBE_MAP,1,v,h.width,h.height);else for(let t=0;t<6;t++)n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,v,h.width,h.height,0,g,_,null)}}else if(f){y&&b&&n.texStorage2D(e.TEXTURE_CUBE_MAP,S,v,h.width,h.height);for(let t=0;t<6;t++){C=m[t].mipmaps;for(let r=0;r<C.length;r++){let i=C[r];o.format===1023?y?x&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,_,i.data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,v,i.width,i.height,0,g,_,i.data):g===null?B(`WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()`):y?x&&n.compressedTexSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,i.data):n.compressedTexImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,v,i.width,i.height,0,i.data)}}}else{if(C=o.mipmaps,y&&b){C.length>0&&S++;let t=we(m[0]);n.texStorage2D(e.TEXTURE_CUBE_MAP,S,v,t.width,t.height)}for(let t=0;t<6;t++)if(p){y?x&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,m[t].width,m[t].height,g,_,m[t].data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,v,m[t].width,m[t].height,0,g,_,m[t].data);for(let r=0;r<C.length;r++){let i=C[r].image[t].image;y?x&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,0,0,i.width,i.height,g,_,i.data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,v,i.width,i.height,0,g,_,i.data)}}else{y?x&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,g,_,m[t]):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,v,g,_,m[t]);for(let r=0;r<C.length;r++){let i=C[r];y?x&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,0,0,g,_,i.image[t]):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,v,g,_,i.image[t])}}}O(o)&&o.mipmapsAutoUpdate===!0&&k(e.TEXTURE_CUBE_MAP),u.__version=l.version,o.onUpdate&&o.onUpdate(o)}t.__version=o.version}(s,t,o):n.bindTexture(e.TEXTURE_CUBE_MAP,s.__webglTexture,e.TEXTURE0+o)}let le={[u]:e.REPEAT,[d]:e.CLAMP_TO_EDGE,[f]:e.MIRRORED_REPEAT},ue={[p]:e.NEAREST,[m]:e.NEAREST_MIPMAP_NEAREST,[h]:e.NEAREST_MIPMAP_LINEAR,[g]:e.LINEAR,[_]:e.LINEAR_MIPMAP_NEAREST,[v]:e.LINEAR_MIPMAP_LINEAR},de={512:e.NEVER,519:e.ALWAYS,513:e.LESS,515:e.LEQUAL,514:e.EQUAL,518:e.GEQUAL,516:e.GREATER,517:e.NOTEQUAL};function fe(n,a){let o=a.magFilter,s=a.minFilter;if(a.type===1015&&a.format!==1026&&a.format!==1027&&t.has(`OES_texture_float_linear`)===!1&&((o!==1003||s!==1003&&s!==1004)&&an(`WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering.`),o=p,s=s!==1003&&s!==1006&&a.mipmaps.length>0?m:p),e.texParameteri(n,e.TEXTURE_WRAP_S,le[a.wrapS]),e.texParameteri(n,e.TEXTURE_WRAP_T,le[a.wrapT]),(n===e.TEXTURE_3D||n===e.TEXTURE_2D_ARRAY)&&e.texParameteri(n,e.TEXTURE_WRAP_R,le[a.wrapR]),e.texParameteri(n,e.TEXTURE_MAG_FILTER,ue[o]),e.texParameteri(n,e.TEXTURE_MIN_FILTER,ue[s]),a.compareFunction&&(e.texParameteri(n,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(n,e.TEXTURE_COMPARE_FUNC,de[a.compareFunction])),t.has(`EXT_texture_filter_anisotropic`)===!0){if(a.magFilter===1003||a.minFilter!==1005&&a.minFilter!==1008||a.type===1015&&t.has(`OES_texture_float_linear`)===!1)return;if(a.anisotropy>1||r.get(a).__currentAnisotropy){let o=t.get(`EXT_texture_filter_anisotropic`);e.texParameterf(n,o.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(a.anisotropy,i.getMaxAnisotropy())),r.get(a).__currentAnisotropy=a.anisotropy}}}function pe(t,n){let r=!1;t.__webglInit===void 0&&(t.__webglInit=!0,n.addEventListener(`dispose`,F),ee(n));let i=n.source,a=S.get(i);a===void 0&&(a={},S.set(i,a));let s=function(e){let t=[];return t.push(e.wrapS),t.push(e.wrapT),t.push(e.wrapR||0),t.push(e.magFilter),t.push(e.minFilter),t.push(e.anisotropy),t.push(e.internalFormat),t.push(e.format),t.push(e.type),t.push(e.generateMipmaps),t.push(e.mipmapsAutoUpdate),t.push(e.premultiplyAlpha),t.push(e.flipY),t.push(e.unpackAlignment),t.push(e.colorSpace),t.join()}(n);if(s!==t.__cacheKey){a[s]===void 0&&(a[s]={texture:e.createTexture(),usedTimes:0},o.memory.textures++,r=!0),a[s].usedTimes++;let i=a[t.__cacheKey];i!==void 0&&(a[t.__cacheKey].usedTimes--,i.usedTimes===0&&ae(n)),t.__cacheKey=s,t.__webglTexture=a[s].texture}return r}function me(e,t,n){return Math.floor(Math.floor(e/n)/t)}function he(t,o,s){let c=e.TEXTURE_2D;(o.isDataArrayTexture||o.isCompressedArrayTexture)&&(c=e.TEXTURE_2D_ARRAY),o.isData3DTexture&&(c=e.TEXTURE_3D);let l=pe(t,o),u=o.source;n.bindTexture(c,t.__webglTexture,e.TEXTURE0+s);let d=r.get(u);if(u.version!==d.__version||l===!0){if(n.activeTexture(e.TEXTURE0+s),!(typeof ImageBitmap<`u`&&o.image instanceof ImageBitmap)){let t=K.getPrimaries(K.workingColorSpace),r=o.colorSpace===``?null:K.getPrimaries(o.colorSpace),i=o.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,o.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,o.premultiplyAlpha),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,i)}n.pixelStorei(e.UNPACK_ALIGNMENT,o.unpackAlignment);let r=D(o.image,!1,i.maxTextureSize);r=Ce(o,r);let f=a.convert(o.format,o.colorSpace),p=a.convert(o.type),m=j(o.internalFormat,f,p,o.normalized,o.colorSpace,o.isVideoTexture);fe(c,o);let h,g=o.mipmaps,_=o.isVideoTexture!==!0,v=d.__version===void 0||l===!0,y=u.dataReady,x=N(o,r);if(o.isDepthTexture)m=M(o.format===te,o.type),v&&(_?n.texStorage2D(e.TEXTURE_2D,1,m,r.width,r.height):n.texImage2D(e.TEXTURE_2D,0,m,r.width,r.height,0,f,p,null));else if(o.isDataTexture){if(g.length>0){_&&v&&n.texStorage2D(e.TEXTURE_2D,x,m,g[0].width,g[0].height);for(let t=0,r=g.length;t<r;t++)h=g[t],_?y&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,f,p,h.data):n.texImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,f,p,h.data);o.generateMipmaps=!1}else _?(v&&n.texStorage2D(e.TEXTURE_2D,x,m,r.width,r.height),y&&function(t,r,i,a){let o=t.updateRanges;if(o.length===0)n.texSubImage2D(e.TEXTURE_2D,0,0,0,r.width,r.height,i,a,r.data);else{o.sort((e,t)=>e.start-t.start);let s=0;for(let e=1;e<o.length;e++){let t=o[s],n=o[e],i=t.start+t.count,a=me(n.start,r.width,4),c=me(t.start,r.width,4);n.start<=i+1&&a===c&&me(n.start+n.count-1,r.width,4)===a?t.count=Math.max(t.count,n.start+n.count-t.start):(++s,o[s]=n)}o.length=s+1;let c=n.getParameter(e.UNPACK_ROW_LENGTH),l=n.getParameter(e.UNPACK_SKIP_PIXELS),u=n.getParameter(e.UNPACK_SKIP_ROWS);n.pixelStorei(e.UNPACK_ROW_LENGTH,r.width);for(let t=0,s=o.length;t<s;t++){let s=o[t],c=Math.floor(s.start/4),l=Math.ceil(s.count/4),u=c%r.width,d=Math.floor(c/r.width);n.pixelStorei(e.UNPACK_SKIP_PIXELS,u),n.pixelStorei(e.UNPACK_SKIP_ROWS,d),n.texSubImage2D(e.TEXTURE_2D,0,u,d,l,1,i,a,r.data)}t.clearUpdateRanges(),n.pixelStorei(e.UNPACK_ROW_LENGTH,c),n.pixelStorei(e.UNPACK_SKIP_PIXELS,l),n.pixelStorei(e.UNPACK_SKIP_ROWS,u)}}(o,r,f,p)):n.texImage2D(e.TEXTURE_2D,0,m,r.width,r.height,0,f,p,r.data)}else if(o.isCompressedTexture){if(o.isCompressedArrayTexture){_&&v&&n.texStorage3D(e.TEXTURE_2D_ARRAY,x,m,g[0].width,g[0].height,r.depth);for(let t=0,i=g.length;t<i;t++)if(h=g[t],o.format!==1023){if(f!==null){if(_){if(y){if(o.layerUpdates.size>0){let r=gp(h.width,h.height,o.format,o.type);for(let i of o.layerUpdates){let a=h.data.subarray(i*r/h.data.BYTES_PER_ELEMENT,(i+1)*r/h.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,t,0,0,i,h.width,h.height,1,f,a)}}else n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,t,0,0,0,h.width,h.height,r.depth,f,h.data)}}else n.compressedTexImage3D(e.TEXTURE_2D_ARRAY,t,m,h.width,h.height,r.depth,0,h.data,0,0)}else B(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`)}else _?y&&n.texSubImage3D(e.TEXTURE_2D_ARRAY,t,0,0,0,h.width,h.height,r.depth,f,p,h.data):n.texImage3D(e.TEXTURE_2D_ARRAY,t,m,h.width,h.height,r.depth,0,f,p,h.data);o.layerUpdates.size>0&&o.clearLayerUpdates()}else{_&&v&&n.texStorage2D(e.TEXTURE_2D,x,m,g[0].width,g[0].height);for(let t=0,r=g.length;t<r;t++)h=g[t],o.format===1023?_?y&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,f,p,h.data):n.texImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,f,p,h.data):f===null?B(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`):_?y&&n.compressedTexSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,f,h.data):n.compressedTexImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,h.data)}}else if(o.isDataArrayTexture){if(_){if(v&&n.texStorage3D(e.TEXTURE_2D_ARRAY,x,m,r.width,r.height,r.depth),y){if(o.layerUpdates.size>0){let t=gp(r.width,r.height,o.format,o.type);for(let i of o.layerUpdates){let a=r.data.subarray(i*t/r.data.BYTES_PER_ELEMENT,(i+1)*t/r.data.BYTES_PER_ELEMENT);n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,i,r.width,r.height,1,f,p,a)}o.clearLayerUpdates()}else n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,0,r.width,r.height,r.depth,f,p,r.data)}}else n.texImage3D(e.TEXTURE_2D_ARRAY,0,m,r.width,r.height,r.depth,0,f,p,r.data)}else if(o.isData3DTexture)_?(v&&n.texStorage3D(e.TEXTURE_3D,x,m,r.width,r.height,r.depth),y&&n.texSubImage3D(e.TEXTURE_3D,0,0,0,0,r.width,r.height,r.depth,f,p,r.data)):n.texImage3D(e.TEXTURE_3D,0,m,r.width,r.height,r.depth,0,f,p,r.data);else if(o.isFramebufferTexture){if(v){if(_)n.texStorage2D(e.TEXTURE_2D,x,m,r.width,r.height);else{let t=r.width,i=r.height;for(let r=0;r<x;r++)n.texImage2D(e.TEXTURE_2D,r,m,t,i,0,f,p,null),t>>=1,i>>=1}}}else if(o.isHTMLTexture){if(typeof e.texElementSubImage2D==`function`){let i=e.canvas,a;if(i.getAttribute(`content`)!==`drawable`&&i.setAttribute(`content`,`drawable`),r.hasAttribute(`drawable`)||r.setAttribute(`drawable`,``),r.parentNode!==i){i.appendChild(r),b.add(o),i.onpaint=e=>{let t=e.changedElements;for(let e of b)t.includes(e.image)&&(e.needsUpdate=!0)},i.requestPaint();return}try{a=i.getElementImageDefaultSize(r)}catch(e){if(e.name!==`InvalidStateError`)throw e;i.requestPaint();return}let s=Math.ceil(a.width),c=Math.ceil(a.height);if(s===0||c===0)return;(v||t.__width!==s||t.__height!==c)&&(n.texImage2D(e.TEXTURE_2D,0,e.RGBA8,s,c,0,e.RGBA,e.UNSIGNED_BYTE,null),t.__width=s,t.__height=c),e.texElementSubImage2D(e.TEXTURE_2D,0,0,0,r,{width:s,height:c}),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE)}}else if(g.length>0){if(_&&v){let t=we(g[0]);n.texStorage2D(e.TEXTURE_2D,x,m,t.width,t.height)}for(let t=0,r=g.length;t<r;t++)h=g[t],_?y&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,f,p,h):n.texImage2D(e.TEXTURE_2D,t,m,f,p,h);o.generateMipmaps=!1}else if(_){if(v){let t=we(r);n.texStorage2D(e.TEXTURE_2D,x,m,t.width,t.height)}y&&n.texSubImage2D(e.TEXTURE_2D,0,0,0,f,p,r)}else n.texImage2D(e.TEXTURE_2D,0,m,f,p,r);O(o)&&o.mipmapsAutoUpdate===!0&&k(c),d.__version=u.version,o.onUpdate&&o.onUpdate(o)}t.__version=o.version}function ge(t,i,o,c,l,u){let d=a.convert(o.format,o.colorSpace),f=a.convert(o.type),p=j(o.internalFormat,d,f,o.normalized,o.colorSpace),m=r.get(i),h=r.get(o);if(h.__renderTarget=i,!m.__hasExternalTextures){let t=Math.max(1,i.width>>u),r=Math.max(1,i.height>>u);l===e.TEXTURE_3D||l===e.TEXTURE_2D_ARRAY?n.texImage3D(l,u,p,t,r,i.depth,0,d,f,null):n.texImage2D(l,u,p,t,r,0,d,f,null)}n.bindFramebuffer(e.FRAMEBUFFER,t),Se(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,c,l,h.__webglTexture,0,xe(i)):(l===e.TEXTURE_2D||l>=e.TEXTURE_CUBE_MAP_POSITIVE_X&&l<=e.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&e.framebufferTexture2D(e.FRAMEBUFFER,c,l,h.__webglTexture,u),n.bindFramebuffer(e.FRAMEBUFFER,null)}function _e(t,n,r){if(e.bindRenderbuffer(e.RENDERBUFFER,t),n.depthBuffer){let i=n.depthTexture,a=i&&i.isDepthTexture?i.type:null,o=M(n.stencilBuffer,a),c=n.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;Se(n)?s.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,xe(n),o,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,xe(n),o,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,o,n.width,n.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,c,e.RENDERBUFFER,t)}else{let t=n.textures;for(let i=0;i<t.length;i++){let o=t[i],c=a.convert(o.format,o.colorSpace),l=a.convert(o.type),u=j(o.internalFormat,c,l,o.normalized,o.colorSpace);Se(n)?s.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,xe(n),u,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,xe(n),u,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,u,n.width,n.height)}}e.bindRenderbuffer(e.RENDERBUFFER,null)}function ve(t,i,a){let o=i.isWebGLCubeRenderTarget===!0;if(n.bindFramebuffer(e.FRAMEBUFFER,t),!(i.depthTexture&&i.depthTexture.isDepthTexture))throw Error(`THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.`);let c=r.get(i.depthTexture);c.__renderTarget=i;let l=o?i.depthTexture.image[0]:i.depthTexture.image;c.__webglTexture&&l.width===i.width&&l.height===i.height||(l.width=i.width,l.height=i.height,i.depthTexture.needsUpdate=!0),o?ce(i.depthTexture,0):se(i.depthTexture,0);let u=c.__webglTexture,d=xe(i),f=o?e.TEXTURE_CUBE_MAP_POSITIVE_X+a:e.TEXTURE_2D,p=i.depthTexture.format===1027?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;if(i.depthTexture.format===1026)Se(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,p,f,u,0,d):e.framebufferTexture2D(e.FRAMEBUFFER,p,f,u,0);else if(i.depthTexture.format===1027)Se(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,p,f,u,0,d):e.framebufferTexture2D(e.FRAMEBUFFER,p,f,u,0);else throw Error(`THREE.WebGLTextures: Unknown depthTexture format.`)}function ye(t){let i=r.get(t),a=t.isWebGLCubeRenderTarget===!0;if(i.__boundDepthTexture!==t.depthTexture){let e=t.depthTexture;if(i.__depthDisposeCallback&&i.__depthDisposeCallback(),e){let t=()=>{delete i.__boundDepthTexture,delete i.__depthDisposeCallback,e.removeEventListener(`dispose`,t)};e.addEventListener(`dispose`,t),i.__depthDisposeCallback=t}i.__boundDepthTexture=e}if(t.depthTexture&&!i.__autoAllocateDepthBuffer){if(a)for(let e=0;e<6;e++)ve(i.__webglFramebuffer[e],t,e);else t.texture.mipmaps.length>0?ve(i.__webglFramebuffer[0],t,0):ve(i.__webglFramebuffer,t,0)}else if(a){i.__webglDepthbuffer=[];for(let r=0;r<6;r++)if(n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer[r]),i.__webglDepthbuffer[r]===void 0)i.__webglDepthbuffer[r]=e.createRenderbuffer(),_e(i.__webglDepthbuffer[r],t,!1);else{let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,a=i.__webglDepthbuffer[r];e.bindRenderbuffer(e.RENDERBUFFER,a),e.framebufferRenderbuffer(e.FRAMEBUFFER,n,e.RENDERBUFFER,a)}}else if(t.texture.mipmaps.length>0?n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer[0]):n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer),i.__webglDepthbuffer===void 0)i.__webglDepthbuffer=e.createRenderbuffer(),_e(i.__webglDepthbuffer,t,!1);else{let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,r=i.__webglDepthbuffer;e.bindRenderbuffer(e.RENDERBUFFER,r),e.framebufferRenderbuffer(e.FRAMEBUFFER,n,e.RENDERBUFFER,r)}n.bindFramebuffer(e.FRAMEBUFFER,null)}let be=[];function xe(e){return Math.min(i.maxSamples,e.samples)}function Se(e){let n=r.get(e);return e.samples>0&&t.has(`WEBGL_multisampled_render_to_texture`)===!0&&n.__useRenderToTexture!==!1}function Ce(e,t){let n=e.colorSpace,r=e.format,i=e.type;return e.isCompressedTexture===!0||e.isVideoTexture===!0||n!==`srgb-linear`&&n!==``&&(K.getTransfer(n)===`srgb`?(r!==1023||i!==1009)&&B(`WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.`):V(`WebGLTextures: Unsupported texture color space:`,n)),t}function we(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement?(l.width=e.naturalWidth||e.width,l.height=e.naturalHeight||e.height):typeof VideoFrame<`u`&&e instanceof VideoFrame?(l.width=e.displayWidth,l.height=e.displayHeight):(l.width=e.width,l.height=e.height),l}this.allocateTextureUnit=function(){let e=oe;return e>=i.maxTextures&&B(`WebGLTextures: Trying to use `+(e+1)+` texture units while this GPU supports only `+i.maxTextures),oe+=1,e},this.resetTextureUnits=function(){oe=0},this.getTextureUnits=function(){return oe},this.setTextureUnits=function(e){oe=e},this.setTexture2D=se,this.setTexture2DArray=function(t,i){let a=r.get(t);t.isRenderTargetTexture===!1&&t.version>0&&a.__version!==t.version?he(a,t,i):(t.isExternalTexture&&(a.__webglTexture=t.sourceTexture?t.sourceTexture:null),n.bindTexture(e.TEXTURE_2D_ARRAY,a.__webglTexture,e.TEXTURE0+i))},this.setTexture3D=function(t,i){let a=r.get(t);t.isRenderTargetTexture===!1&&t.version>0&&a.__version!==t.version?he(a,t,i):n.bindTexture(e.TEXTURE_3D,a.__webglTexture,e.TEXTURE0+i)},this.setTextureCube=ce,this.rebindTextures=function(t,n,i){let a=r.get(t);n!==void 0&&ge(a.__webglFramebuffer,t,t.texture,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,0),i!==void 0&&ye(t)},this.setupRenderTarget=function(t){let i=t.texture,s=r.get(t),c=r.get(i);t.addEventListener(`dispose`,ne),ee(t);let l=t.textures,u=t.isWebGLCubeRenderTarget===!0,d=l.length>1;if(d||(c.__webglTexture===void 0&&(c.__webglTexture=e.createTexture()),c.__version=i.version,o.memory.textures++),u){s.__webglFramebuffer=[];for(let t=0;t<6;t++)if(i.mipmaps.length>0){s.__webglFramebuffer[t]=[];for(let n=0;n<i.mipmaps.length;n++)s.__webglFramebuffer[t][n]=e.createFramebuffer()}else s.__webglFramebuffer[t]=e.createFramebuffer()}else{if(i.mipmaps.length>0){s.__webglFramebuffer=[];for(let t=0;t<i.mipmaps.length;t++)s.__webglFramebuffer[t]=e.createFramebuffer()}else s.__webglFramebuffer=e.createFramebuffer();if(d)for(let t=0,n=l.length;t<n;t++){let n=r.get(l[t]);n.__webglTexture===void 0&&(n.__webglTexture=e.createTexture(),o.memory.textures++)}if(t.samples>0&&Se(t)===!1){s.__webglMultisampledFramebuffer=e.createFramebuffer(),s.__webglColorRenderbuffer=[],n.bindFramebuffer(e.FRAMEBUFFER,s.__webglMultisampledFramebuffer);for(let n=0;n<l.length;n++){let r=l[n];s.__webglColorRenderbuffer[n]=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,s.__webglColorRenderbuffer[n]);let i=a.convert(r.format,r.colorSpace),o=a.convert(r.type),c=j(r.internalFormat,i,o,r.normalized,r.colorSpace,t.isXRRenderTarget===!0),u=xe(t);e.renderbufferStorageMultisample(e.RENDERBUFFER,u,c,t.width,t.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+n,e.RENDERBUFFER,s.__webglColorRenderbuffer[n])}e.bindRenderbuffer(e.RENDERBUFFER,null),t.depthBuffer&&(s.__webglDepthRenderbuffer=e.createRenderbuffer(),_e(s.__webglDepthRenderbuffer,t,!0)),n.bindFramebuffer(e.FRAMEBUFFER,null)}}if(u){n.bindTexture(e.TEXTURE_CUBE_MAP,c.__webglTexture),fe(e.TEXTURE_CUBE_MAP,i);for(let n=0;n<6;n++)if(i.mipmaps.length>0)for(let r=0;r<i.mipmaps.length;r++)ge(s.__webglFramebuffer[n][r],t,i,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+n,r);else ge(s.__webglFramebuffer[n],t,i,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+n,0);O(i)?k(e.TEXTURE_CUBE_MAP):i.mipmaps.length>0&&e.texParameteri(e.TEXTURE_CUBE_MAP,e.TEXTURE_MAX_LEVEL,i.mipmaps.length-1),n.unbindTexture()}else if(d){for(let i=0,a=l.length;i<a;i++){let a=l[i],o=r.get(a),c=e.TEXTURE_2D;(t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(c=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),n.bindTexture(c,o.__webglTexture),fe(c,a),ge(s.__webglFramebuffer,t,a,e.COLOR_ATTACHMENT0+i,c,0),O(a)&&k(c)}n.unbindTexture()}else{let r=e.TEXTURE_2D;if((t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(r=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),n.bindTexture(r,c.__webglTexture),fe(r,i),i.mipmaps.length>0)for(let n=0;n<i.mipmaps.length;n++)ge(s.__webglFramebuffer[n],t,i,e.COLOR_ATTACHMENT0,r,n);else ge(s.__webglFramebuffer,t,i,e.COLOR_ATTACHMENT0,r,0);O(i)?k(r):i.mipmaps.length>0&&e.texParameteri(r,e.TEXTURE_MAX_LEVEL,i.mipmaps.length-1),n.unbindTexture()}t.depthBuffer&&ye(t)},this.updateRenderTargetMipmap=function(e){let t=e.textures;for(let i=0,a=t.length;i<a;i++){let a=t[i];if(O(a)&&a.mipmapsAutoUpdate===!0){let t=A(e),i=r.get(a).__webglTexture;n.bindTexture(t,i),k(t),n.unbindTexture()}}},this.updateMultisampleRenderTarget=function(t){if(t.samples>0){if(Se(t)===!1){let i=t.textures,a=t.width,o=t.height,s=e.COLOR_BUFFER_BIT,l=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,u=r.get(t),d=i.length>1;if(d)for(let t=0;t<i.length;t++)n.bindFramebuffer(e.FRAMEBUFFER,u.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,null),n.bindFramebuffer(e.FRAMEBUFFER,u.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,null,0);n.bindFramebuffer(e.READ_FRAMEBUFFER,u.__webglMultisampledFramebuffer),t.texture.mipmaps.length>0?n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglFramebuffer[0]):n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglFramebuffer);for(let n=0;n<i.length;n++){if(t.resolveDepthBuffer&&(t.depthBuffer&&(s|=e.DEPTH_BUFFER_BIT),t.stencilBuffer&&t.resolveStencilBuffer&&(s|=e.STENCIL_BUFFER_BIT)),d){e.framebufferRenderbuffer(e.READ_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,u.__webglColorRenderbuffer[n]);let t=r.get(i[n]).__webglTexture;e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0)}e.blitFramebuffer(0,0,a,o,0,0,a,o,s,e.NEAREST),c===!0&&(be.length=0,be.push(e.COLOR_ATTACHMENT0+n),t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&be.push(l),e.invalidateFramebuffer(e.READ_FRAMEBUFFER,be))}if(n.bindFramebuffer(e.READ_FRAMEBUFFER,null),n.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),d)for(let t=0;t<i.length;t++){n.bindFramebuffer(e.FRAMEBUFFER,u.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,u.__webglColorRenderbuffer[t]);let a=r.get(i[t]).__webglTexture;n.bindFramebuffer(e.FRAMEBUFFER,u.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,a,0)}n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglMultisampledFramebuffer)}else if(t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&c){let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;e.invalidateFramebuffer(e.DRAW_FRAMEBUFFER,[n])}}},this.setupDepthRenderbuffer=ye,this.setupFrameBufferTexture=ge,this.useMultisampledRTT=Se,this.dispose=function(){for(let e of C){let t=e.deref();t!==void 0&&(t.isRenderTarget===!0?ie(t):re(t))}C.clear(),b.clear()}}function t0(e,t){return{convert:function(n,r=``){let i,a=K.getTransfer(r);if(n===1009)return e.UNSIGNED_BYTE;if(n===1017)return e.UNSIGNED_SHORT_4_4_4_4;if(n===1018)return e.UNSIGNED_SHORT_5_5_5_1;if(n===35902)return e.UNSIGNED_INT_5_9_9_9_REV;if(n===35899)return e.UNSIGNED_INT_10F_11F_11F_REV;if(n===1010)return e.BYTE;if(n===1011)return e.SHORT;if(n===1012)return e.UNSIGNED_SHORT;if(n===1013)return e.INT;if(n===1014)return e.UNSIGNED_INT;if(n===1015)return e.FLOAT;if(n===1016)return e.HALF_FLOAT;if(n===1021)return e.ALPHA;if(n===1022)return e.RGB;if(n===1023)return e.RGBA;if(n===1026)return e.DEPTH_COMPONENT;if(n===1027)return e.DEPTH_STENCIL;if(n===1028)return e.RED;if(n===1029)return e.RED_INTEGER;if(n===1030)return e.RG;if(n===1031)return e.RG_INTEGER;if(n===1033)return e.RGBA_INTEGER;if(n===33776||n===33777||n===33778||n===33779){if(a===`srgb`){if((i=t.get(`WEBGL_compressed_texture_s3tc_srgb`))!==null){if(n===33776)return i.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null}else if((i=t.get(`WEBGL_compressed_texture_s3tc`))!==null){if(n===33776)return i.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null}if(n===35840||n===35841||n===35842||n===35843){if((i=t.get(`WEBGL_compressed_texture_pvrtc`))!==null){if(n===35840)return i.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===35841)return i.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===35842)return i.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===35843)return i.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null}if(n===36196||n===37492||n===37496||n===37488||n===37489||n===37490||n===37491){if((i=t.get(`WEBGL_compressed_texture_etc`))!==null){if(n===36196||n===37492)return a===`srgb`?i.COMPRESSED_SRGB8_ETC2:i.COMPRESSED_RGB8_ETC2;if(n===37496)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:i.COMPRESSED_RGBA8_ETC2_EAC;if(n===37488)return i.COMPRESSED_R11_EAC;if(n===37489)return i.COMPRESSED_SIGNED_R11_EAC;if(n===37490)return i.COMPRESSED_RG11_EAC;if(n===37491)return i.COMPRESSED_SIGNED_RG11_EAC}else return null}if(n===37808||n===37809||n===37810||n===37811||n===37812||n===37813||n===37814||n===37815||n===37816||n===37817||n===37818||n===37819||n===37820||n===37821){if((i=t.get(`WEBGL_compressed_texture_astc`))!==null){if(n===37808)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:i.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===37809)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:i.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===37810)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:i.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===37811)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:i.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===37812)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:i.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===37813)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:i.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===37814)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:i.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===37815)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:i.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===37816)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:i.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===37817)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:i.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===37818)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:i.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===37819)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:i.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===37820)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:i.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===37821)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:i.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null}if(n===36492||n===36494||n===36495){if((i=t.get(`EXT_texture_compression_bptc`))!==null){if(n===36492)return a===`srgb`?i.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:i.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===36494)return i.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===36495)return i.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null}if(n===36283||n===36284||n===36285||n===36286){if((i=t.get(`EXT_texture_compression_rgtc`))!==null){if(n===36283)return i.COMPRESSED_RED_RGTC1_EXT;if(n===36284)return i.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===36285)return i.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===36286)return i.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null}return n===1020?e.UNSIGNED_INT_24_8:e[n]===void 0?null:e[n]}}}var n0=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,r0=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,i0=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new iu(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new gu({vertexShader:n0,fragmentShader:r0,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new nc(new su(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},a0=class extends sn{constructor(e,t){super();let n=this,r=null,i=1,a=null,o=`local-floor`,s=1,c=null,l=null,u=null,d=null,f=null,p=null,m=typeof XRWebGLBinding<`u`,h=new i0,g={},_=t.getContextAttributes(),v=null,b=null,x=[],S=[],C=new U,T=null,E=null,D=new gf;D.viewport=new lr;let O=new gf;O.viewport=new lr;let A=[D,O],j=new rp,M=null,N=null;function F(e){let t=S.indexOf(e.inputSource);if(t===-1)return;let n=x[t];n!==void 0&&(n.update(e.inputSource,e.frame,c||a),n.dispatchEvent({type:e.type,data:e.inputSource}))}function ne(){r.removeEventListener(`select`,F),r.removeEventListener(`selectstart`,F),r.removeEventListener(`selectend`,F),r.removeEventListener(`squeeze`,F),r.removeEventListener(`squeezestart`,F),r.removeEventListener(`squeezeend`,F),r.removeEventListener(`end`,ne),r.removeEventListener(`inputsourceschange`,re);for(let e=0;e<x.length;e++){let t=S[e];t!==null&&(S[e]=null,x[e].disconnect(t))}M=null,N=null,h.reset();for(let e in g)delete g[e];if(e.setRenderTarget(v),f=null,d=null,u=null,r=null,b=null,oe.stop(),n.isPresenting=!1,e.setPixelRatio(T),e.setSize(C.width,C.height,!1),E!==null){let e=E.camera;e.fov=E.fov,e.zoom=E.zoom,e.updateProjectionMatrix(),E=null}n.dispatchEvent({type:`sessionend`})}function re(e){for(let t=0;t<e.removed.length;t++){let n=e.removed[t],r=S.indexOf(n);r>=0&&(S[r]=null,x[r].disconnect(n))}for(let t=0;t<e.added.length;t++){let n=e.added[t],r=S.indexOf(n);if(r===-1){for(let e=0;e<x.length;e++)if(e>=S.length){S.push(n),r=e;break}else if(S[e]===null){S[e]=n,r=e;break}if(r===-1)break}let i=x[r];i&&i.connect(n)}}function ie(e,t){t===null?e.matrixWorld.copy(e.matrix):e.matrixWorld.multiplyMatrices(t.matrixWorld,e.matrix),e.matrixWorldInverse.copy(e.matrixWorld).invert()}this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(e){let t=x[e];return t===void 0&&(t=new vi,x[e]=t),t.getTargetRaySpace()},this.getControllerGrip=function(e){let t=x[e];return t===void 0&&(t=new vi,x[e]=t),t.getGripSpace()},this.getHand=function(e){let t=x[e];return t===void 0&&(t=new vi,x[e]=t),t.getHandSpace()},this.setFramebufferScaleFactor=function(e){i=e,n.isPresenting===!0&&B(`WebXRManager: Cannot change framebuffer scale while presenting.`)},this.setReferenceSpaceType=function(e){o=e,n.isPresenting===!0&&B(`WebXRManager: Cannot change reference space type while presenting.`)},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(e){c=e},this.getBaseLayer=function(){return d===null?f:d},this.getBinding=function(){return u===null&&m&&(u=new XRWebGLBinding(r,t)),u},this.getFrame=function(){return p},this.getSession=function(){return r},this.setSession=async function(l){if((r=l)!==null){if(v=e.getRenderTarget(),r.addEventListener(`select`,F),r.addEventListener(`selectstart`,F),r.addEventListener(`selectend`,F),r.addEventListener(`squeeze`,F),r.addEventListener(`squeezestart`,F),r.addEventListener(`squeezeend`,F),r.addEventListener(`end`,ne),r.addEventListener(`inputsourceschange`,re),_.xrCompatible!==!0&&await t.makeXRCompatible(),T=e.getPixelRatio(),e.getSize(C),m&&`createProjectionLayer`in XRWebGLBinding.prototype){let n=null,a=null,o=null;_.depth&&(o=_.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,n=_.stencil?te:P,a=_.stencil?k:w);let s={colorFormat:t.RGBA8,depthFormat:o,scaleFactor:i};u=this.getBinding(),d=u.createProjectionLayer(s),r.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),b=new dr(d.textureWidth,d.textureHeight,{format:ee,type:y,depthTexture:new nu(d.textureWidth,d.textureHeight,a,void 0,void 0,void 0,void 0,void 0,void 0,n),stencilBuffer:_.stencil,colorSpace:e.outputColorSpace,samples:_.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let n={antialias:_.antialias,alpha:!0,depth:_.depth,stencil:_.stencil,framebufferScaleFactor:i};f=new XRWebGLLayer(r,t,n),r.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),b=new dr(f.framebufferWidth,f.framebufferHeight,{format:ee,type:y,colorSpace:e.outputColorSpace,stencilBuffer:_.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}b.isXRRenderTarget=!0,this.setFoveation(s),c=null,a=await r.requestReferenceSpace(o),oe.setContext(r),oe.start(),n.isPresenting=!0,n.dispatchEvent({type:`sessionstart`})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return h.getDepthTexture()},this.updateCamera=function(e){if(r===null)return;let t=e.near,n=e.far;h.texture!==null&&(h.depthNear>0&&(t=h.depthNear),h.depthFar>0&&(n=h.depthFar)),j.near=O.near=D.near=t,j.far=O.far=D.far=n,(M!==j.near||N!==j.far)&&(r.updateRenderState({depthNear:j.near,depthFar:j.far}),M=j.near,N=j.far),j.layers.mask=e.layers.mask|6,D.layers.mask=j.layers.mask&-5,O.layers.mask=j.layers.mask&-3;let i=e.parent,a=j.cameras;ie(j,i);for(let e=0;e<a.length;e++)ie(a[e],i);j.projectionMatrix.copy(D.projectionMatrix),j.projectionMatrixInverse.copy(D.projectionMatrixInverse),E===null&&e.isPerspectiveCamera&&(E={camera:e,fov:e.fov,zoom:e.zoom}),function(e,t,n){n===null?e.matrix.copy(t.matrixWorld):(e.matrix.copy(n.matrixWorld),e.matrix.invert(),e.matrix.multiply(t.matrixWorld)),e.matrix.decompose(e.position,e.quaternion,e.scale),e.updateMatrixWorld(!0),e.projectionMatrix.copy(t.projectionMatrix),e.projectionMatrixInverse.copy(t.projectionMatrixInverse),e.isPerspectiveCamera&&(e.fov=dn*2*Math.atan(1/e.projectionMatrix.elements[5]),e.zoom=1)}(e,j,i)},this.getCamera=function(){return j},this.getFoveation=function(){if(d!==null||f!==null)return s},this.setFoveation=function(e){s=e,d!==null&&(d.fixedFoveation=e),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=e)},this.hasDepthSensing=function(){return h.texture!==null},this.getDepthSensingMesh=function(){return h.getMesh(j)},this.getCameraTexture=function(e){return g[e]};let ae=null,oe=new _p;oe.setAnimationLoop(function(t,i){if(l=i.getViewerPose(c||a),p=i,l!==null){let t=l.views;f!==null&&(e.setRenderTargetFramebuffer(b,f.framebuffer),e.setRenderTarget(b));let i=!1;t.length!==j.cameras.length&&(j.cameras.length=0,i=!0);for(let n=0;n<t.length;n++){let r=t[n],a=null;if(f!==null)a=f.getViewport(r);else{let t=u.getViewSubImage(d,r);a=t.viewport,n===0&&(e.setRenderTargetTextures(b,t.colorTexture,t.depthStencilTexture),e.setRenderTarget(b))}let o=A[n];o===void 0&&(o=new gf,o.layers.enable(n),o.viewport=new lr,A[n]=o),o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.projectionMatrix.fromArray(r.projectionMatrix),o.projectionMatrixInverse.copy(o.projectionMatrix).invert(),o.viewport.set(a.x,a.y,a.width,a.height),n===0&&(j.matrix.copy(o.matrix),j.matrix.decompose(j.position,j.quaternion,j.scale)),i===!0&&j.cameras.push(o)}let a=r.enabledFeatures;if(a&&a.includes(`depth-sensing`)&&r.depthUsage==`gpu-optimized`&&m){u=n.getBinding();let e=u.getDepthInformation(t[0]);e&&e.isValid&&e.texture&&h.init(e,r.renderState)}if(a&&a.includes(`camera-access`)&&m){e.state.unbindTexture(),u=n.getBinding();for(let e=0;e<t.length;e++){let n=t[e].camera;if(n){let e=g[n];e||(e=new iu,g[n]=e);let t=u.getCameraImage(n);e.sourceTexture=t}}}}for(let e=0;e<x.length;e++){let t=S[e],n=x[e];t!==null&&n!==void 0&&n.update(t,i,c||a)}ae&&ae(t,i),i.detectedPlanes&&n.dispatchEvent({type:`planesdetected`,data:i}),p=null}),this.setAnimationLoop=function(e){ae=e},this.dispose=function(){}}},o0=new q,s0=new G;s0.set(-1,0,0,0,1,0,0,0,1);function c0(e,t){function n(e,t){e.matrixAutoUpdate===!0&&e.updateMatrix(),t.value.copy(e.matrix)}function r(e,r){e.opacity.value=r.opacity,r.color&&e.diffuse.value.copy(r.color),r.emissive&&e.emissive.value.copy(r.emissive).multiplyScalar(r.emissiveIntensity),r.map&&(e.map.value=r.map,n(r.map,e.mapTransform)),r.alphaMap&&(e.alphaMap.value=r.alphaMap,n(r.alphaMap,e.alphaMapTransform)),r.bumpMap&&(e.bumpMap.value=r.bumpMap,n(r.bumpMap,e.bumpMapTransform),e.bumpScale.value=r.bumpScale,r.side===1&&(e.bumpScale.value*=-1)),r.normalMap&&(e.normalMap.value=r.normalMap,n(r.normalMap,e.normalMapTransform),e.normalScale.value.copy(r.normalScale),r.side===1&&e.normalScale.value.negate()),r.displacementMap&&(e.displacementMap.value=r.displacementMap,n(r.displacementMap,e.displacementMapTransform),e.displacementScale.value=r.displacementScale,e.displacementBias.value=r.displacementBias),r.emissiveMap&&(e.emissiveMap.value=r.emissiveMap,n(r.emissiveMap,e.emissiveMapTransform)),r.specularMap&&(e.specularMap.value=r.specularMap,n(r.specularMap,e.specularMapTransform)),r.alphaTest>0&&(e.alphaTest.value=r.alphaTest);let i=t.get(r),a=i.envMap,o=i.envMapRotation;a&&(e.envMap.value=a,e.envMapRotation.value.setFromMatrix4(o0.makeRotationFromEuler(o)).transpose(),a.isCubeTexture&&a.isRenderTargetTexture===!1&&e.envMapRotation.value.premultiply(s0),e.reflectivity.value=r.reflectivity,e.ior.value=r.ior,e.refractionRatio.value=r.refractionRatio),r.lightMap&&(e.lightMap.value=r.lightMap,e.lightMapIntensity.value=r.lightMapIntensity,n(r.lightMap,e.lightMapTransform)),r.aoMap&&(e.aoMap.value=r.aoMap,e.aoMapIntensity.value=r.aoMapIntensity,n(r.aoMap,e.aoMapTransform))}return{refreshFogUniforms:function(t,n){n.color.getRGB(t.fogColor.value,fu(e)),n.isFog?(t.fogNear.value=n.near,t.fogFar.value=n.far):n.isFogExp2&&(t.fogDensity.value=n.density)},refreshMaterialUniforms:function(e,i,a,o,s){i.isNodeMaterial?i.uniformsNeedUpdate=!1:i.isMeshBasicMaterial?r(e,i):i.isMeshLambertMaterial?(r(e,i),i.envMap&&(e.envMapIntensity.value=i.envMapIntensity)):i.isMeshToonMaterial?(r(e,i),function(e,t){t.gradientMap&&(e.gradientMap.value=t.gradientMap)}(e,i)):i.isMeshPhongMaterial?(r(e,i),function(e,t){e.specular.value.copy(t.specular),e.shininess.value=Math.max(t.shininess,1e-4)}(e,i),i.envMap&&(e.envMapIntensity.value=i.envMapIntensity)):i.isMeshStandardMaterial?(r(e,i),function(e,t){e.metalness.value=t.metalness,t.metalnessMap&&(e.metalnessMap.value=t.metalnessMap,n(t.metalnessMap,e.metalnessMapTransform)),e.roughness.value=t.roughness,t.roughnessMap&&(e.roughnessMap.value=t.roughnessMap,n(t.roughnessMap,e.roughnessMapTransform)),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)}(e,i),i.isMeshPhysicalMaterial&&function(e,t,r){e.ior.value=t.ior,t.diffuseRoughness>0&&(e.diffuseRoughness.value=t.diffuseRoughness,t.diffuseRoughnessMap&&(e.diffuseRoughnessMap.value=t.diffuseRoughnessMap,n(t.diffuseRoughnessMap,e.diffuseRoughnessMapTransform))),t.sheen>0&&(e.sheenColor.value.copy(t.sheenColor).multiplyScalar(t.sheen),e.sheenRoughness.value=t.sheenRoughness,t.sheenColorMap&&(e.sheenColorMap.value=t.sheenColorMap,n(t.sheenColorMap,e.sheenColorMapTransform)),t.sheenRoughnessMap&&(e.sheenRoughnessMap.value=t.sheenRoughnessMap,n(t.sheenRoughnessMap,e.sheenRoughnessMapTransform))),t.clearcoat>0&&(e.clearcoat.value=t.clearcoat,e.clearcoatRoughness.value=t.clearcoatRoughness,t.clearcoatMap&&(e.clearcoatMap.value=t.clearcoatMap,n(t.clearcoatMap,e.clearcoatMapTransform)),t.clearcoatRoughnessMap&&(e.clearcoatRoughnessMap.value=t.clearcoatRoughnessMap,n(t.clearcoatRoughnessMap,e.clearcoatRoughnessMapTransform)),t.clearcoatNormalMap&&(e.clearcoatNormalMap.value=t.clearcoatNormalMap,n(t.clearcoatNormalMap,e.clearcoatNormalMapTransform),e.clearcoatNormalScale.value.copy(t.clearcoatNormalScale),t.side===1&&e.clearcoatNormalScale.value.negate())),t.dispersion>0&&(e.dispersion.value=t.dispersion),t.retroreflectivity>0&&(e.retroreflectivity.value=t.retroreflectivity),t.iridescence>0&&(e.iridescence.value=t.iridescence,e.iridescenceIOR.value=t.iridescenceIOR,e.iridescenceThicknessMinimum.value=t.iridescenceThicknessMinimum,e.iridescenceThicknessMaximum.value=t.iridescenceThicknessMaximum,t.iridescenceMap&&(e.iridescenceMap.value=t.iridescenceMap,n(t.iridescenceMap,e.iridescenceMapTransform)),t.iridescenceThicknessMap&&(e.iridescenceThicknessMap.value=t.iridescenceThicknessMap,n(t.iridescenceThicknessMap,e.iridescenceThicknessMapTransform))),t.transmission>0&&(e.transmission.value=t.transmission,e.transmissionSamplerMap.value=r.texture,e.transmissionSamplerSize.value.set(r.width,r.height),t.transmissionMap&&(e.transmissionMap.value=t.transmissionMap,n(t.transmissionMap,e.transmissionMapTransform)),e.thickness.value=t.thickness,t.thicknessMap&&(e.thicknessMap.value=t.thicknessMap,n(t.thicknessMap,e.thicknessMapTransform)),e.attenuationDistance.value=t.attenuationDistance,e.attenuationColor.value.copy(t.attenuationColor)),t.anisotropy>0&&(e.anisotropyVector.value.set(t.anisotropy*Math.cos(t.anisotropyRotation),t.anisotropy*Math.sin(t.anisotropyRotation)),t.anisotropyMap&&(e.anisotropyMap.value=t.anisotropyMap,n(t.anisotropyMap,e.anisotropyMapTransform))),e.specularIntensity.value=t.specularIntensity,e.specularColor.value.copy(t.specularColor),t.specularColorMap&&(e.specularColorMap.value=t.specularColorMap,n(t.specularColorMap,e.specularColorMapTransform)),t.specularIntensityMap&&(e.specularIntensityMap.value=t.specularIntensityMap,n(t.specularIntensityMap,e.specularIntensityMapTransform))}(e,i,s)):i.isMeshMatcapMaterial?(r(e,i),function(e,t){t.matcap&&(e.matcap.value=t.matcap)}(e,i)):i.isMeshDepthMaterial?r(e,i):i.isMeshDistanceMaterial?(r(e,i),function(e,n){let r=t.get(n).light;e.referencePosition.value.setFromMatrixPosition(r.matrixWorld),e.nearDistance.value=r.shadow.camera.near,e.farDistance.value=r.shadow.camera.far}(e,i)):i.isMeshNormalMaterial?r(e,i):i.isLineBasicMaterial?(function(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform))}(e,i),i.isLineDashedMaterial&&function(e,t){e.dashSize.value=t.dashSize,e.totalSize.value=t.dashSize+t.gapSize,e.scale.value=t.scale}(e,i)):i.isPointsMaterial?function(e,t,r,i){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.size.value=t.size*r,e.scale.value=i*.5,t.map&&(e.map.value=t.map,n(t.map,e.uvTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}(e,i,a,o):i.isSpriteMaterial?function(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.rotation.value=t.rotation,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}(e,i):i.isShadowMaterial?(e.color.value.copy(i.color),e.opacity.value=i.opacity):i.isShaderMaterial&&(i.uniformsNeedUpdate=!1)}}}function l0(e,t,n,r){let i={},a={};function o(t,n,r,i){if(function(e,t,n,r){let i=e.value,a=t+`_`+n;if(Array.isArray(i)){r[a]===void 0&&(r[a]=[]);let e=r[a],t=!1;for(let n=0;n<i.length;n++)c(i[n],e,n)===!0&&(t=!0);return t}return c(i,r,a)}(t,n,r,i)===!0){let n=t.__offset,r=t.value;if(Array.isArray(r)){let e=0;for(let n=0;n<r.length;n++){let i=r[n],a=l(i,!0);s(i,t.__data,e),e+=a.storage/Float32Array.BYTES_PER_ELEMENT}}else s(r,t.__data,0);e.bufferSubData(e.UNIFORM_BUFFER,n,t.__data)}}function s(e,t,n){typeof e==`number`||typeof e==`boolean`?t[n]=e:e.isMatrix3?(t[n]=e.elements[0],t[n+1]=e.elements[1],t[n+2]=e.elements[2],t[n+3]=0,t[n+4]=e.elements[3],t[n+5]=e.elements[4],t[n+6]=e.elements[5],t[n+7]=0,t[n+8]=e.elements[6],t[n+9]=e.elements[7],t[n+10]=e.elements[8],t[n+11]=0):ArrayBuffer.isView(e)?t.set(e.subarray(0,t.length-n),n):e.toArray(t,n)}function c(e,t,n){if(t[n]===void 0)return t[n]=typeof e==`number`||typeof e==`boolean`?e:ArrayBuffer.isView(e)?e.slice():e.clone(),!0;{let r=t[n];if(typeof e==`number`||typeof e==`boolean`){if(r!==e)return t[n]=e,!0}else if(ArrayBuffer.isView(e))return!0;else if(r.equals(e)===!1)return r.copy(e),!0}return!1}function l(e,t){let n={boundary:0,storage:0};return typeof e==`number`||typeof e==`boolean`?(n.boundary=4,n.storage=4):e.isVector2?(n.boundary=8,n.storage=8):e.isVector3||e.isColor?(n.boundary=16,n.storage=12):e.isVector4?(n.boundary=16,n.storage=16):e.isMatrix3?(n.boundary=16,n.storage=48):e.isMatrix4?(n.boundary=16,n.storage=64):e.isTexture?B(`WebGLRenderer: Texture samplers can not be part of an uniforms group.`):ArrayBuffer.isView(e)?(n.boundary=16,n.storage=e.byteLength):B(`WebGLRenderer: Unsupported uniform value type.`,e),t===!0&&(n.boundary=16,n.storage=Math.ceil(n.storage/16)*16),n}function u(t){let n=t.target;n.removeEventListener(`dispose`,u),e.deleteBuffer(i[n.id]),delete i[n.id],delete a[n.id]}return{bind:function(e,t){let n=t.program;r.uniformBlockBinding(e,n,i[e.id])},update:function(n,s){let c=i[n.id];c===void 0&&(function(e){let t=e.uniforms,n=0;for(let e=0,r=t.length;e<r;e++){let r=Array.isArray(t[e])?t[e]:[t[e]];for(let i=0,a=r.length;i<a;i++){let a=r[i],o=Array.isArray(a.value)?a.value:[a.value],s=Array.isArray(t[e])||Array.isArray(a.value),c=n;for(let e=0,t=o.length;e<t;e++){let t=l(o[e],s),r=n%16,i=r%t.boundary,a=r+i;n+=i,a!==0&&16-a<t.storage&&(n+=16-a),e===0&&(c=n),n+=t.storage}a.__data=new(a.type===`int`?Int32Array:a.type===`uint`?Uint32Array:Float32Array)((n-c)/Float32Array.BYTES_PER_ELEMENT),a.__offset=c}}let r=n%16;return r>0&&(n+=16-r),e.__size=n,e.__cache={},this}(n),c=function(t){let n=e.createBuffer(),r=t.__size,i=t.usage;return e.bindBuffer(e.UNIFORM_BUFFER,n),e.bufferData(e.UNIFORM_BUFFER,r,i),e.bindBuffer(e.UNIFORM_BUFFER,null),n}(n),i[n.id]=c,n.addEventListener(`dispose`,u));let d=s.program;r.updateUBOMapping(n,d);let f=t.render.frame;a[n.id]!==f&&(function(t){let n=i[t.id],r=t.uniforms,a=t.__cache;e.bindBuffer(e.UNIFORM_BUFFER,n);for(let e=0,t=r.length;e<t;e++){let t=r[e];if(Array.isArray(t))for(let n=0,r=t.length;n<r;n++)o(t[n],e,n,a);else o(t,e,0,a)}e.bindBuffer(e.UNIFORM_BUFFER,null)}(n),a[n.id]=f)},dispose:function(){for(let t in i)e.deleteBuffer(i[t]);i={},a={}}}}var u0=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),d0=null,f0=class{constructor(e={}){let{canvas:t=function(){let e=en(`canvas`);return e.style.display=`block`,e}(),context:n=null,depth:r=!0,stencil:i=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:s=!0,preserveDrawingBuffer:c=!1,powerPreference:l=`default`,failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:f=!1,outputBufferType:p=y}=e;this.isWebGLRenderer=!0;let m;if(n!==null){if(typeof WebGLRenderingContext<`u`&&n instanceof WebGLRenderingContext)throw Error(`THREE.WebGLRenderer: WebGL 1 is not supported since r163.`);m=n.getContextAttributes().alpha}else m=a;let h=p,_=new Set([ae,ie,ne]),b=new Set([y,w,S,k,D,O]),x=new Uint32Array(4),C=new Int32Array(4),T={textures:[],min:[],max:[],resolution:[],intensity:[]},A=null,j=null,M=[],N=[],ee=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=0,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let P=this,te=!1,F=null,oe=null,se=null,ce=null;this._outputColorSpace=bt;let le=0,ue=0,de=null,fe=-1,pe=null,me=new lr,he=new lr,ge=null,_e=new J(0),ve=0,ye=t.width,be=t.height,xe=1,Se=null,Ce=null,we=new lr(0,0,ye,be),Te=new lr(0,0,ye,be),Ee=!1,et=new il,tt=new ol,nt=!1,rt=!1,it=new q,at=new W,ot=new lr,st={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},ct=!1;function lt(){return de===null?xe:1}let I=n;function ut(e,n){return t.getContext(e,n)}let dt,ft,L,pt,R,z,mt,ht,gt,_t,vt,yt,xt,St,Ct,wt,Tt,tn,rn,an,on,sn,cn;try{let e={alpha:!0,depth:r,stencil:i,antialias:o,premultipliedAlpha:s,preserveDrawingBuffer:c,powerPreference:l,failIfMajorPerformanceCaveat:u};if(`setAttribute`in t&&t.setAttribute(`data-engine`,`three.js r188`),t.addEventListener(`webglcontextlost`,dn,!1),t.addEventListener(`webglcontextrestored`,fn,!1),t.addEventListener(`webglcontextcreationerror`,H,!1),I===null){let t=`webgl2`;if((I=ut(t,e))===null)throw ut(t)?Error(`THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.`):Error(`THREE.WebGLRenderer: Error creating WebGL context.`)}ln()}catch(e){throw t.removeEventListener(`webglcontextlost`,dn,!1),t.removeEventListener(`webglcontextrestored`,fn,!1),t.removeEventListener(`webglcontextcreationerror`,H,!1),V(`WebGLRenderer: `+e.message),e}function ln(){dt=new xm(I),dt.init(),on=new t0(I,dt),ft=new lm(I,dt,e,on),L=new E1(I,dt),ft.reversedDepthBuffer&&f&&L.buffers.depth.setReversed(!0),oe=I.createFramebuffer(),se=I.createFramebuffer(),ce=I.createFramebuffer(),pt=new wm(I),R=new s1,z=new e0(I,dt,L,R,ft,on,pt),mt=new bm(P),ht=new vp(I),sn=new sm(I,ht),gt=new Sm(I,ht,pt,sn),_t=new Em(I,gt,ht,sn,pt),tn=new Tm(I,ft,z),Ct=new um(R),vt=new o1(P,mt,dt,ft,sn,Ct),yt=new c0(P,R),xt=new d1,St=new _1(dt),Tt=new om(P,mt,L,_t,m,s),wt=new T1(P,_t,ft),cn=new l0(I,pt,ft,L),rn=new cm(I,dt,pt),an=new Cm(I,dt,pt),pt.programs=vt.programs,P.capabilities=ft,P.extensions=dt,P.properties=R,P.renderLists=xt,P.shadowMap=wt,P.state=L,P.info=pt}h!==1009&&(ee=new th(h,t.width,t.height,o,r,i));let un=new a0(P,I);function dn(e){e.preventDefault(),nn(`WebGLRenderer: Context Lost.`),te=!0}function fn(){nn(`WebGLRenderer: Context Restored.`),te=!1;let e=pt.autoReset,t=wt.enabled,n=wt.autoUpdate,r=wt.needsUpdate,i=wt.type;ln(),pt.autoReset=e,wt.enabled=t,wt.autoUpdate=n,wt.needsUpdate=r,wt.type=i}function H(e){V(`WebGLRenderer: A WebGL context could not be created. Reason: `,e.statusMessage)}function pn(e){let t=e.target;t.removeEventListener(`dispose`,pn),function(e){(function(e){let t=R.get(e).programs;t!==void 0&&(t.forEach(function(e){vt.releaseProgram(e)}),e.isShaderMaterial||e.isNodeMaterial)&&vt.releaseShaderCache(e)})(e),R.remove(e)}(t)}function mn(e,t,n,r){F!==null&&e.isNodeMaterial&&F.setObject(r,e),nt===!0&&Ct.setState(e,n,!1),e.transparent===!0&&e.side===2&&e.forceSinglePass===!1?(e.side=1,e.needsUpdate=!0,Cn(e,t,r),e.side=0,e.needsUpdate=!0,Cn(e,t,r),e.side=2):Cn(e,t,r)}this.xr=un,this.getContext=function(){return I},this.getContextAttributes=function(){return I.getContextAttributes()},this.forceContextLoss=function(){let e=dt.get(`WEBGL_lose_context`);e&&e.loseContext()},this.forceContextRestore=function(){let e=dt.get(`WEBGL_lose_context`);e&&e.restoreContext()},this.getPixelRatio=function(){return xe},this.setPixelRatio=function(e){e!==void 0&&e!==xe&&(xe=e,this.setSize(ye,be,!1))},this.getSize=function(e){return e.set(ye,be)},this.setSize=function(e,n,r=!0){un.isPresenting?B(`WebGLRenderer: Can't change size while VR device is presenting.`):(ye=e,be=n,t.width=Math.floor(e*xe),t.height=Math.floor(n*xe),r===!0&&(t.style.width=e+`px`,t.style.height=n+`px`),ee!==null&&ee.setSize(t.width,t.height),this.setViewport(0,0,e,n))},this.getDrawingBufferSize=function(e){return e.set(ye*xe,be*xe).floor()},this.setDrawingBufferSize=function(e,n,r){ye=e,be=n,xe=r,t.width=Math.floor(e*r),t.height=Math.floor(n*r),ee!==null&&ee.setSize(t.width,t.height),this.setViewport(0,0,e,n)},this.setEffects=function(e){if(h===1009)V(`WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.`);else{if(e){for(let t=0;t<e.length;t++)if(e[t].isOutputPass===!0){B(`WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.`);break}}ee.setEffects(e||[])}},this.getCurrentViewport=function(e){return e.copy(me)},this.getViewport=function(e){return e.copy(we)},this.setViewport=function(e,t,n,r){e.isVector4?we.set(e.x,e.y,e.z,e.w):we.set(e,t,n,r),L.viewport(me.copy(we).multiplyScalar(lt()).round())},this.getScissor=function(e){return e.copy(Te)},this.setScissor=function(e,t,n,r){e.isVector4?Te.set(e.x,e.y,e.z,e.w):Te.set(e,t,n,r),L.scissor(he.copy(Te).multiplyScalar(lt()).round())},this.getScissorTest=function(){return Ee},this.setScissorTest=function(e){L.setScissorTest(Ee=e)},this.setOpaqueSort=function(e){Se=e},this.setTransparentSort=function(e){Ce=e},this.getClearColor=function(e){return e.copy(Tt.getClearColor())},this.setClearColor=function(){Tt.setClearColor(...arguments)},this.getClearAlpha=function(){return Tt.getClearAlpha()},this.setClearAlpha=function(){Tt.setClearAlpha(...arguments)},this.clear=function(e=!0,t=!0,n=!0){let r=0;if(e){let e=!1;if(de!==null){let t=de.texture.format;e=_.has(t)}if(e){let e=de.texture.type,t=b.has(e),n=Tt.getClearColor(),r=Tt.getClearAlpha(),i=n.r,a=n.g,o=n.b;t?(x[0]=i,x[1]=a,x[2]=o,x[3]=r,I.clearBufferuiv(I.COLOR,0,x)):(C[0]=i,C[1]=a,C[2]=o,C[3]=r,I.clearBufferiv(I.COLOR,0,C))}else r|=I.COLOR_BUFFER_BIT}t&&(r|=I.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),n&&(r|=I.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(0xffffffff)),r!==0&&I.clear(r)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(e){e.setRenderer(this),F=e},this.dispose=function(){t.removeEventListener(`webglcontextlost`,dn,!1),t.removeEventListener(`webglcontextrestored`,fn,!1),t.removeEventListener(`webglcontextcreationerror`,H,!1),ee!==null&&ee.dispose(),Tt.dispose(),xt.dispose(),St.dispose(),z.dispose(),R.dispose(),mt.dispose(),_t.dispose(),gt.dispose(),sn.dispose(),cn.dispose(),vt.dispose(),un.dispose(),un.removeEventListener(`sessionstart`,gn),un.removeEventListener(`sessionend`,_n),vn.stop()},this.renderBufferDirect=function(e,t,n,r,i,a){t===null&&(t=st);let o=i.isMesh&&i.matrixWorld.determinantAffine()<0,s=function(e,t,n,r,i){t.isScene!==!0&&(t=st),z.resetTextureUnits();let a=t.fog,o=r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial?t.environment:null,s=de===null?P.outputColorSpace:de.isXRRenderTarget===!0?de.texture.colorSpace:K.workingColorSpace,c=r.isMeshStandardMaterial||r.isMeshLambertMaterial&&!r.envMap||r.isMeshPhongMaterial&&!r.envMap,l=mt.get(r.envMap||o,c),u=r.vertexColors===!0&&!!n.attributes.color&&n.attributes.color.itemSize===4,f=!!n.attributes.tangent&&(!!r.normalMap||r.anisotropy>0),p=!!n.morphAttributes.position,m=!!n.morphAttributes.normal,h=!!n.morphAttributes.color,_=0;r.toneMapped&&(de===null||de.isXRRenderTarget===!0)&&(_=P.toneMapping);let v=n.morphAttributes.position||n.morphAttributes.normal||n.morphAttributes.color,y=v===void 0?0:v.length,b=R.get(r),x=j.state.lights;if(nt===!0&&(rt===!0||e!==pe)){let t=e===pe&&r.id===fe;Ct.setState(r,e,t)}let S=!1,C=!1;r.version===b.__version?b.needsLights&&b.lightsStateVersion!==x.state.version||i.isBatchedMesh&&b.batching===!1||!i.isBatchedMesh&&b.batching===!0||i.isBatchedMesh&&b.batchingColor===!0&&i._colorsTexture===null||i.isBatchedMesh&&b.batchingColor===!1&&i._colorsTexture!==null||i.isInstancedMesh&&b.instancing===!1||!i.isInstancedMesh&&b.instancing===!0||i.isSkinnedMesh&&b.skinning===!1||!i.isSkinnedMesh&&b.skinning===!0||i.isInstancedMesh&&b.instancingColor===!0&&i.instanceColor===null||i.isInstancedMesh&&b.instancingColor===!1&&i.instanceColor!==null||i.isInstancedMesh&&b.instancingMorph===!0&&i.morphTexture===null||i.isInstancedMesh&&b.instancingMorph===!1&&i.morphTexture!==null?S=!0:b.envMap===l?r.fog===!0&&b.fog!==a||b.numClippingPlanes!==void 0&&(b.numClippingPlanes!==Ct.numPlanes||b.numIntersection!==Ct.numIntersection)?S=!0:b.vertexAlphas===u&&b.vertexTangents===f&&b.morphTargets===p&&b.morphNormals===m&&b.morphColors===h&&b.morphTargetsCount===y&&b.numLightProbeGrids===G(j.state.lightProbeGridArray)?(b.outputColorSpace!==s||b.toneMapping!==_)&&(C=!0):S=!0:S=!0:(S=!0,b.__version=r.version);let w=b.currentProgram;(S===!0||C===!0)&&(w=C===!0?function(e,t,n,r,i){let a=R.get(e),o=a.currentProgram.id+`,`+r+`,`+i,s=a.programVariants.get(o);return s===void 0?(s=Cn(e,t,n),a.programVariants.set(o,s)):(a.currentProgram=s,a.uniformsList=null,a.outputColorSpace=r,a.toneMapping=i),s}(r,t,i,s,_):Cn(r,t,i),F&&r.isNodeMaterial&&F.onUpdateProgram(r,w,b));let D=!1,O=!1,k=!1,A=w.getUniforms(),M=b.uniforms;if(L.useProgram(w.program)&&(k=O=D=!0),r.id!==fe&&(fe=r.id,O=!0),D||pe!==e){L.buffers.depth.getReversed()&&e.reversedDepth!==!0&&(e._reversedDepth=!0,e.updateProjectionMatrix()),A.setValue(I,`projectionMatrix`,e.projectionMatrix),A.setValue(I,`viewMatrix`,e.matrixWorldInverse);let t=A.map.cameraPosition;t!==void 0&&t.setValue(I,at.setFromMatrixPosition(e.matrixWorld)),ft.logarithmicDepthBuffer&&A.setValue(I,`logDepthBufFC`,2/(Math.log(e.far+1)/Math.LN2)),(r.isMeshPhongMaterial||r.isMeshToonMaterial||r.isMeshLambertMaterial||r.isMeshBasicMaterial||r.isMeshStandardMaterial||r.isShaderMaterial)&&A.setValue(I,`isOrthographic`,e.isOrthographicCamera===!0),pe!==e&&(pe=e,k=O=!0)}if(b.needsLights&&(x.state.sunShadowMap.length>0&&A.setValue(I,`sunShadowMap`,x.state.sunShadowMap,z),x.state.directionalShadowMap.length>0&&A.setValue(I,`directionalShadowMap`,x.state.directionalShadowMap,z),x.state.spotShadowMap.length>0&&A.setValue(I,`spotShadowMap`,x.state.spotShadowMap,z),x.state.pointShadowMap.length>0&&A.setValue(I,`pointShadowMap`,x.state.pointShadowMap,z)),i.isSkinnedMesh){A.setOptional(I,i,`bindMatrix`),A.setOptional(I,i,`bindMatrixInverse`);let e=i.skeleton;e&&(e.boneTexture===null&&e.computeBoneTexture(),A.setValue(I,`boneTexture`,e.boneTexture,z))}i.isBatchedMesh&&(A.setOptional(I,i,`batchingTexture`),A.setValue(I,`batchingTexture`,i._matricesTexture,z),A.setOptional(I,i,`batchingIdTexture`),A.setValue(I,`batchingIdTexture`,i._indirectTexture,z),A.setOptional(I,i,`batchingColorTexture`),i._colorsTexture!==null&&A.setValue(I,`batchingColorTexture`,i._colorsTexture,z));let N=n.morphAttributes;if((N.position!==void 0||N.normal!==void 0||N.color!==void 0)&&tn.update(i,n,w),(O||b.receiveShadow!==i.receiveShadow)&&(b.receiveShadow=i.receiveShadow,A.setValue(I,`receiveShadow`,i.receiveShadow)),(r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial)&&r.envMap===null&&t.environment!==null&&(M.envMapIntensity.value=t.environmentIntensity),M.dfgLUT!==void 0&&(M.dfgLUT.value=(d0===null&&(d0=new hc(u0,16,16,re,E),d0.name=`DFG_LUT`,d0.minFilter=g,d0.magFilter=g,d0.wrapS=d,d0.wrapT=d,d0.generateMipmaps=!1,d0.needsUpdate=!0),d0)),O){if(A.setValue(I,`toneMappingExposure`,P.toneMappingExposure),b.needsLights&&function(e,t){e.ambientLightColor.needsUpdate=t,e.sunLights.needsUpdate=t,e.sunLightShadows.needsUpdate=t,e.directionalLights.needsUpdate=t,e.directionalLightShadows.needsUpdate=t,e.pointLights.needsUpdate=t,e.pointLightShadows.needsUpdate=t,e.spotLights.needsUpdate=t,e.spotLightShadows.needsUpdate=t,e.rectAreaLights.needsUpdate=t,e.hemisphereLights.needsUpdate=t}(M,k),a&&r.fog===!0&&yt.refreshFogUniforms(M,a),yt.refreshMaterialUniforms(M,r,xe,be,j.state.transmissionRenderTarget[e.id]),b.needsLights&&b.numLightProbeGrids>0){let e=T,t=0;for(let n of j.state.lightProbeGridArray)n.texture!==null&&(e.textures[t]=n.texture,e.min[t]=n.boundingBox.min,e.max[t]=n.boundingBox.max,e.resolution[t]=n.resolution,e.intensity[t]=n.intensity,t++);for(let n in e)e[n].length=t;M.probesSH.value=e.textures,M.probesMin.value=e.min,M.probesMax.value=e.max,M.probesResolution.value=e.resolution,M.probesIntensity.value=e.intensity}c_.upload(I,wn(b),M,z)}if(r.isShaderMaterial&&r.uniformsNeedUpdate===!0&&(c_.upload(I,wn(b),M,z),r.uniformsNeedUpdate=!1),r.isSpriteMaterial&&A.setValue(I,`center`,i.center),A.setValue(I,`modelViewMatrix`,i.modelViewMatrix),A.setValue(I,`normalMatrix`,i.normalMatrix),A.setValue(I,`modelMatrix`,i.matrixWorld),r.uniformsGroups!==void 0){let e=r.uniformsGroups;for(let t=0,n=e.length;t<n;t++){let n=e[t];cn.update(n,w),cn.bind(n,w)}}return w}(e,t,n,r,i);L.setMaterial(r,o);let c=n.index,l=1;if(r.wireframe===!0){if((c=gt.getWireframeAttribute(n))===void 0)return;l=2}let u=n.drawRange,f=n.attributes.position,p=u.start*l,m=(u.start+u.count)*l;a!==null&&(p=Math.max(p,a.start*l),m=Math.min(m,(a.start+a.count)*l)),c===null?f!=null&&(p=Math.max(p,0),m=Math.min(m,f.count)):(p=Math.max(p,0),m=Math.min(m,c.count));let h=m-p;if(h<0||h===1/0)return;sn.setup(i,r,s,n,c);let _,v=rn;if(c!==null&&(_=ht.get(c),(v=an).setIndex(_)),i.isMesh)r.wireframe===!0?(L.setLineWidth(r.wireframeLinewidth*lt()),v.setMode(I.LINES)):v.setMode(I.TRIANGLES);else if(i.isLine){let e=r.linewidth;e===void 0&&(e=1),L.setLineWidth(e*lt()),i.isLineSegments?v.setMode(I.LINES):i.isLineLoop?v.setMode(I.LINE_LOOP):v.setMode(I.LINE_STRIP)}else i.isPoints?v.setMode(I.POINTS):i.isSprite&&v.setMode(I.TRIANGLES);if(i.isBatchedMesh){if(dt.get(`WEBGL_multi_draw`))v.renderMultiDraw(i._multiDrawStarts,i._multiDrawCounts,i._multiDrawCount);else{let e=i._multiDrawStarts,t=i._multiDrawCounts,n=i._multiDrawCount,a=c?ht.get(c).bytesPerElement:1,o=R.get(r).currentProgram.getUniforms();for(let r=0;r<n;r++)o.setValue(I,`_gl_DrawID`,r),v.render(e[r]/a,t[r])}}else if(i.isInstancedMesh)v.renderInstances(p,h,i.count);else if(n.isInstancedBufferGeometry){let e=n._maxInstanceCount===void 0?1/0:n._maxInstanceCount,t=Math.min(n.instanceCount,e);v.renderInstances(p,h,t)}else v.render(p,h)},this.compile=function(e,t,n=null){n===null&&(n=e),F!==null&&F.renderStart(e,t,n),j=St.get(n),j.init(t),N.push(j),n.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(j.pushLight(e),e.castShadow&&j.pushShadow(e))}),e!==n&&e.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(j.pushLight(e),e.castShadow&&j.pushShadow(e))}),j.setupLights(),F!==null&&F.updateLights(j.state.lightsArray),rt=this.localClippingEnabled,(nt=Ct.init(this.clippingPlanes,rt))===!0&&Ct.setGlobalState(this.clippingPlanes,t),F!==null&&wt.render(j.state.shadowsArray,n,t);let r=new Set;return e.traverse(function(e){if(!(e.isMesh||e.isPoints||e.isLine||e.isSprite))return;let i=e.material;if(i){if(Array.isArray(i))for(let a=0;a<i.length;a++){let o=i[a];mn(o,n,t,e),r.add(o)}else mn(i,n,t,e),r.add(i)}}),j=N.pop(),F!==null&&F.renderEnd(),r},this.compileAsync=function(e,t,n=null){let r=this.compile(e,t,n);return new Promise(t=>{function n(){r.forEach(function(e){let t=R.get(e).currentProgram;(t===void 0||t.isReady())&&r.delete(e)}),r.size===0?t(e):setTimeout(n,10)}dt.get(`KHR_parallel_shader_compile`)===null?setTimeout(n,10):n()})};let hn=null;function gn(){vn.stop()}function _n(){vn.start()}let vn=new _p;function yn(e,t,n,r){if(e.visible===!1)return;if(e.layers.test(t.layers)){if(e.isGroup)n=e.renderOrder;else if(e.isLOD)e.autoUpdate===!0&&e.update(t);else if(e.isLight)j.pushLight(e),e.castShadow&&j.pushShadow(e);else if(e.isSprite){let i=t.isArrayCamera?tt:et;if(!e.frustumCulled||e.intersectsFrustum(i)){r&&ot.setFromMatrixPosition(e.matrixWorld).applyMatrix4(it);let i=_t.update(e),a=e.material;a.visible&&A.push(e,i,a,n,ot.z,null,t)}}else if(e.isMesh||e.isLine||e.isPoints){let i=t.isArrayCamera?tt:et;if(!e.frustumCulled||e.intersectsFrustum(i)){let i=_t.update(e),a=e.material;if(r&&(e.boundingSphere===void 0?(i.boundingSphere===null&&i.computeBoundingSphere(),ot.copy(i.boundingSphere.center)):(e.boundingSphere===null&&e.computeBoundingSphere(),ot.copy(e.boundingSphere.center)),ot.applyMatrix4(e.matrixWorld).applyMatrix4(it)),Array.isArray(a)){let r=i.groups;for(let o=0,s=r.length;o<s;o++){let s=r[o],c=a[s.materialIndex];c&&c.visible&&A.push(e,i,c,n,ot.z,s,t)}}else a.visible&&A.push(e,i,a,n,ot.z,null,t)}}}let i=e.children;for(let e=0,a=i.length;e<a;e++)yn(i[e],t,n,r)}function U(e,t,n,r){let{opaque:i,transmissive:a,transparent:o}=e;j.setupLightsView(n),nt===!0&&Ct.setGlobalState(P.clippingPlanes,n),r&&L.viewport(me.copy(r)),i.length>0&&xn(i,t,n),a.length>0&&xn(a,t,n),o.length>0&&xn(o,t,n),L.buffers.depth.setTest(!0),L.buffers.depth.setMask(!0),L.buffers.color.setMask(!0),L.setPolygonOffset(!1)}function bn(e,t,n,r){if((n.isScene===!0?n.overrideMaterial:null)!==null)return;if(j.state.transmissionRenderTarget[r.id]===void 0){let e=dt.has(`EXT_color_buffer_half_float`)||dt.has(`EXT_color_buffer_float`);j.state.transmissionRenderTarget[r.id]=new dr(1,1,{generateMipmaps:!0,type:e?E:y,minFilter:v,samples:Math.max(4,ft.samples),stencilBuffer:i,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:K.workingColorSpace})}let a=j.state.transmissionRenderTarget[r.id],o=r.viewport||me;a.setSize(o.z*P.transmissionResolutionScale,o.w*P.transmissionResolutionScale);let s=P.getRenderTarget(),c=P.getActiveCubeFace(),l=P.getActiveMipmapLevel();P.setRenderTarget(a),P.getClearColor(_e),(ve=P.getClearAlpha())<1&&P.setClearColor(0xffffff,.5),P.clear(),ct&&Tt.render(n);let u=P.toneMapping;P.toneMapping=0;let d=r.viewport;if(r.viewport!==void 0&&(r.viewport=void 0),j.setupLightsView(r),nt===!0&&Ct.setGlobalState(P.clippingPlanes,r),xn(e,n,r),z.updateMultisampleRenderTarget(a),z.updateRenderTargetMipmap(a),dt.has(`WEBGL_multisampled_render_to_texture`)===!1){let e=!1;for(let i=0,a=t.length;i<a;i++){let{object:a,geometry:o,material:s,group:c}=t[i];if(s.side===2&&a.layers.test(r.layers)){let t=s.side;s.side=1,s.needsUpdate=!0,Sn(a,n,r,o,s,c),s.side=t,s.needsUpdate=!0,e=!0}}e===!0&&(z.updateMultisampleRenderTarget(a),z.updateRenderTargetMipmap(a))}P.setRenderTarget(s,c,l),P.setClearColor(_e,ve),d!==void 0&&(r.viewport=d),P.toneMapping=u}function xn(e,t,n){let r=t.isScene===!0?t.overrideMaterial:null;for(let i=0,a=e.length;i<a;i++){let a=e[i],{object:o,geometry:s,group:c}=a,l=a.material;l.allowOverride===!0&&r!==null&&(l=r),o.layers.test(n.layers)&&Sn(o,t,n,s,l,c)}}function Sn(e,t,n,r,i,a){F!==null&&i.isNodeMaterial&&F.setObject(e,i),e.onBeforeRender(P,t,n,r,i,a),e.modelViewMatrix.multiplyMatrices(n.matrixWorldInverse,e.matrixWorld),e.normalMatrix.getNormalMatrix(e.modelViewMatrix),i.onBeforeRender(P,t,n,r,e,a),i.transparent===!0&&i.side===2&&i.forceSinglePass===!1?(i.side=1,i.needsUpdate=!0,P.renderBufferDirect(n,t,r,i,e,a),i.side=0,i.needsUpdate=!0,P.renderBufferDirect(n,t,r,i,e,a),i.side=2):P.renderBufferDirect(n,t,r,i,e,a),e.onAfterRender(P,t,n,r,i,a)}function G(e){let t=0;for(let n of e)n.texture!==null&&t++;return t}function Cn(e,t,n){t.isScene!==!0&&(t=st);let r=R.get(e),i=j.state.lights,a=j.state.shadowsArray,o=i.state.version,s=vt.getParameters(e,i.state,a,t,n,j.state.lightProbeGridArray),c=vt.getProgramCacheKey(s),l=r.programs;r.environment=e.isMeshStandardMaterial||e.isMeshLambertMaterial||e.isMeshPhongMaterial?t.environment:null,r.fog=t.fog;let u=e.isMeshStandardMaterial||e.isMeshLambertMaterial&&!e.envMap||e.isMeshPhongMaterial&&!e.envMap;r.envMap=mt.get(e.envMap||r.environment,u),r.envMapRotation=r.environment!==null&&e.envMap===null?t.environmentRotation:e.envMapRotation,l===void 0&&(e.addEventListener(`dispose`,pn),l=new Map,r.programs=l,r.programVariants=new Map);let d=l.get(c);if(d!==void 0){if(r.currentProgram===d&&r.lightsStateVersion===o)return Tn(e,s),d}else s.uniforms=vt.getUniforms(e),F!==null&&e.isNodeMaterial&&F.build(e,n,s),e.onBeforeCompile(s,P),d=vt.acquireProgram(s,c),l.set(c,d),r.uniforms=s.uniforms;let f=r.uniforms;return(!e.isShaderMaterial&&!e.isRawShaderMaterial||e.clipping===!0)&&(f.clippingPlanes=Ct.uniform),Tn(e,s),r.needsLights=e.isMeshLambertMaterial||e.isMeshToonMaterial||e.isMeshPhongMaterial||e.isMeshStandardMaterial||e.isShadowMaterial||e.isShaderMaterial&&e.lights===!0,r.lightsStateVersion=o,r.needsLights&&(f.ambientLightColor.value=i.state.ambient,f.sunLights.value=i.state.sun,f.sunLightShadows.value=i.state.sunShadow,f.directionalLights.value=i.state.directional,f.directionalLightShadows.value=i.state.directionalShadow,f.spotLights.value=i.state.spot,f.spotLightShadows.value=i.state.spotShadow,f.rectAreaLights.value=i.state.rectArea,f.ltc_1.value=i.state.rectAreaLTC1,f.ltc_2.value=i.state.rectAreaLTC2,f.pointLights.value=i.state.point,f.pointLightShadows.value=i.state.pointShadow,f.hemisphereLights.value=i.state.hemi,f.sunShadowMatrix.value=i.state.sunShadowMatrix,f.sunShadowCascade.value=i.state.sunShadowCascade,f.directionalShadowMatrix.value=i.state.directionalShadowMatrix,f.spotLightMatrix.value=i.state.spotLightMatrix,f.spotLightMap.value=i.state.spotLightMap,f.pointShadowMatrix.value=i.state.pointShadowMatrix),r.numLightProbeGrids=G(j.state.lightProbeGridArray),r.currentProgram=d,r.uniformsList=null,d}function wn(e){if(e.uniformsList===null){let t=e.currentProgram.getUniforms();e.uniformsList=c_.seqWithValue(t.seq,e.uniforms)}return e.uniformsList}function Tn(e,t){let n=R.get(e);n.outputColorSpace=t.outputColorSpace,n.batching=t.batching,n.batchingColor=t.batchingColor,n.instancing=t.instancing,n.instancingColor=t.instancingColor,n.instancingMorph=t.instancingMorph,n.skinning=t.skinning,n.morphTargets=t.morphTargets,n.morphNormals=t.morphNormals,n.morphColors=t.morphColors,n.morphTargetsCount=t.morphTargetsCount,n.numClippingPlanes=t.numClippingPlanes,n.numIntersection=t.numClipIntersection,n.vertexAlphas=t.vertexAlphas,n.vertexTangents=t.vertexTangents,n.toneMapping=t.toneMapping}function En(e){let t=R.get(e);return(t.__readFormat!==e.format||t.__readType!==e.type)&&(t.__readFormat=e.format,t.__readType=e.type,t.__formatReadable=ft.textureFormatReadable(e.format),t.__typeReadable=ft.textureTypeReadable(e.type)),t}vn.setAnimationLoop(function(e){hn&&hn(e)}),typeof self<`u`&&vn.setContext(self),this.setAnimationLoop=function(e){hn=e,un.setAnimationLoop(e),e===null?vn.stop():vn.start()},un.addEventListener(`sessionstart`,gn),un.addEventListener(`sessionend`,_n),this.render=function(e,t){if(t!==void 0&&t.isCamera!==!0){V(`WebGLRenderer.render: camera is not an instance of THREE.Camera.`);return}if(te===!0)return;F!==null&&F.renderStart(e,t);let n=un.enabled===!0&&un.isPresenting===!0,r=ee!==null&&(de===null||n)&&ee.begin(P,de);if(e.matrixWorldAutoUpdate===!0&&e.updateMatrixWorld(),t.parent===null&&t.matrixWorldAutoUpdate===!0&&t.updateMatrixWorld(),un.enabled===!0&&un.isPresenting===!0&&(ee===null||ee.isCompositing()===!1)&&(un.cameraAutoUpdate===!0&&un.updateCamera(t),t=un.getCamera()),e.isScene===!0&&e.onBeforeRender(P,e,t,de),j=St.get(e,N.length),j.init(t),j.state.textureUnits=z.getTextureUnits(),N.push(j),it.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),t.isArrayCamera?tt.setFromArrayCamera(t):et.setFromProjectionMatrix(it,Et,t.reversedDepth),rt=this.localClippingEnabled,nt=Ct.init(this.clippingPlanes,rt),A=xt.get(e,M.length),A.init(),M.push(A),this.info.render.frame++,un.enabled===!0&&un.isPresenting===!0){let e=P.xr.getDepthSensingMesh();e!==null&&yn(e,t,-1/0,P.sortObjects)}yn(e,t,0,P.sortObjects),A.finish(),F!==null&&F.updateLights(j.state.lightsArray),P.sortObjects===!0&&A.sort(Se,Ce),(ct=un.enabled===!1||un.isPresenting===!1||un.hasDepthSensing()===!1)&&Tt.addToRenderList(A,e),this.info.autoReset===!0&&this.info.reset(),nt===!0&&Ct.beginShadows();let i=j.state.shadowsArray;if(wt.render(i,e,t),nt===!0&&Ct.endShadows(),(r&&ee.hasRenderPass())===!1){let n=A.opaque,r=A.transmissive;if(j.setupLights(),t.isArrayCamera){let i=t.cameras;if(r.length>0)for(let t=0,a=i.length;t<a;t++)bn(n,r,e,i[t]);ct&&Tt.render(e);for(let t=0,n=i.length;t<n;t++){let n=i[t];U(A,e,n,n.viewport)}}else r.length>0&&bn(n,r,e,t),ct&&Tt.render(e),U(A,e,t)}de!==null&&ue===0&&(z.updateMultisampleRenderTarget(de),z.updateRenderTargetMipmap(de)),r&&ee.end(P),e.isScene===!0&&e.onAfterRender(P,e,t),sn.resetDefaultState(),fe=-1,pe=null,N.pop(),N.length>0?(j=N[N.length-1],z.setTextureUnits(j.state.textureUnits),nt===!0&&Ct.setGlobalState(P.clippingPlanes,j.state.camera)):j=null,M.pop(),A=M.length>0?M[M.length-1]:null,F!==null&&F.renderEnd()},this.getActiveCubeFace=function(){return le},this.getActiveMipmapLevel=function(){return ue},this.getRenderTarget=function(){return de},this.setRenderTargetTextures=function(e,t,n){let r=R.get(e);r.__autoAllocateDepthBuffer=e.resolveDepthBuffer===!1,r.__autoAllocateDepthBuffer===!1&&(r.__useRenderToTexture=!1),R.get(e.texture).__webglTexture=t,R.get(e.depthTexture).__webglTexture=r.__autoAllocateDepthBuffer?void 0:n,r.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(e,t){let n=R.get(e);n.__webglFramebuffer=t,n.__useDefaultFramebuffer=t===void 0},this.setRenderTarget=function(e,t=0,n=0){de=e,le=t,ue=n;let r=null,i=!1,a=!1;if(e){let o=R.get(e);if(o.__useDefaultFramebuffer!==void 0){L.bindFramebuffer(I.FRAMEBUFFER,o.__webglFramebuffer),me.copy(e.viewport),he.copy(e.scissor),ge=e.scissorTest,L.viewport(me),L.scissor(he),L.setScissorTest(ge),fe=-1;return}if(o.__webglFramebuffer===void 0)z.setupRenderTarget(e);else if(o.__hasExternalTextures)z.rebindTextures(e,R.get(e.texture).__webglTexture,R.get(e.depthTexture).__webglTexture);else if(e.depthBuffer){let t=e.depthTexture;if(o.__boundDepthTexture!==t){if(t!==null&&R.has(t)&&(e.width!==t.image.width||e.height!==t.image.height))throw Error(`THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.`);z.setupDepthRenderbuffer(e)}}let s=e.texture;(s.isData3DTexture||s.isDataArrayTexture||s.isCompressedArrayTexture)&&(a=!0);let c=R.get(e).__webglFramebuffer;e.isWebGLCubeRenderTarget?(r=Array.isArray(c[t])?c[t][n]:c[t],i=!0):r=e.samples>0&&z.useMultisampledRTT(e)===!1?R.get(e).__webglMultisampledFramebuffer:Array.isArray(c)?c[n]:c,me.copy(e.viewport),he.copy(e.scissor),ge=e.scissorTest}else me.copy(we).multiplyScalar(xe).round(),he.copy(Te).multiplyScalar(xe).round(),ge=Ee;if(n!==0&&(r=oe),L.bindFramebuffer(I.FRAMEBUFFER,r)&&L.drawBuffers(e,r),L.viewport(me),L.scissor(he),L.setScissorTest(ge),i){let r=R.get(e.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_CUBE_MAP_POSITIVE_X+t,r.__webglTexture,n)}else if(a)for(let r=0;r<e.textures.length;r++){let i=R.get(e.textures[r]);I.framebufferTextureLayer(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0+r,i.__webglTexture,n,t)}else if(e!==null&&n!==0){let t=R.get(e.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,t.__webglTexture,n)}fe=-1},this.readRenderTargetPixels=function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget)){V(`WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);return}let c=R.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o]),Array.isArray(c)&&(c=c[0]),c){let o=L.getBoundFramebuffer(I.READ_FRAMEBUFFER);L.bindFramebuffer(I.READ_FRAMEBUFFER,c);try{let o=e.textures[s],c=o.format,l=o.type;e.textures.length>1&&I.readBuffer(I.COLOR_ATTACHMENT0+s);let u=En(o);if(u.__formatReadable===!1){V(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.`);return}if(u.__typeReadable===!1){V(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.`);return}t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i&&I.readPixels(t,n,r,i,on.convert(c),on.convert(l),a)}finally{L.bindFramebuffer(I.READ_FRAMEBUFFER,o)}}},this.readRenderTargetPixelsAsync=async function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget))throw Error(`THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);let c=R.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o]),Array.isArray(c)&&(c=c[0]),c){if(t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i){let o=L.getBoundFramebuffer(I.READ_FRAMEBUFFER);L.bindFramebuffer(I.READ_FRAMEBUFFER,c);let l=e.textures[s],u=l.format,d=l.type;e.textures.length>1&&I.readBuffer(I.COLOR_ATTACHMENT0+s);let f=En(l);if(f.__formatReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.`);if(f.__typeReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.`);let p=I.createBuffer();I.bindBuffer(I.PIXEL_PACK_BUFFER,p),I.bufferData(I.PIXEL_PACK_BUFFER,a.byteLength,I.STREAM_READ),I.readPixels(t,n,r,i,on.convert(u),on.convert(d),0),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),L.bindFramebuffer(I.READ_FRAMEBUFFER,o);let m=I.fenceSync(I.SYNC_GPU_COMMANDS_COMPLETE,0);return I.flush(),await function(e,t,n){return new Promise(function(r,i){function a(){switch(e.clientWaitSync(t,e.SYNC_FLUSH_COMMANDS_BIT,0)){case e.WAIT_FAILED:i();break;case e.TIMEOUT_EXPIRED:setTimeout(a,n);break;default:r()}}setTimeout(a,n)})}(I,m,4),I.bindBuffer(I.PIXEL_PACK_BUFFER,p),I.getBufferSubData(I.PIXEL_PACK_BUFFER,0,a),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),I.deleteBuffer(p),I.deleteSync(m),a}throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.`)}},this.copyFramebufferToTexture=function(e,t=null,n=0){let r=2**-n,i=Math.floor(e.image.width*r),a=Math.floor(e.image.height*r),o=t===null?0:t.x,s=t===null?0:t.y;z.setTexture2D(e,0),L.activeTexture(I.TEXTURE0),I.copyTexSubImage2D(I.TEXTURE_2D,n,0,0,o,s,i,a),L.unbindTexture()},this.copyTextureToTexture=function(e,t,n=null,r=null,i=0,a=0){let o,s,c,l,u,d,f,p,m,h=e.isCompressedTexture?e.mipmaps[a]:e.image;if(n!==null)o=n.max.x-n.min.x,s=n.max.y-n.min.y,c=n.isBox3?n.max.z-n.min.z:1,l=n.min.x,u=n.min.y,d=n.isBox3?n.min.z:0;else{let t=2**-i;o=Math.floor(e.width*t),s=Math.floor(e.height*t),c=e.isDataArrayTexture?h.depth:e.isData3DTexture?Math.floor(h.depth*t):1,d=u=l=0}r===null?m=p=f=0:(f=r.x,p=r.y,m=r.z);let g=on.convert(t.format),_=on.convert(t.type),v;t.isData3DTexture?(z.setTexture3D(t,0),v=I.TEXTURE_3D):t.isDataArrayTexture||t.isCompressedArrayTexture?(z.setTexture2DArray(t,0),v=I.TEXTURE_2D_ARRAY):(z.setTexture2D(t,0),v=I.TEXTURE_2D),L.activeTexture(I.TEXTURE0),L.pixelStorei(I.UNPACK_FLIP_Y_WEBGL,t.flipY),L.pixelStorei(I.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha),L.pixelStorei(I.UNPACK_ALIGNMENT,t.unpackAlignment);let y=L.getParameter(I.UNPACK_ROW_LENGTH),b=L.getParameter(I.UNPACK_IMAGE_HEIGHT),x=L.getParameter(I.UNPACK_SKIP_PIXELS),S=L.getParameter(I.UNPACK_SKIP_ROWS),C=L.getParameter(I.UNPACK_SKIP_IMAGES);L.pixelStorei(I.UNPACK_ROW_LENGTH,h.width),L.pixelStorei(I.UNPACK_IMAGE_HEIGHT,h.height),L.pixelStorei(I.UNPACK_SKIP_PIXELS,l),L.pixelStorei(I.UNPACK_SKIP_ROWS,u),L.pixelStorei(I.UNPACK_SKIP_IMAGES,d);let w=e.isDataArrayTexture||e.isData3DTexture,T=t.isDataArrayTexture||t.isData3DTexture;if(e.isDepthTexture){let n=R.get(e),r=R.get(t),h=R.get(n.__renderTarget),g=R.get(r.__renderTarget);L.bindFramebuffer(I.READ_FRAMEBUFFER,h.__webglFramebuffer),L.bindFramebuffer(I.DRAW_FRAMEBUFFER,g.__webglFramebuffer);for(let n=0;n<c;n++)w&&(I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,R.get(e).__webglTexture,i,d+n),I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,R.get(t).__webglTexture,a,m+n)),I.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,I.DEPTH_BUFFER_BIT,I.NEAREST);L.bindFramebuffer(I.READ_FRAMEBUFFER,null),L.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else if(i!==0||e.isRenderTargetTexture||R.has(e)){let n=R.get(e),r=R.get(t);L.bindFramebuffer(I.READ_FRAMEBUFFER,se),L.bindFramebuffer(I.DRAW_FRAMEBUFFER,ce);for(let e=0;e<c;e++)w?I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,n.__webglTexture,i,d+e):I.framebufferTexture2D(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,n.__webglTexture,i),T?I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,r.__webglTexture,a,m+e):I.framebufferTexture2D(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,r.__webglTexture,a),i===0?T?I.copyTexSubImage3D(v,a,f,p,m+e,l,u,o,s):I.copyTexSubImage2D(v,a,f,p,l,u,o,s):I.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,I.COLOR_BUFFER_BIT,I.NEAREST);L.bindFramebuffer(I.READ_FRAMEBUFFER,null),L.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else T?e.isDataTexture||e.isData3DTexture?I.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h.data):t.isCompressedArrayTexture?I.compressedTexSubImage3D(v,a,f,p,m,h.width,h.height,c,g,h.data):I.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h):e.isDataTexture?I.texSubImage2D(I.TEXTURE_2D,a,f,p,o,s,g,_,h.data):e.isCompressedTexture?I.compressedTexSubImage2D(I.TEXTURE_2D,a,f,p,h.width,h.height,g,h.data):I.texSubImage2D(I.TEXTURE_2D,a,f,p,o,s,g,_,h);L.pixelStorei(I.UNPACK_ROW_LENGTH,y),L.pixelStorei(I.UNPACK_IMAGE_HEIGHT,b),L.pixelStorei(I.UNPACK_SKIP_PIXELS,x),L.pixelStorei(I.UNPACK_SKIP_ROWS,S),L.pixelStorei(I.UNPACK_SKIP_IMAGES,C),a===0&&t.generateMipmaps===!0&&t.mipmapsAutoUpdate===!0&&I.generateMipmap(v),L.unbindTexture()},this.initRenderTarget=function(e){R.get(e).__webglFramebuffer===void 0&&z.setupRenderTarget(e)},this.initTexture=function(e){e.isCubeTexture?z.setTextureCube(e,0):e.isData3DTexture?z.setTexture3D(e,0):e.isDataArrayTexture||e.isCompressedArrayTexture?z.setTexture2DArray(e,0):z.setTexture2D(e,0),L.unbindTexture()},this.resetState=function(){le=0,ue=0,de=null,L.reset(),sn.reset()},typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}get coordinateSystem(){return Et}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=K._getDrawingBufferColorSpace(e),t.unpackColorSpace=K._getUnpackColorSpace()}},p0={source:`google-ai-edge/mediapipe v0.10.21, Apache-2.0`,vertices:[0,-3.4064,5.9795,0,-1.1269,7.4756,0,-2.089,6.0583,-.4639,.9554,6.6336,0,-.4632,7.5866,0,.3657,7.2429,0,2.4733,5.7886,-4.2531,2.5776,3.2797,0,4.019,5.2848,0,4.886,5.3853,0,8.2618,4.4815,0,-3.7068,5.8649,0,-3.9183,5.5694,0,-3.9944,5.2195,0,-4.5424,5.4048,0,-4.7456,5.5295,0,-5.0196,5.6014,0,-5.3651,5.5354,0,-6.1496,5.0714,0,-1.5011,7.1122,-.4161,-1.4664,6.4477,-7.088,5.4348,.0996,-2.6286,2.0359,3.8481,-3.1984,1.9858,3.797,-3.7752,2.0394,3.6462,-4.4658,2.423,3.1552,-2.1643,2.1899,3.8518,-3.2082,3.2239,4.1158,-2.6738,3.2053,4.0922,-3.7452,3.1653,3.9724,-4.161,3.0591,3.7196,-5.062,1.9344,2.7761,-2.2667,-7.4258,4.3898,-4.4459,2.664,3.1734,-7.2145,2.263,.0732,-5.7998,2.3495,2.2041,-2.8449,-.7209,4.4331,-.7115,-3.3294,5.877,-.606,-3.9246,5.4449,-1.4316,-3.501,5.4962,-1.9149,-3.8031,5.0289,-1.131,-3.9739,5.1896,-1.5635,-4.0828,4.8423,-2.6501,-5.0036,4.1885,-.427,-1.0941,7.3605,-.4964,-.4757,7.4404,-5.2533,3.8816,3.3632,-1.7187,.9746,4.5584,-1.6086,-.9425,5.8142,-1.6513,-.6109,5.5813,-4.7655,-.7016,3.5346,-.4783,.2958,7.101,-3.735,4.5082,4.5505,-4.5886,4.302,4.0485,-6.2793,6.6154,1.4259,-1.2209,4.1422,5.106,-2.1935,3.1003,4.0006,-3.1026,-4.353,4.0959,-6.7197,-4.7886,-1.7454,-1.1938,-1.3068,5.7377,-.7298,-1.5937,5.8332,-2.4562,-4.3426,4.2839,-2.2048,-4.3045,4.1625,-4.9859,4.8025,3.752,-1.5923,-1.2577,5.4569,-2.6445,4.5247,4.9216,-2.7603,5.101,5.016,-3.524,8.006,3.7292,-5.5998,5.7155,2.7243,-3.0639,6.5661,4.53,-5.721,4.2546,2.8309,-6.3744,4.7856,1.5917,-.6727,-3.688,5.7378,-1.2626,-3.7877,5.4178,-1.7326,-3.9528,5.0006,-1.0436,-1.465,5.6625,-2.3212,-4.3291,4.2582,-2.0568,-4.4777,4.5209,-2.1531,-4.2763,4.0381,-.9469,-1.0352,6.5123,-1.4691,-4.0364,4.6049,-1.0243,-3.9899,4.9267,-.5334,-3.9932,5.1382,-.7697,-6.0954,4.9859,-.6996,-5.2918,5.4483,-.6697,-4.9498,5.5096,-.6309,-4.6951,5.4494,-.5832,-4.518,5.3399,-1.5372,-4.4232,4.7455,-1.6156,-4.4759,4.8136,-1.7291,-4.6187,4.8545,-1.8386,-4.8287,4.8237,-2.3683,-3.1062,4.8681,-7.5422,-1.0493,-2.4313,0,-1.724,6.6014,-1.8266,-4.3995,4.399,-1.9296,-4.4118,4.4971,-.5974,-2.0137,5.8665,-1.4056,-1.7142,5.2411,-.6624,-1.8193,5.8638,-2.3423,.5722,4.2943,-3.3273,.1049,4.1139,-1.7262,-.9192,5.2734,-5.1332,7.4856,2.6604,-4.5386,6.3199,3.6834,-3.9866,5.1095,4.4663,-2.1697,-5.4404,4.4559,-1.3956,5.012,5.316,-1.6195,6.5992,4.9211,-1.8914,8.2364,4.275,-4.1958,2.2352,3.3751,-5.7333,1.4117,2.4317,-1.8599,2.3558,3.8432,-4.9886,3.0747,3.0839,-1.3033,1.4165,4.8311,-1.3058,-.6728,6.416,-6.4652,.9371,1.6899,-5.2587,.9458,2.9743,-4.4323,.7221,3.5226,-3.3007,.8616,3.8728,-2.4302,1.1315,4.039,-1.8207,1.468,4.2241,-.5632,2.3077,5.5668,-6.3381,-.5293,1.8812,-5.5877,3.2081,2.6878,-.2426,-1.4629,7.0715,-1.6113,.3393,4.8954,-7.7431,2.365,-2.0052,-1.3911,1.851,4.449,-1.7858,-.9783,4.8505,-4.671,2.6645,3.0841,-1.334,-.2838,6.097,-7.2709,-2.8909,-2.2525,-1.8564,2.5852,3.7579,-.9234,.0731,6.6719,-5.0006,-6.1351,1.8925,-5.0853,-7.1786,.7147,-7.1593,-.8118,-.072,-5.8431,-5.248,.9241,-6.8473,3.6629,.7247,-2.4129,-8.2589,4.1192,-.1799,-1.6899,6.5733,-2.1037,-.1639,4.5661,-6.4076,2.236,1.5608,-3.6701,2.3602,3.6352,-3.1772,2.2943,3.7757,-2.1961,-4.5983,4.4798,-6.2349,-1.9444,1.6635,-1.2929,-9.2959,4.0941,-3.2107,-8.5333,2.802,-4.0689,-7.9931,1.9251,0,6.5454,5.0273,0,-9.4034,4.2645,-2.724,2.3158,3.7772,-2.2885,2.3989,3.6976,-1.9983,2.4965,3.6891,-6.13,3.3993,2.0385,-2.2885,2.8865,3.775,-2.724,2.9618,3.8718,-3.1772,2.9641,3.877,-3.6701,2.9277,3.7243,-4.0184,2.8574,3.483,-7.5558,4.1068,-.9919,-4.0184,2.4837,3.4409,0,-2.5219,5.9323,-1.7762,-2.6839,5.2131,-1.2222,-1.1824,5.9525,-.7315,-2.5367,5.8153,0,3.271,5.236,-4.1353,-6.9966,2.672,-3.3118,-7.6608,3.383,-1.3137,-8.64,4.7025,-5.9405,-6.2236,-.6315,-1.9983,2.7438,3.744,-.9014,1.237,5.7543,0,-8.7652,4.8914,-2.309,-8.9742,3.6091,-6.9542,-2.4398,-.1312,-1.0988,-4.4588,5.1207,-1.1811,-4.58,5.1896,-1.2558,-4.7879,5.2371,-1.3251,-5.1065,5.205,-1.5464,-5.8194,4.7579,-1.9538,-4.1839,4.4317,-2.1178,-4.1371,4.5551,-2.2853,-4.0512,4.5824,-2.8502,-3.6657,4.485,-5.2785,-2.2389,2.8612,-.9467,1.9076,5.1968,-1.3142,3.1049,4.2314,-1.78,2.86,3.8816,-1.8451,-4.0989,4.2473,-5.4362,-4.0305,2.1099,-.7664,3.1821,4.8615,-1.9386,-6.6144,4.5211,0,1.0594,6.7746,-.5166,1.5836,6.1484,0,1.7284,6.3168,-1.2468,.2303,5.681,0,-7.9422,5.1812,0,-6.9915,5.1535,-.9978,-6.9309,4.9796,-3.2888,-5.3825,3.7958,-2.3116,-1.5662,4.5901,-2.6802,-6.1116,4.0962,-3.8329,-1.5373,4.1377,-2.9619,-2.2742,4.4409,-4.3869,-2.6833,3.6439,-1.2173,-7.8345,4.9693,-1.5424,-.1368,5.201,-3.8784,-6.0418,3.3111,-3.084,-6.8098,3.8142,-3.7473,-4.5035,3.7265,-6.0941,-3.206,1.4735,-4.589,-4.7287,2.9832,-6.5832,-3.9413,.0703,-3.4926,-3.1958,4.1302,-1.2555,.8023,5.3076,-1.1261,-.9336,6.5388,-1.4431,-1.1428,5.9051,-.923,-.529,7.0034,-1.7554,3.5291,4.3277,-2.6326,3.7138,4.3646,-3.3881,3.722,4.309,-4.0758,3.6754,4.0761,-4.6229,3.4747,3.6463,-5.1718,2.5358,2.6709,-7.2973,.7632,-.0488,-4.7068,1.651,3.1095,-4.0717,1.4768,3.4769,-3.2698,1.4707,3.7319,-2.5276,1.6173,3.8654,-1.9709,1.8585,3.9618,-1.5795,2.0979,4.085,-7.6642,.6731,-2.4359,-1.397,-1.3401,5.6304,-.8848,.6587,6.2332,-.7671,-.968,7.0779,-.4602,-1.3341,6.7874,-.7486,-1.068,6.7983,-1.2364,-1.5856,5.4805,-.3873,-1.41,6.9577,-.3199,-1.6079,6.5087,-1.6396,2.5563,3.8637,-1.2556,2.4671,4.2038,-1.0314,2.3827,4.6158,-4.2531,2.7723,3.3153,-4.53,2.91,3.3397,.4639,.9554,6.6336,4.2531,2.5776,3.2797,.4161,-1.4664,6.4477,7.088,5.4348,.0996,2.6286,2.0359,3.8481,3.1984,1.9858,3.797,3.7752,2.0394,3.6462,4.4658,2.423,3.1552,2.1643,2.1899,3.8518,3.2082,3.2239,4.1158,2.6738,3.2053,4.0922,3.7452,3.1653,3.9724,4.161,3.0591,3.7196,5.062,1.9344,2.7761,2.2667,-7.4258,4.3898,4.4459,2.664,3.1734,7.2145,2.263,.0732,5.7998,2.3495,2.2041,2.8449,-.7209,4.4331,.7115,-3.3294,5.877,.606,-3.9246,5.4449,1.4316,-3.501,5.4962,1.9149,-3.8031,5.0289,1.131,-3.9739,5.1896,1.5635,-4.0828,4.8423,2.6501,-5.0036,4.1885,.427,-1.0941,7.3605,.4964,-.4757,7.4404,5.2533,3.8816,3.3632,1.7187,.9746,4.5584,1.6086,-.9425,5.8142,1.6513,-.6109,5.5813,4.7655,-.7016,3.5346,.4783,.2958,7.101,3.735,4.5082,4.5505,4.5886,4.302,4.0485,6.2793,6.6154,1.4259,1.2209,4.1422,5.106,2.1935,3.1003,4.0006,3.1026,-4.353,4.0959,6.7197,-4.7886,-1.7454,1.1938,-1.3068,5.7377,.7298,-1.5937,5.8332,2.4562,-4.3426,4.2839,2.2048,-4.3045,4.1625,4.9859,4.8025,3.752,1.5923,-1.2577,5.4569,2.6445,4.5247,4.9216,2.7603,5.101,5.016,3.524,8.006,3.7292,5.5998,5.7155,2.7243,3.0639,6.5661,4.53,5.721,4.2546,2.8309,6.3744,4.7856,1.5917,.6727,-3.688,5.7378,1.2626,-3.7877,5.4178,1.7326,-3.9528,5.0006,1.0436,-1.465,5.6625,2.3212,-4.3291,4.2582,2.0568,-4.4777,4.5209,2.1531,-4.2763,4.0381,.9469,-1.0352,6.5123,1.4691,-4.0364,4.6049,1.0243,-3.9899,4.9267,.5334,-3.9932,5.1382,.7697,-6.0954,4.9859,.6996,-5.2918,5.4483,.6697,-4.9498,5.5096,.6309,-4.6951,5.4494,.5832,-4.518,5.3399,1.5372,-4.4232,4.7455,1.6156,-4.4759,4.8136,1.7291,-4.6187,4.8545,1.8386,-4.8287,4.8237,2.3683,-3.1062,4.8681,7.5422,-1.0493,-2.4313,1.8266,-4.3995,4.399,1.9296,-4.4118,4.4971,.5974,-2.0137,5.8665,1.4056,-1.7142,5.2411,.6624,-1.8193,5.8638,2.3423,.5722,4.2943,3.3273,.1049,4.1139,1.7262,-.9192,5.2734,5.1332,7.4856,2.6604,4.5386,6.3199,3.6834,3.9866,5.1095,4.4663,2.1697,-5.4404,4.4559,1.3956,5.012,5.316,1.6195,6.5992,4.9211,1.8914,8.2364,4.275,4.1958,2.2352,3.3751,5.7333,1.4117,2.4317,1.8599,2.3558,3.8432,4.9886,3.0747,3.0839,1.3033,1.4165,4.8311,1.3058,-.6728,6.416,6.4652,.9371,1.6899,5.2587,.9458,2.9743,4.4323,.7221,3.5226,3.3007,.8616,3.8728,2.4302,1.1315,4.039,1.8207,1.468,4.2241,.5632,2.3077,5.5668,6.3381,-.5293,1.8812,5.5877,3.2081,2.6878,.2426,-1.4629,7.0715,1.6113,.3393,4.8954,7.7431,2.365,-2.0052,1.3911,1.851,4.449,1.7858,-.9783,4.8505,4.671,2.6645,3.0841,1.334,-.2838,6.097,7.2709,-2.8909,-2.2525,1.8564,2.5852,3.7579,.9234,.0731,6.6719,5.0006,-6.1351,1.8925,5.0853,-7.1786,.7147,7.1593,-.8118,-.072,5.8431,-5.248,.9241,6.8473,3.6629,.7247,2.4129,-8.2589,4.1192,.1799,-1.6899,6.5733,2.1037,-.1639,4.5661,6.4076,2.236,1.5608,3.6701,2.3602,3.6352,3.1772,2.2943,3.7757,2.1961,-4.5983,4.4798,6.2349,-1.9444,1.6635,1.2929,-9.2959,4.0941,3.2107,-8.5333,2.802,4.0689,-7.9931,1.9251,2.724,2.3158,3.7772,2.2885,2.3989,3.6976,1.9983,2.4965,3.6891,6.13,3.3993,2.0385,2.2885,2.8865,3.775,2.724,2.9618,3.8718,3.1772,2.9641,3.877,3.6701,2.9277,3.7243,4.0184,2.8574,3.483,7.5558,4.1068,-.9919,4.0184,2.4837,3.4409,1.7762,-2.6839,5.2131,1.2222,-1.1824,5.9525,.7315,-2.5367,5.8153,4.1353,-6.9966,2.672,3.3118,-7.6608,3.383,1.3137,-8.64,4.7025,5.9405,-6.2236,-.6315,1.9983,2.7438,3.744,.9014,1.237,5.7543,2.309,-8.9742,3.6091,6.9542,-2.4398,-.1312,1.0988,-4.4588,5.1207,1.1811,-4.58,5.1896,1.2558,-4.7879,5.2371,1.3251,-5.1065,5.205,1.5464,-5.8194,4.7579,1.9538,-4.1839,4.4317,2.1178,-4.1371,4.5551,2.2853,-4.0512,4.5824,2.8502,-3.6657,4.485,5.2785,-2.2389,2.8612,.9467,1.9076,5.1968,1.3142,3.1049,4.2314,1.78,2.86,3.8816,1.8451,-4.0989,4.2473,5.4362,-4.0305,2.1099,.7664,3.1821,4.8615,1.9386,-6.6144,4.5211,.5166,1.5836,6.1484,1.2468,.2303,5.681,.9978,-6.9309,4.9796,3.2888,-5.3825,3.7958,2.3116,-1.5662,4.5901,2.6803,-6.1116,4.0962,3.8329,-1.5373,4.1377,2.9619,-2.2742,4.4409,4.3869,-2.6833,3.6439,1.2173,-7.8345,4.9693,1.5424,-.1368,5.201,3.8784,-6.0418,3.3111,3.084,-6.8098,3.8142,3.7473,-4.5035,3.7265,6.0941,-3.206,1.4735,4.589,-4.7287,2.9832,6.5832,-3.9413,.0703,3.4926,-3.1958,4.1302,1.2555,.8023,5.3076,1.1261,-.9336,6.5388,1.4431,-1.1428,5.9051,.923,-.529,7.0034,1.7554,3.5291,4.3277,2.6326,3.7138,4.3646,3.3881,3.722,4.309,4.0758,3.6754,4.0761,4.6229,3.4747,3.6463,5.1718,2.5358,2.6709,7.2973,.7632,-.0488,4.7068,1.651,3.1095,4.0717,1.4768,3.4769,3.2698,1.4707,3.7319,2.5276,1.6173,3.8654,1.9709,1.8585,3.9618,1.5795,2.0979,4.085,7.6642,.6731,-2.4359,1.397,-1.3401,5.6304,.8848,.6587,6.2332,.7671,-.968,7.0779,.4602,-1.3341,6.7874,.7486,-1.068,6.7983,1.2364,-1.5856,5.4805,.3873,-1.41,6.9577,.3199,-1.6079,6.5087,1.6396,2.5563,3.8637,1.2556,2.4671,4.2038,1.0314,2.3827,4.6158,4.2531,2.7723,3.3153,4.53,2.91,3.3397],triangles:[173,155,133,246,33,7,382,398,362,263,466,249,308,415,324,78,95,191,356,389,264,127,34,162,368,264,389,139,162,34,267,0,302,37,72,0,11,302,0,11,0,72,349,451,350,120,121,231,452,350,451,232,231,121,267,302,269,37,39,72,303,269,302,73,72,39,357,343,350,128,121,114,277,350,343,47,114,121,350,452,357,121,128,232,453,357,452,233,232,128,299,333,297,69,67,104,332,297,333,103,104,67,175,152,396,175,171,152,377,396,152,148,152,171,381,384,382,154,155,157,398,382,384,173,157,155,280,347,330,50,101,118,348,330,347,119,118,101,269,303,270,39,40,73,304,270,303,74,73,40,9,336,151,9,151,107,337,151,336,108,107,151,344,278,360,115,131,48,279,360,278,49,48,131,262,431,418,32,194,211,424,418,431,204,211,194,304,408,270,74,40,184,409,270,408,185,184,40,272,310,407,42,183,80,415,407,310,191,80,183,322,270,410,92,186,40,409,410,270,185,40,186,347,449,348,118,119,229,450,348,449,230,229,119,434,432,430,214,210,212,422,430,432,202,212,210,313,314,18,83,18,84,17,18,314,17,84,18,307,375,306,77,76,146,291,306,375,61,146,76,259,387,260,29,30,160,388,260,387,161,160,30,286,414,384,56,157,190,398,384,414,173,190,157,418,424,406,194,182,204,335,406,424,106,204,182,367,416,364,138,135,192,434,364,416,214,192,135,391,423,327,165,98,203,358,327,423,129,203,98,298,301,284,68,54,71,251,284,301,21,71,54,4,275,5,4,5,45,281,5,275,51,45,5,254,373,253,24,23,144,374,253,373,145,144,23,320,321,307,90,77,91,375,307,321,146,91,77,280,425,411,50,187,205,427,411,425,207,205,187,421,313,200,201,200,83,18,200,313,18,83,200,335,321,406,106,182,91,405,406,321,181,91,182,405,321,404,181,180,91,320,404,321,90,91,180,17,314,16,17,16,84,315,16,314,85,84,16,425,266,426,205,206,36,423,426,266,203,36,206,369,396,400,140,176,171,377,400,396,148,171,176,391,269,322,165,92,39,270,322,269,40,39,92,417,465,413,193,189,245,464,413,465,244,245,189,257,258,386,27,159,28,385,386,258,158,28,159,260,388,467,30,247,161,466,467,388,246,161,247,248,456,419,3,196,236,399,419,456,174,236,196,333,298,332,104,103,68,284,332,298,54,68,103,285,8,417,55,193,8,168,417,8,168,8,193,340,261,346,111,117,31,448,346,261,228,31,117,285,417,441,55,221,193,413,441,417,189,193,221,327,460,326,98,97,240,328,326,460,99,240,97,277,355,329,47,100,126,371,329,355,142,126,100,309,392,438,79,218,166,439,438,392,219,166,218,381,382,256,154,26,155,341,256,382,112,155,26,360,279,420,131,198,49,429,420,279,209,49,198,365,364,379,136,150,135,394,379,364,169,135,150,355,277,437,126,217,47,343,437,277,114,47,217,443,444,282,223,52,224,283,282,444,53,224,52,281,275,363,51,134,45,440,363,275,220,45,134,431,262,395,211,170,32,369,395,262,140,32,170,337,299,338,108,109,69,297,338,299,67,69,109,335,273,321,106,91,43,375,321,273,146,43,91,348,450,349,119,120,230,451,349,450,231,230,120,467,359,342,247,113,130,446,342,359,226,130,113,282,283,334,52,105,53,293,334,283,63,53,105,250,458,462,20,242,238,461,462,458,241,238,242,276,353,300,46,70,124,383,300,353,156,124,70,325,292,324,96,95,62,308,324,292,78,62,95,283,276,293,53,63,46,300,293,276,70,46,63,447,264,345,227,116,34,372,345,264,143,34,116,352,345,346,123,117,116,340,346,345,111,116,117,1,19,274,1,44,19,354,274,19,125,19,44,248,281,456,3,236,51,363,456,281,134,51,236,425,426,427,205,207,206,436,427,426,216,206,207,380,381,252,153,22,154,256,252,381,26,154,22,391,393,269,165,39,167,267,269,393,37,167,39,199,428,200,199,200,208,421,200,428,201,208,200,330,329,266,101,36,100,371,266,329,142,100,36,422,432,273,202,43,212,287,273,432,57,212,43,290,250,328,60,99,20,462,328,250,242,20,99,258,286,385,28,158,56,384,385,286,157,56,158,342,446,353,113,124,226,265,353,446,35,226,124,257,386,259,27,29,159,387,259,386,160,159,29,430,422,431,210,211,202,424,431,422,204,202,211,445,342,276,225,46,113,353,276,342,124,113,46,424,422,335,204,106,202,273,335,422,43,202,106,306,292,307,76,77,62,325,307,292,96,62,77,366,447,352,137,123,227,345,352,447,116,227,123,302,268,303,72,73,38,271,303,268,41,38,73,371,358,266,142,36,129,423,266,358,203,129,36,327,294,460,98,240,64,455,460,294,235,64,240,294,331,278,64,48,102,279,278,331,49,102,48,303,271,304,73,74,41,272,304,271,42,41,74,427,436,434,207,214,216,432,434,436,212,216,214,304,272,408,74,184,42,407,408,272,183,42,184,394,430,395,169,170,210,431,395,430,211,210,170,395,369,378,170,149,140,400,378,369,176,140,149,296,334,299,66,69,105,333,299,334,104,105,69,417,168,351,193,122,168,6,351,168,6,168,122,280,411,352,50,123,187,376,352,411,147,187,123,319,320,325,89,96,90,307,325,320,77,90,96,285,295,336,55,107,65,296,336,295,66,65,107,404,320,403,180,179,90,319,403,320,89,90,179,330,348,329,101,100,119,349,329,348,120,119,100,334,293,333,105,104,63,298,333,293,68,63,104,323,454,366,93,137,234,447,366,454,227,234,137,16,315,15,16,15,85,316,15,315,86,85,15,429,279,358,209,129,49,331,358,279,102,49,129,15,316,14,15,14,86,317,14,316,87,86,14,8,285,9,8,9,55,336,9,285,107,55,9,329,349,277,100,47,120,350,277,349,121,120,47,252,253,380,22,153,23,374,380,253,145,23,153,402,403,318,178,88,179,319,318,403,89,179,88,351,6,419,122,196,6,197,419,6,197,6,196,324,318,325,95,96,88,319,325,318,89,88,96,397,367,365,172,136,138,364,365,367,135,138,136,288,435,397,58,172,215,367,397,435,138,215,172,438,439,344,218,115,219,278,344,439,48,219,115,271,311,272,41,42,81,310,272,311,80,81,42,5,281,195,5,195,51,248,195,281,3,51,195,273,287,375,43,146,57,291,375,287,61,57,146,396,428,175,171,175,208,199,175,428,199,208,175,268,312,271,38,41,82,311,271,312,81,82,41,444,445,283,224,53,225,276,283,445,46,225,53,254,339,373,24,144,110,390,373,339,163,110,144,295,282,296,65,66,52,334,296,282,105,52,66,346,448,347,117,118,228,449,347,448,229,228,118,454,356,447,234,227,127,264,447,356,34,127,227,336,296,337,107,108,66,299,337,296,69,66,108,151,337,10,151,10,108,338,10,337,109,108,10,278,439,294,48,64,219,455,294,439,235,219,64,407,415,292,183,62,191,308,292,415,78,191,62,358,371,429,129,209,142,355,429,371,126,142,209,345,372,340,116,111,143,265,340,372,35,143,111,388,390,466,161,246,163,249,466,390,7,163,246,352,346,280,123,50,117,347,280,346,118,117,50,295,442,282,65,52,222,443,282,442,223,222,52,19,94,354,19,125,94,370,354,94,141,94,125,295,285,442,65,222,55,441,442,285,221,55,222,419,197,248,196,3,197,195,248,197,195,197,3,359,263,255,130,25,33,249,255,263,7,33,25,275,274,440,45,220,44,457,440,274,237,44,220,300,383,301,70,71,156,368,301,383,139,156,71,417,351,465,193,245,122,412,465,351,188,122,245,466,263,467,246,247,33,359,467,263,130,33,247,389,251,368,162,139,21,301,368,251,71,21,139,374,386,380,145,153,159,385,380,386,158,159,153,379,394,378,150,149,169,395,378,394,170,169,149,351,419,412,122,188,196,399,412,419,174,196,188,426,322,436,206,216,92,410,436,322,186,92,216,387,373,388,160,161,144,390,388,373,163,144,161,393,326,164,167,164,97,2,164,326,2,97,164,354,370,461,125,241,141,462,461,370,242,141,241,0,267,164,0,164,37,393,164,267,167,37,164,11,12,302,11,72,12,268,302,12,38,12,72,386,374,387,159,160,145,373,387,374,144,145,160,12,13,268,12,38,13,312,268,13,82,13,38,293,300,298,63,68,70,301,298,300,71,70,68,340,265,261,111,31,35,446,261,265,226,35,31,380,385,381,153,154,158,384,381,385,157,158,154,280,330,425,50,205,101,266,425,330,36,101,205,423,391,426,203,206,165,322,426,391,92,165,206,429,355,420,209,198,126,437,420,355,217,126,198,391,327,393,165,167,98,326,393,327,97,98,167,457,438,440,237,220,218,344,440,438,115,218,220,382,362,341,155,112,133,463,341,362,243,133,112,457,461,459,237,239,241,458,459,461,238,241,239,434,430,364,214,135,210,394,364,430,169,210,135,414,463,398,190,173,243,362,398,463,133,243,173,262,428,369,32,140,208,396,369,428,171,208,140,457,274,461,237,241,44,354,461,274,125,44,241,316,403,317,86,87,179,402,317,403,178,179,87,315,404,316,85,86,180,403,316,404,179,180,86,314,405,315,84,85,181,404,315,405,180,181,85,313,406,314,83,84,182,405,314,406,181,182,84,418,406,421,194,201,182,313,421,406,83,182,201,366,401,323,137,93,177,361,323,401,132,177,93,408,407,306,184,76,183,292,306,407,62,183,76,408,306,409,184,185,76,291,409,306,61,76,185,410,409,287,186,57,185,291,287,409,61,185,57,436,410,432,216,212,186,287,432,410,57,186,212,434,416,427,214,207,192,411,427,416,187,192,207,264,368,372,34,143,139,383,372,368,156,139,143,457,459,438,237,218,239,309,438,459,79,239,218,352,376,366,123,137,147,401,366,376,177,147,137,4,1,275,4,45,1,274,275,1,44,1,45,428,262,421,208,201,32,418,421,262,194,32,201,327,358,294,98,64,129,331,294,358,102,129,64,367,435,416,138,192,215,433,416,435,213,215,192,455,439,289,235,59,219,392,289,439,166,219,59,328,462,326,99,97,242,370,326,462,141,242,97,326,370,2,97,2,141,94,2,370,94,141,2,460,455,305,240,75,235,289,305,455,59,235,75,448,339,449,228,229,110,254,449,339,24,110,229,261,446,255,31,25,226,359,255,446,130,226,25,449,254,450,229,230,24,253,450,254,23,24,230,450,253,451,230,231,23,252,451,253,22,23,231,451,252,452,231,232,22,256,452,252,26,22,232,256,341,452,26,232,112,453,452,341,233,112,232,413,464,414,189,190,244,463,414,464,243,244,190,441,413,286,221,56,189,414,286,413,190,189,56,441,286,442,221,222,56,258,442,286,28,56,222,442,258,443,222,223,28,257,443,258,27,28,223,444,443,259,224,29,223,257,259,443,27,223,29,259,260,444,29,224,30,445,444,260,225,30,224,260,467,445,30,225,247,342,445,467,113,247,225,250,309,458,20,238,79,459,458,309,239,79,238,290,305,392,60,166,75,289,392,305,59,75,166,460,305,328,240,99,75,290,328,305,60,75,99,376,433,401,147,177,213,435,401,433,215,213,177,250,290,309,20,79,60,392,309,290,166,60,79,411,416,376,187,147,192,433,376,416,213,192,147,341,463,453,112,233,243,464,453,463,244,243,233,453,464,357,233,128,244,465,357,464,245,244,128,412,343,465,188,245,114,357,465,343,128,114,245,437,343,399,217,174,114,412,399,343,188,114,174,363,440,360,134,131,220,344,360,440,115,220,131,456,420,399,236,174,198,437,399,420,217,198,174,456,363,420,236,198,134,360,420,363,131,134,198,361,401,288,132,58,177,435,288,401,215,177,58,353,265,383,124,156,35,372,383,265,143,35,156,255,249,339,25,110,7,390,339,249,163,7,110,261,255,448,31,228,25,339,448,255,110,25,228,14,317,13,14,13,87,312,13,317,82,87,13,317,402,312,87,82,178,311,312,402,81,178,82,402,318,311,178,81,88,310,311,318,80,88,81,318,324,310,88,80,95,415,310,324,191,95,80]};function m0(e,t,n,r=`after`){if(!e.includes(t))throw Error(`셰이더 삽입 위치를 찾지 못했어요: ${t} (three r188)`);return e.replace(t,r===`after`?`${t}
${n}`:`${n}
${t}`)}function h0(e,t){let n=new yu({color:`#c9dbe3`,roughness:.47,metalness:0,sheen:.35,sheenRoughness:.55,sheenColor:new J(`#7fc4e8`),clearcoat:.12,clearcoatRoughness:.42,side:2,alphaToCoverage:!0});return n.name=`lumi-skin`,n.onBeforeCompile=n=>{Object.assign(n.uniforms,e,{uHeadHeight:{value:t.headHeight},uDissolve:{value:new U(t.dissolveBottom,t.dissolveTop)}}),n.vertexShader=m0(n.vertexShader,`#include <common>`,`
      ${t.hasMask?`attribute vec4 _mask;`:``}
      varying vec4 vMask; varying vec3 vRest;`),n.vertexShader=m0(n.vertexShader,`#include <begin_vertex>`,`
      vRest = position; vMask = ${t.hasMask?`_mask`:`vec4(0.0, 1.0, 0.0, 1.0)`};`),n.fragmentShader=m0(n.fragmentShader,`#include <common>`,`
      varying vec4 vMask; varying vec3 vRest;
      uniform float uHeadHeight; uniform vec2 uDissolve; uniform vec3 uGlow; uniform vec3 uTint; uniform float uPulse;
      // 1픽셀보다 촘촘해지면 스스로 사라지는 선
      float lumiLine(float v, float width) {
        float w = fwidth(v); float d = abs(fract(v - 0.5) - 0.5);
        return (1.0 - smoothstep(width, width + w * 1.4, d)) * (1.0 - smoothstep(0.22, 0.55, w));
      }`),n.fragmentShader=m0(n.fragmentShader,`#include <color_fragment>`,`
      float lumiAo = mix(0.30, 1.0, smoothstep(0.05, 0.92, vMask.g));
      vec3 lipCol = vec3(0.60, 0.50, 0.60);
      diffuseColor.rgb = mix(diffuseColor.rgb, lipCol, vMask.r * 0.62) * uTint;
      diffuseColor.rgb *= mix(vec3(0.62, 0.74, 0.86), vec3(1.0), lumiAo);`),n.fragmentShader=m0(n.fragmentShader,`#include <roughnessmap_fragment>`,`
      roughnessFactor = mix(roughnessFactor, 0.27, vMask.r * 0.85);`),n.fragmentShader=m0(n.fragmentShader,`#include <aomap_fragment>`,`
      reflectedLight.indirectDiffuse *= lumiAo; reflectedLight.indirectSpecular *= lumiAo * lumiAo;
      reflectedLight.directDiffuse *= mix(0.62, 1.0, lumiAo); reflectedLight.directSpecular *= lumiAo;`),n.fragmentShader=m0(n.fragmentShader,`#include <opaque_fragment>`,`
      float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.1);
      float keep = 1.0 - vMask.b;
      // 두상 곡면을 따라 휘는 등고선: 표면(쉬는 자세 좌표)에 붙어 있어 화면에 고정되지 않는다
      float level = (vRest.y + 0.22 * vRest.z + 1.4 * vRest.x * vRest.x) / uHeadHeight;
      float fine = lumiLine(level * 74.0, 0.035) * 0.55 + lumiLine(level * 18.5, 0.012) * 0.45;
      float body = 1.0 - smoothstep(uDissolve.x, uDissolve.y, vRest.y) * (1.0 - smoothstep(0.55, 0.78, abs(vRest.x) / uHeadHeight));
      float side = smoothstep(0.02, 0.42, 1.0 - clamp(normalize(normal).z, 0.0, 1.0));
      vec3 holo = uGlow * (fine * keep * keep * (0.035 + 0.16 * side + 0.42 * body));
      holo += uGlow * fres * (0.62 + 0.25 * body) * mix(1.0, 0.45, vMask.b) * (1.0 + uPulse * (1.0 - vMask.a) );
      float solid = 1.0 - body;
      outgoingLight = outgoingLight * mix(0.02, 1.0, solid * solid) + holo * smoothstep(0.0, 0.28, 1.0 - body + 0.06);
      // 아래로 갈수록 표면이 등고선 두께만 남기고 얇아진다
      float bandV = level * 58.0, band = abs(fract(bandV) - 0.5) * 2.0, bw = fwidth(bandV) * 2.0 + 0.02;
      float cut = 1.05 - 1.12 * smoothstep(0.12, 1.0, body);
      diffuseColor.a = (1.0 - smoothstep(cut - bw * 0.5, cut + bw * 0.5, band)) * (1.0 - smoothstep(0.78, 1.0, body));
      diffuseColor.a = max(diffuseColor.a, 1.0 - smoothstep(0.10, 0.17, body));
      outgoingLight = mix(outgoingLight, uGlow * (0.16 + 0.35 * dot(outgoingLight, vec3(0.33))), smoothstep(0.05, 0.6, body));
      if (diffuseColor.a < 0.01) discard;`,`before`)},n.customProgramCacheKey=()=>`lumi-skin-${t.hasMask}`,n}function g0(e,t){let n=new yu({color:`#ffffff`,roughness:.09,metalness:0,clearcoat:1,clearcoatRoughness:.03});return n.name=`lumi-eye`,n.onBeforeCompile=n=>{Object.assign(n.uniforms,e,{uEyeR:{value:t}}),n.vertexShader=m0(n.vertexShader,`#include <common>`,`
      varying vec3 vEye; varying vec3 vEyeView; varying float vLidY;`),n.vertexShader=m0(n.vertexShader,`#include <begin_vertex>`,`
      vEye = position;
      vEyeView = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;
      vLidY = (modelMatrix * vec4(position, 0.0)).y;`),n.fragmentShader=m0(n.fragmentShader,`#include <common>`,`
      varying vec3 vEye; varying vec3 vEyeView; varying float vLidY;
      uniform float uEyeR; uniform vec3 uGlow; uniform vec3 uIris;
      float eh(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      float eno(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(eh(i), eh(i + 1.0), f); }`),n.fragmentShader=m0(n.fragmentShader,`#include <color_fragment>`,`
      vec3 en = normalize(vEye); float irisR = uEyeR * 0.415; float planeZ = uEyeR * 0.86;
      vec3 rd = refract(-normalize(vEyeView), en, 1.0 / 1.336);
      vec2 q = vEye.xy + rd.xy * max(0.0, (vEye.z - planeZ) / max(0.15, -rd.z));
      float r = length(q) / irisR, front = step(0.0, vEye.z);
      float ang = atan(q.y, q.x);
      float px = fwidth(r) + 0.004;
      // 홍채 섬유: 각도 방향 잡음 두 겹
      float fib = eno(ang * 26.0 + 40.0) * 0.6 + eno(ang * 61.0 + r * 5.0 + 90.0) * 0.4;
      vec3 iris = mix(uIris * 0.30, uIris * 1.05, smoothstep(0.30, 0.86, r) * (0.55 + 0.75 * fib));
      iris *= 1.0 + 0.7 * (1.0 - smoothstep(-0.9, 0.3, q.y / irisR));           // 빛이 고이는 아래쪽
      float gold = 1.0 - smoothstep(0.0, 0.075, abs(r - 0.47 - 0.05 * fib));
      iris = mix(iris, vec3(0.80, 0.54, 0.29), gold * 0.55);
      iris *= 1.0 - 0.82 * smoothstep(0.80, 1.0, r);                    // 또렷한 바깥 테
      iris = mix(vec3(0.004, 0.008, 0.012), iris, smoothstep(0.335 - px, 0.36 + px, r));
      float inIris = (1.0 - smoothstep(0.97 - px, 1.045 + px, r)) * front;
      vec3 white = vec3(0.70, 0.785, 0.83) * (1.0 - 0.30 * smoothstep(1.2, 2.0, r));
      float lid = 1.0 - 0.66 * smoothstep(0.10, 0.52, vLidY / uEyeR) - 0.16 * (1.0 - smoothstep(-0.5, -0.15, vLidY / uEyeR));
      diffuseColor.rgb = mix(white, iris, inIris) * lid;
      float eyeIris = inIris * lid;`),n.fragmentShader=m0(n.fragmentShader,`#include <opaque_fragment>`,`
      outgoingLight = outgoingLight * mix(0.45, 1.0, lid) + diffuseColor.rgb * eyeIris * 0.55 * smoothstep(0.33, 0.5, r);
      // 눈동자와 함께 돌지 않는 작은 하이라이트
      vec3 vn = normalize(normal);
      float hi = smoothstep(0.9935, 0.9965, dot(vn, normalize(vec3(-0.27, 0.30, 0.92))));
      float hi2 = smoothstep(0.9975, 0.9990, dot(vn, normalize(vec3(0.24, -0.20, 0.95))));
      outgoingLight += (hi * 1.15 + hi2 * 0.30) * vec3(0.86, 0.96, 1.0) * front * smoothstep(0.35, 0.8, lid);`,`before`)},n.customProgramCacheKey=()=>`lumi-eye`,n}new Int32Array(new Float64Array(1).buffer);function _0(e,t){if(t===0)return console.warn(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles.`),e;if(t===2||t===1){let n=e.getIndex();if(n===null){let t=[],r=e.getAttribute(`position`);if(r!==void 0){for(let e=0;e<r.count;e++)t.push(e);e.setIndex(t),n=e.getIndex()}else return console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible.`),e}let r=n.count-2,i=[];if(t===2)for(let e=1;e<=r;e++)i.push(n.getX(0)),i.push(n.getX(e)),i.push(n.getX(e+1));else for(let e=0;e<r;e++)e%2==0?(i.push(n.getX(e)),i.push(n.getX(e+1)),i.push(n.getX(e+2))):(i.push(n.getX(e+2)),i.push(n.getX(e+1)),i.push(n.getX(e)));return i.length/3!==r&&console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.`),e.setIndex(i),e.clearGroups(),e}return console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:`,t),e}function v0(e){let t=new Map,n=new Map,r=e.clone();return y0(e,r,function(e,r){t.set(r,e),n.set(e,r)}),r.traverse(function(e){if(!e.isSkinnedMesh)return;let r=t.get(e),i=r.skeleton.bones;e.skeleton=r.skeleton.clone(),e.bindMatrix.copy(r.bindMatrix),e.skeleton.bones=i.map(function(e){return n.get(e)}),e.bind(e.skeleton,e.bindMatrix)}),r}function y0(e,t,n){n(e,t);for(let r=0;r<e.children.length;r++)y0(e.children[r],t.children[r],n)}var b0=class extends Sd{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(e){return new E0(e)}),this.register(function(e){return new ev(e)}),this.register(function(e){return new tv(e)}),this.register(function(e){return new uv(e)}),this.register(function(e){return new dv(e)}),this.register(function(e){return new fv(e)}),this.register(function(e){return new rv(e)}),this.register(function(e){return new iv(e)}),this.register(function(e){return new av(e)}),this.register(function(e){return new ov(e)}),this.register(function(e){return new T0(e)}),this.register(function(e){return new sv(e)}),this.register(function(e){return new nv(e)}),this.register(function(e){return new lv(e)}),this.register(function(e){return new cv(e)}),this.register(function(e){return new C0(e)}),this.register(function(e){return new pv(e,Z.EXT_MESHOPT_COMPRESSION)}),this.register(function(e){return new pv(e,Z.KHR_MESHOPT_COMPRESSION)}),this.register(function(e){return new mv(e)})}load(e,t,n,r){let i=this,a;if(this.resourcePath!==``)a=this.resourcePath;else if(this.path!==``){let t=wf.extractUrlBase(e);a=wf.resolveURL(t,this.path)}else a=wf.extractUrlBase(e);this.manager.itemStart(e);let o=function(t){r?r(t):console.error(t),i.manager.itemError(e),i.manager.itemEnd(e)},s=new Td(this.manager);s.setPriority(this.priority),s.setCache(this.cache),s.setPath(this.path),s.setResponseType(`arraybuffer`),s.setRequestHeader(this.requestHeader),s.setWithCredentials(this.withCredentials),s.load(e,function(n){try{i.parse(n,a,function(n){t(n),i.manager.itemEnd(e)},o)}catch(e){o(e)}},n,o)}setDRACOLoader(e){return this.dracoLoader=e,this}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,n,r){let i,a={},o={},s=new TextDecoder;if(typeof e==`string`)i=JSON.parse(e);else if(e instanceof ArrayBuffer){if(s.decode(new Uint8Array(e,0,4))===hv){try{a[Z.KHR_BINARY_GLTF]=new vv(e)}catch(e){r&&r(e);return}i=JSON.parse(a[Z.KHR_BINARY_GLTF].content)}else i=JSON.parse(s.decode(e))}else i=e;if(i.asset===void 0||i.asset.version[0]<2){r&&r(Error(`THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported.`));return}let c=new hy(i,{path:t||this.resourcePath||``,crossOrigin:this.crossOrigin,priority:this.priority,cache:this.cache,withCredentials:this.withCredentials,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});c.fileLoader.setRequestHeader(this.requestHeader);for(let e=0;e<this.pluginCallbacks.length;e++){let t=this.pluginCallbacks[e](c);t.name||console.error(`THREE.GLTFLoader: Invalid plugin found: missing name`),o[t.name]=t,a[t.name]=!0}if(i.extensionsUsed)for(let e=0;e<i.extensionsUsed.length;++e){let t=i.extensionsUsed[e],n=i.extensionsRequired||[];switch(t){case Z.KHR_MATERIALS_UNLIT:a[t]=new w0;break;case Z.KHR_DRACO_MESH_COMPRESSION:a[t]=new yv(i,this.dracoLoader);break;case Z.KHR_TEXTURE_TRANSFORM:a[t]=new bv;break;case Z.KHR_MESH_QUANTIZATION:a[t]=new xv;break;default:n.indexOf(t)>=0&&o[t]===void 0&&console.warn(`THREE.GLTFLoader: Unknown extension "`+t+`".`)}}c.setExtensions(a),c.setPlugins(o),c.parse(n,r)}parseAsync(e,t){let n=this;return new Promise(function(r,i){n.parse(e,t,r,i)})}};function x0(){let e={};return{get:function(t){return e[t]},add:function(t,n){e[t]=n},remove:function(t){delete e[t]},removeAll:function(){e={}}}}function S0(e,t,n){let r=e.json.materials[t];return r.extensions&&r.extensions[n]?r.extensions[n]:null}var Z={KHR_BINARY_GLTF:`KHR_binary_glTF`,KHR_DRACO_MESH_COMPRESSION:`KHR_draco_mesh_compression`,KHR_LIGHTS_PUNCTUAL:`KHR_lights_punctual`,KHR_MATERIALS_CLEARCOAT:`KHR_materials_clearcoat`,KHR_MATERIALS_DIFFUSE_ROUGHNESS:`KHR_materials_diffuse_roughness`,KHR_MATERIALS_DISPERSION:`KHR_materials_dispersion`,KHR_MATERIALS_IOR:`KHR_materials_ior`,KHR_MATERIALS_SHEEN:`KHR_materials_sheen`,KHR_MATERIALS_SPECULAR:`KHR_materials_specular`,KHR_MATERIALS_TRANSMISSION:`KHR_materials_transmission`,KHR_MATERIALS_IRIDESCENCE:`KHR_materials_iridescence`,KHR_MATERIALS_ANISOTROPY:`KHR_materials_anisotropy`,KHR_MATERIALS_UNLIT:`KHR_materials_unlit`,KHR_MATERIALS_VOLUME:`KHR_materials_volume`,KHR_TEXTURE_BASISU:`KHR_texture_basisu`,KHR_TEXTURE_TRANSFORM:`KHR_texture_transform`,KHR_MESH_QUANTIZATION:`KHR_mesh_quantization`,KHR_MATERIALS_EMISSIVE_STRENGTH:`KHR_materials_emissive_strength`,EXT_MATERIALS_BUMP:`EXT_materials_bump`,EXT_TEXTURE_WEBP:`EXT_texture_webp`,EXT_TEXTURE_AVIF:`EXT_texture_avif`,EXT_MESHOPT_COMPRESSION:`EXT_meshopt_compression`,KHR_MESHOPT_COMPRESSION:`KHR_meshopt_compression`,EXT_MESH_GPU_INSTANCING:`EXT_mesh_gpu_instancing`},C0=class{constructor(e){this.parser=e,this.name=Z.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let n=0,r=t.length;n<r;n++){let r=t[n];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(e){let t=this.parser,n=`light:`+e,r=t.cache.get(n);if(r)return r;let i=t.json,a=((i.extensions&&i.extensions[this.name]||{}).lights||[])[e],o,s=new J(0xffffff);a.color!==void 0&&s.setRGB(a.color[0],a.color[1],a.color[2],xt);let c=a.range===void 0?0:a.range;switch(a.type){case`directional`:(o=new Cf(s)).target.position.set(0,0,-1),o.add(o.target);break;case`point`:o=new bf(s),o.distance=c;break;case`spot`:o=new vf(s),o.distance=c,a.spot=a.spot||{},a.spot.innerConeAngle=a.spot.innerConeAngle===void 0?0:a.spot.innerConeAngle,a.spot.outerConeAngle=a.spot.outerConeAngle===void 0?Math.PI/4:a.spot.outerConeAngle,o.angle=a.spot.outerConeAngle,o.penumbra=1-a.spot.innerConeAngle/a.spot.outerConeAngle,o.target.position.set(0,0,-1),o.add(o.target);break;default:throw Error(`THREE.GLTFLoader: Unexpected light type: `+a.type)}return o.position.set(0,0,0),ly(o,a),a.intensity!==void 0&&(o.intensity=a.intensity),o.name=t.createUniqueName(a.name||`light_`+e),r=Promise.resolve(o),t.cache.add(n,r),r}getDependency(e,t){if(e===`light`)return this._loadLight(t)}createNodeAttachment(e){let t=this,n=this.parser,r=n.json.nodes[e],i=(r.extensions&&r.extensions[this.name]||{}).light;return i===void 0?null:this._loadLight(i).then(function(e){return n._getNodeRef(t.cache,i,e)})}},w0=class{constructor(){this.name=Z.KHR_MATERIALS_UNLIT}getMaterialType(){return ds}extendParams(e,t,n){let r=[];e.color=new J(1,1,1),e.opacity=1;let i=t.pbrMetallicRoughness;if(i){if(Array.isArray(i.baseColorFactor)){let t=i.baseColorFactor;e.color.setRGB(t[0],t[1],t[2],xt),e.opacity=t[3]}i.baseColorTexture!==void 0&&r.push(n.assignTexture(e,`map`,i.baseColorTexture,bt))}return Promise.all(r)}},T0=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);return n===null||n.emissiveStrength!==void 0&&(t.emissiveIntensity=n.emissiveStrength),Promise.resolve()}},E0=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];if(n.clearcoatFactor!==void 0&&(t.clearcoat=n.clearcoatFactor),n.clearcoatTexture!==void 0&&r.push(this.parser.assignTexture(t,`clearcoatMap`,n.clearcoatTexture)),n.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=n.clearcoatRoughnessFactor),n.clearcoatRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`clearcoatRoughnessMap`,n.clearcoatRoughnessTexture)),n.clearcoatNormalTexture!==void 0&&(r.push(this.parser.assignTexture(t,`clearcoatNormalMap`,n.clearcoatNormalTexture)),n.clearcoatNormalTexture.scale!==void 0)){let e=n.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new U(e,e)}return Promise.all(r)}},ev=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_DIFFUSE_ROUGHNESS}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return t.diffuseRoughness=n.diffuseRoughnessFactor===void 0?0:n.diffuseRoughnessFactor,n.diffuseRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`diffuseRoughnessMap`,n.diffuseRoughnessTexture)),Promise.all(r)}},tv=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_DISPERSION}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);return n===null||(t.dispersion=n.dispersion===void 0?0:n.dispersion),Promise.resolve()}},nv=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.iridescenceFactor!==void 0&&(t.iridescence=n.iridescenceFactor),n.iridescenceTexture!==void 0&&r.push(this.parser.assignTexture(t,`iridescenceMap`,n.iridescenceTexture)),n.iridescenceIor!==void 0&&(t.iridescenceIOR=n.iridescenceIor),n.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessMinimum=n.iridescenceThicknessMinimum),n.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessMaximum=n.iridescenceThicknessMaximum),n.iridescenceThicknessTexture!==void 0&&r.push(this.parser.assignTexture(t,`iridescenceThicknessMap`,n.iridescenceThicknessTexture)),Promise.all(r)}},rv=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_SHEEN}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];if(t.sheenColor=new J(0,0,0),t.sheenRoughness=0,t.sheen=1,n.sheenColorFactor!==void 0){let e=n.sheenColorFactor;t.sheenColor.setRGB(e[0],e[1],e[2],xt)}return n.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=n.sheenRoughnessFactor),n.sheenColorTexture!==void 0&&r.push(this.parser.assignTexture(t,`sheenColorMap`,n.sheenColorTexture,bt)),n.sheenRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`sheenRoughnessMap`,n.sheenRoughnessTexture)),Promise.all(r)}},iv=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.transmissionFactor!==void 0&&(t.transmission=n.transmissionFactor),n.transmissionTexture!==void 0&&r.push(this.parser.assignTexture(t,`transmissionMap`,n.transmissionTexture)),Promise.all(r)}},av=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_VOLUME}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];t.thickness=n.thicknessFactor===void 0?0:n.thicknessFactor,n.thicknessTexture!==void 0&&r.push(this.parser.assignTexture(t,`thicknessMap`,n.thicknessTexture)),t.attenuationDistance=n.attenuationDistance||1/0;let i=n.attenuationColor||[1,1,1];return t.attenuationColor=new J().setRGB(i[0],i[1],i[2],xt),Promise.all(r)}},ov=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_IOR}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);return n===null||(t.ior=n.ior===void 0?1.5:n.ior,t.ior===0&&(t.ior=1e3)),Promise.resolve()}},sv=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_SPECULAR}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];t.specularIntensity=n.specularFactor===void 0?1:n.specularFactor,n.specularTexture!==void 0&&r.push(this.parser.assignTexture(t,`specularIntensityMap`,n.specularTexture));let i=n.specularColorFactor||[1,1,1];return t.specularColor=new J().setRGB(i[0],i[1],i[2],xt),n.specularColorTexture!==void 0&&r.push(this.parser.assignTexture(t,`specularColorMap`,n.specularColorTexture,bt)),Promise.all(r)}},cv=class{constructor(e){this.parser=e,this.name=Z.EXT_MATERIALS_BUMP}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return t.bumpScale=n.bumpFactor===void 0?1:n.bumpFactor,n.bumpTexture!==void 0&&r.push(this.parser.assignTexture(t,`bumpMap`,n.bumpTexture)),Promise.all(r)}},lv=class{constructor(e){this.parser=e,this.name=Z.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){return S0(this.parser,e,this.name)===null?null:yu}extendMaterialParams(e,t){let n=S0(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.anisotropyStrength!==void 0&&(t.anisotropy=n.anisotropyStrength),n.anisotropyRotation!==void 0&&(t.anisotropyRotation=n.anisotropyRotation),n.anisotropyTexture!==void 0&&r.push(this.parser.assignTexture(t,`anisotropyMap`,n.anisotropyTexture)),Promise.all(r)}},uv=class{constructor(e){this.parser=e,this.name=Z.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,n=t.json,r=n.textures[e];if(!r.extensions||!r.extensions[this.name])return null;let i=r.extensions[this.name],a=t.options.ktx2Loader;if(!a){if(n.extensionsRequired&&n.extensionsRequired.indexOf(this.name)>=0)throw Error(`THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures`);return null}return t.loadTextureImage(e,i.source,a)}},dv=class{constructor(e){this.parser=e,this.name=Z.EXT_TEXTURE_WEBP}loadTexture(e){let t=this.name,n=this.parser,r=n.json,i=r.textures[e];if(!i.extensions||!i.extensions[t])return null;let a=i.extensions[t],o=r.images[a.source],s=n.textureLoader;if(o.uri){let e=n.options.manager.getHandler(o.uri);e!==null&&(s=e)}return n.loadTextureImage(e,a.source,s)}},fv=class{constructor(e){this.parser=e,this.name=Z.EXT_TEXTURE_AVIF}loadTexture(e){let t=this.name,n=this.parser,r=n.json,i=r.textures[e];if(!i.extensions||!i.extensions[t])return null;let a=i.extensions[t],o=r.images[a.source],s=n.textureLoader;if(o.uri){let e=n.options.manager.getHandler(o.uri);e!==null&&(s=e)}return n.loadTextureImage(e,a.source,s)}},pv=class{constructor(e,t){this.name=t,this.parser=e}loadBufferView(e){let t=this.parser.json,n=t.bufferViews[e];if(n.extensions&&n.extensions[this.name]){let e=n.extensions[this.name],r=this.parser.getDependency(`buffer`,e.buffer),i=this.parser.options.meshoptDecoder;if(!i||!i.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw Error(`THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files`);return null}return r.then(function(t){let n=e.byteOffset||0,r=e.byteLength||0,a=e.count,o=e.byteStride,s=new Uint8Array(t,n,r);return i.decodeGltfBufferAsync?i.decodeGltfBufferAsync(a,o,s,e.mode,e.filter).then(function(e){return e.buffer}):i.ready.then(function(){let t=new ArrayBuffer(a*o);return i.decodeGltfBuffer(new Uint8Array(t),a,o,s,e.mode,e.filter),t})})}return null}},mv=class{constructor(e){this.name=Z.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let t=this.parser.json,n=t.nodes[e];if(!n.extensions||!n.extensions[this.name]||n.mesh===void 0)return null;let r=t.meshes[n.mesh];for(let e of r.primitives)if(e.mode!==Tv.TRIANGLES&&e.mode!==Tv.TRIANGLE_STRIP&&e.mode!==Tv.TRIANGLE_FAN&&e.mode!==void 0)return null;let i=n.extensions[this.name].attributes,a=[],o={};for(let e in i)a.push(this.parser.getDependency(`accessor`,i[e]).then(t=>(o[e]=t,o[e])));return a.length<1?null:(a.push(this.parser.createNodeMesh(e)),Promise.all(a).then(e=>{let t=e.pop(),n=t.isGroup?t.children:[t],r=e[0].count,i=[];for(let e of n){let t=new q,n=new W,a=new bn,s=new W(1,1,1),c=new el(e.geometry,e.material,r);for(let e=0;e<r;e++)o.TRANSLATION&&n.fromBufferAttribute(o.TRANSLATION,e),o.ROTATION&&a.fromBufferAttribute(o.ROTATION,e),o.SCALE&&s.fromBufferAttribute(o.SCALE,e),c.setMatrixAt(e,t.compose(n,a,s));let l=null;for(let e in o)if(e===`_COLOR_0`){let t=o[e];c.instanceColor=new yc(t.array,t.itemSize,t.normalized)}else if(e!==`TRANSLATION`&&e!==`ROTATION`&&e!==`SCALE`){if(l===null){let e=c.geometry;l=new So,l.name=e.name;for(let t in e.attributes)l.setAttribute(t,e.attributes[t]);for(let t in e.morphAttributes)l.morphAttributes[t]=e.morphAttributes[t];e.index!==null&&l.setIndex(e.index),l.morphTargetsRelative=e.morphTargetsRelative;for(let t of e.groups)l.addGroup(t.start,t.count,t.materialIndex);e.boundingBox!==null&&(l.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(l.boundingSphere=e.boundingSphere.clone()),l.drawRange.start=e.drawRange.start,l.drawRange.count=e.drawRange.count,l.userData=Object.assign({},e.userData),c.geometry=l}let t=o[e];l.setAttribute(e,new yc(t.array,t.itemSize,t.normalized))}hi.prototype.copy.call(c,e),this.parser.assignFinalMaterial(c),i.push(c)}return t.isGroup?(t.clear(),t.add(...i),t):i[0]}))}},hv=`glTF`,gv=12,_v={JSON:0x4e4f534a,BIN:5130562},vv=class{constructor(e){this.name=Z.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,gv),n=new TextDecoder;if(this.header={magic:n.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==hv)throw Error(`THREE.GLTFLoader: Unsupported glTF-Binary header.`);if(this.header.version<2)throw Error(`THREE.GLTFLoader: Legacy binary file detected.`);let r=this.header.length-gv,i=new DataView(e,gv),a=0;for(;a<r;){let t=i.getUint32(a,!0);a+=4;let r=i.getUint32(a,!0);if(a+=4,r===_v.JSON){let r=new Uint8Array(e,gv+a,t);this.content=n.decode(r)}else if(r===_v.BIN){let n=gv+a;this.body=e.slice(n,n+t)}a+=t}if(this.content===null)throw Error(`THREE.GLTFLoader: JSON content not found.`)}},yv=class{constructor(e,t){if(!t)throw Error(`THREE.GLTFLoader: No DRACOLoader instance provided.`);this.name=Z.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let n=this.json,r=this.dracoLoader,i=e.extensions[this.name].bufferView,a=e.extensions[this.name].attributes,o={},s={},c={};for(let e in a){let t=ry[e]||e.toLowerCase();o[t]=a[e]}for(let t in e.attributes){let r=ry[t]||t.toLowerCase();if(a[t]!==void 0){let i=n.accessors[e.attributes[t]];c[r]=Ev[i.componentType].name,s[r]=i.normalized===!0}}return t.getDependency(`bufferView`,i).then(function(e){return new Promise(function(t,n){r.decodeDracoFile(e,function(e){for(let t in e.attributes){let n=e.attributes[t],r=s[t];r!==void 0&&(n.normalized=r)}t(e)},o,c,xt,n)})})}},bv=class{constructor(){this.name=Z.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){if((t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0)return e;if(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),t.rotation!==void 0){let t=Math.cos(e.rotation),n=Math.sin(e.rotation);e.matrix.set(e.repeat.x*t,e.repeat.y*n,e.offset.x,-e.repeat.x*n,e.repeat.y*t,e.offset.y,0,0,1),e.matrixAutoUpdate=!1}return e.needsUpdate=!0,e}},xv=class{constructor(){this.name=Z.KHR_MESH_QUANTIZATION}},Sv=class extends Eu{constructor(e,t,n,r){super(e,t,n,r)}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r*3+r;for(let e=0;e!==r;e++)t[e]=n[i+e];return t}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=o*2,c=o*3,l=r-t,u=(n-t)/l,d=u*u,f=d*u,p=e*c,m=p-c,h=-2*f+3*d,g=f-d,_=1-h,v=g-d+u;for(let e=0;e!==o;e++){let t=a[m+e+o],n=a[m+e+s]*l,r=a[p+e+o],c=a[p+e]*l;i[e]=_*t+v*n+h*r+g*c}return i}},Cv=new bn,wv=class extends Sv{interpolate_(e,t,n,r){let i=super.interpolate_(e,t,n,r);return Cv.fromArray(i).normalize().toArray(i),i}},Tv={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},Ev={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},ey={9728:p,9729:g,9984:m,9985:_,9986:h,9987:v},ty={33071:d,33648:f,10497:u},ny={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},ry={POSITION:`position`,NORMAL:`normal`,TANGENT:`tangent`,TEXCOORD_0:`uv`,TEXCOORD_1:`uv1`,TEXCOORD_2:`uv2`,TEXCOORD_3:`uv3`,COLOR_0:`color`,WEIGHTS_0:`skinWeight`,JOINTS_0:`skinIndex`},iy={scale:`scale`,translation:`position`,rotation:`quaternion`,weights:`morphTargetInfluences`},ay={CUBICSPLINE:void 0,LINEAR:R,STEP:pt},oy={OPAQUE:`OPAQUE`,MASK:`MASK`,BLEND:`BLEND`};function sy(e){return e.DefaultMaterial===void 0&&(e.DefaultMaterial=new vu({color:0xffffff,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:0})),e.DefaultMaterial}function cy(e,t,n){for(let r in n.extensions)e[r]===void 0&&(t.userData.gltfExtensions=t.userData.gltfExtensions||{},t.userData.gltfExtensions[r]=n.extensions[r])}function ly(e,t){t.extras!==void 0&&(typeof t.extras==`object`?Object.assign(e.userData,t.extras):console.warn(`THREE.GLTFLoader: Ignoring primitive type .extras, `+t.extras))}function uy(e,t){if(e.updateMorphTargets(),t.weights!==void 0)for(let n=0,r=t.weights.length;n<r;n++)e.morphTargetInfluences[n]=t.weights[n];if(t.extras&&Array.isArray(t.extras.targetNames)){let n=t.extras.targetNames;if(e.morphTargetInfluences.length===n.length){e.morphTargetDictionary={};for(let t=0,r=n.length;t<r;t++)e.morphTargetDictionary[n[t]]=t}else console.warn(`THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.`)}}function dy(e){let t,n=e.extensions&&e.extensions[Z.KHR_DRACO_MESH_COMPRESSION];if(t=n?`draco:`+n.bufferView+`:`+n.indices+`:`+fy(n.attributes):e.indices+`:`+fy(e.attributes)+`:`+e.mode,e.targets!==void 0)for(let n=0,r=e.targets.length;n<r;n++)t+=`:`+fy(e.targets[n]);return t}function fy(e){let t=``,n=Object.keys(e).sort();for(let r=0,i=n.length;r<i;r++)t+=n[r]+`:`+e[n[r]]+`;`;return t}function py(e){switch(e){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw Error(`THREE.GLTFLoader: Unsupported normalized accessor component type.`)}}var my=new q,hy=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new x0,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed=new Map;let n=!1,r=-1,i=!1,a=-1;if(typeof navigator<`u`&&navigator.userAgent!==void 0){let e=navigator.userAgent;n=/^((?!chrome|android).)*safari/i.test(e)===!0;let t=e.match(/Version\/(\d+)/);r=n&&t?parseInt(t[1],10):-1,i=e.indexOf(`Firefox`)>-1,a=i?e.match(/Firefox\/([0-9]+)\./)[1]:-1}this.textureLoader=typeof createImageBitmap>`u`||n&&r<17||i&&a<98?new tf(this.options.manager):new Ef(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setWithCredentials(this.options.withCredentials),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new Td(this.options.manager),this.fileLoader.setPriority(this.options.priority),this.fileLoader.setCache(this.options.cache),this.fileLoader.setResponseType(`arraybuffer`),(this.options.withCredentials||this.options.crossOrigin===`use-credentials`)&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let n=this,r=this.json,i=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(e){return e._markDefs&&e._markDefs()}),Promise.all(this._invokeAll(function(e){return e.beforeRoot&&e.beforeRoot()})).then(function(){return Promise.all([n.getDependencies(`scene`),n.getDependencies(`animation`),n.getDependencies(`camera`)])}).then(function(t){let a={scene:t[0][r.scene||0],scenes:t[0],animations:t[1],cameras:t[2],asset:r.asset,parser:n,userData:{}};return cy(i,a,r),ly(a,r),Promise.all(n._invokeAll(function(e){return e.afterRoot&&e.afterRoot(a)})).then(function(){for(let e of a.scenes)e.updateMatrixWorld();e(a)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],n=this.json.meshes||[];for(let n=0,r=t.length;n<r;n++){let r=t[n].joints;for(let t=0,n=r.length;t<n;t++)e[r[t]].isBone=!0}for(let t=0,r=e.length;t<r;t++){let r=e[t];r.mesh!==void 0&&(this._addNodeRef(this.meshCache,r.mesh),r.skin!==void 0&&(n[r.mesh].isSkinnedMesh=!0)),r.camera!==void 0&&this._addNodeRef(this.cameraCache,r.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,n){if(e.refs[t]<=1)return n;let r=n.clone(),i=(e,t)=>{let n=this.associations.get(e);n!=null&&this.associations.set(t,n);for(let[n,r]of e.children.entries())i(r,t.children[n])};return i(n,r),r.name+=`_instance_`+e.uses[t]++,r}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let n=0;n<t.length;n++){let r=e(t[n]);if(r)return r}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let n=[];for(let r=0;r<t.length;r++){let i=e(t[r]);i&&n.push(i)}return n}getDependency(e,t){let n=e+`:`+t,r=this.cache.get(n);if(!r){switch(e){case`scene`:r=this.loadScene(t);break;case`node`:r=this._invokeOne(function(e){return e.loadNode&&e.loadNode(t)});break;case`mesh`:r=this._invokeOne(function(e){return e.loadMesh&&e.loadMesh(t)});break;case`accessor`:r=this.loadAccessor(t);break;case`bufferView`:r=this._invokeOne(function(e){return e.loadBufferView&&e.loadBufferView(t)});break;case`buffer`:r=this.loadBuffer(t);break;case`material`:r=this._invokeOne(function(e){return e.loadMaterial&&e.loadMaterial(t)});break;case`texture`:r=this._invokeOne(function(e){return e.loadTexture&&e.loadTexture(t)});break;case`skin`:r=this.loadSkin(t);break;case`animation`:r=this._invokeOne(function(e){return e.loadAnimation&&e.loadAnimation(t)});break;case`camera`:r=this.loadCamera(t);break;default:if(!(r=this._invokeOne(function(n){return n!=this&&n.getDependency&&n.getDependency(e,t)})))throw Error(`Unknown type: `+e)}this.cache.add(n,r)}return r}getDependencies(e){let t=this.cache.get(e);if(!t){let n=this,r=this.json[e+(e===`mesh`?`es`:`s`)]||[];t=Promise.all(r.map(function(t,r){return n.getDependency(e,r)})),this.cache.add(e,t)}return t}loadBuffer(e){let t=this.json.buffers[e],n=this.fileLoader;if(t.type&&t.type!==`arraybuffer`)throw Error(`THREE.GLTFLoader: `+t.type+` buffer type is not supported.`);if(t.uri===void 0&&e===0)return Promise.resolve(this.extensions[Z.KHR_BINARY_GLTF].body);let r=this.options;return new Promise(function(e,i){n.load(wf.resolveURL(t.uri,r.path),e,void 0,function(){i(Error(`THREE.GLTFLoader: Failed to load buffer "`+t.uri+`".`))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency(`buffer`,t.buffer).then(function(e){let n=t.byteLength||0,r=t.byteOffset||0;return e.slice(r,r+n)})}loadAccessor(e){let t=this,n=this.json,r=this.json.accessors[e];if(r.bufferView===void 0&&r.sparse===void 0){let e=ny[r.type],t=Ev[r.componentType],n=r.normalized===!0,i=new t(r.count*e);return Promise.resolve(new io(i,e,n))}let i=[];return r.bufferView===void 0?i.push(null):i.push(this.getDependency(`bufferView`,r.bufferView)),r.sparse!==void 0&&(i.push(this.getDependency(`bufferView`,r.sparse.indices.bufferView)),i.push(this.getDependency(`bufferView`,r.sparse.values.bufferView))),Promise.all(i).then(function(e){let i=e[0],a=ny[r.type],o=Ev[r.componentType],s=o.BYTES_PER_ELEMENT,c=s*a,l=r.byteOffset||0,u=r.bufferView===void 0?void 0:n.bufferViews[r.bufferView].byteStride,d=r.normalized===!0,f,p;if(u&&u!==c){let e=Math.floor(l/u),n=`InterleavedBuffer:`+r.bufferView+`:`+r.componentType+`:`+e+`:`+r.count,c=t.cache.get(n);c||(f=new o(i,e*u,r.count*u/s),c=new Co(f,u/s),t.cache.add(n,c)),p=new Eo(c,a,l%u/s,d)}else f=i===null?new o(r.count*a):new o(i,l,r.count*a),p=new io(f,a,d);if(r.sparse!==void 0){let t=ny.SCALAR,n=Ev[r.sparse.indices.componentType],s=r.sparse.indices.byteOffset||0,c=r.sparse.values.byteOffset||0,l=new n(e[1],s,r.sparse.count*t),u=new o(e[2],c,r.sparse.count*a);i!==null&&(p=new io(p.array.slice(),p.itemSize,p.normalized)),p.normalized=!1;for(let e=0,t=l.length;e<t;e++){let t=l[e];if(p.setX(t,u[e*a]),a>=2&&p.setY(t,u[e*a+1]),a>=3&&p.setZ(t,u[e*a+2]),a>=4&&p.setW(t,u[e*a+3]),a>=5)throw Error(`THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.`)}p.normalized=d}return p})}loadTexture(e){let t=this.json,n=this.options,r=t.textures[e].source,i=t.images[r],a=this.textureLoader;if(i.uri){let e=n.manager.getHandler(i.uri);e!==null&&(a=e)}return this.loadTextureImage(e,r,a)}loadTextureImage(e,t,n){let r=this,i=this.json,a=i.textures[e],o=i.images[t],s=(o.uri||o.bufferView)+`:`+a.sampler;if(this.textureCache[s])return this.textureCache[s];let c=this.loadImageSource(t,n).then(function(t){t.flipY=!1,t.name=a.name||o.name||``,t.name===``&&typeof o.uri==`string`&&o.uri.startsWith(`data:image/`)===!1&&(t.name=o.uri);let n=(i.samplers||{})[a.sampler]||{};return t.magFilter=ey[n.magFilter]||1006,t.minFilter=ey[n.minFilter]||1008,t.wrapS=ty[n.wrapS]||1e3,t.wrapT=ty[n.wrapT]||1e3,t.generateMipmaps=!t.isCompressedTexture&&t.minFilter!==1003&&t.minFilter!==1006,r.associations.set(t,{textures:e}),t}).catch(function(){return null});return this.textureCache[s]=c,c}loadImageSource(e,t){let n=this,r=this.json,i=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(e=>e.clone());let a=r.images[e],o=self.URL||self.webkitURL,s=a.uri||``,c=!1,l;if(t.isKTX2Loader===!0&&a.bufferView!==void 0)l=n.getDependency(`bufferView`,a.bufferView).then(function(e){return new Promise(function(n,r){t.parse(e,n,r)})});else{if(a.bufferView!==void 0)s=n.getDependency(`bufferView`,a.bufferView).then(function(e){c=!0;let t=new Blob([e],{type:a.mimeType});return s=o.createObjectURL(t)});else if(a.uri===void 0)throw Error(`THREE.GLTFLoader: Image `+e+` is missing URI and bufferView`);l=Promise.resolve(s).then(function(e){return new Promise(function(n,r){let a=n;t.isImageBitmapLoader===!0&&(a=function(e){let t=new cr(e);t.needsUpdate=!0,n(t)}),t.load(wf.resolveURL(e,i.path),a,void 0,r)})})}let u=l.then(function(e){var t;return c===!0&&o.revokeObjectURL(s),ly(e,a),e.userData.mimeType=a.mimeType||((t=a.uri).search(/\.jpe?g($|\?)/i)>0||t.search(/^data\:image\/jpeg/)===0?`image/jpeg`:t.search(/\.webp($|\?)/i)>0||t.search(/^data\:image\/webp/)===0?`image/webp`:t.search(/\.ktx2($|\?)/i)>0||t.search(/^data\:image\/ktx2/)===0?`image/ktx2`:`image/png`),e}).catch(function(e){throw console.error(`THREE.GLTFLoader: Couldn't load texture`,s),e});return this.sourceCache[e]=u,u}assignTexture(e,t,n,r){let i=this;return this.getDependency(`texture`,n.index).then(function(a){if(!a)return null;if(n.texCoord!==void 0&&n.texCoord>0&&(a=a.clone(),a.channel=n.texCoord),i.extensions[Z.KHR_TEXTURE_TRANSFORM]){let e=n.extensions===void 0?void 0:n.extensions[Z.KHR_TEXTURE_TRANSFORM];if(e){let t=i.associations.get(a);a=i.extensions[Z.KHR_TEXTURE_TRANSFORM].extendTexture(a,e),i.associations.set(a,t)}}return r!==void 0&&(a.colorSpace=r),e[t]=a,a})}assignFinalMaterial(e){let t=e.geometry,n=e.material,r=t.attributes.tangent===void 0,i=t.attributes.color!==void 0,a=t.attributes.normal===void 0;if(e.isPoints){let e=`PointsMaterial:`+n.uuid,t=this.cache.get(e);t||(t=new xl,as.prototype.copy.call(t,n),t.color.copy(n.color),t.map=n.map,t.sizeAttenuation=!1,this.cache.add(e,t)),n=t}else if(e.isLine){let e=`LineBasicMaterial:`+n.uuid,t=this.cache.get(e);t||(t=new sl,as.prototype.copy.call(t,n),t.color.copy(n.color),t.map=n.map,this.cache.add(e,t)),n=t}if(r||i||a){let e=`ClonedMaterial:`+n.uuid+`:`;r&&(e+=`derivative-tangents:`),i&&(e+=`vertex-colors:`),a&&(e+=`flat-shading:`);let t=this.cache.get(e);t||(t=n.clone(),i&&(t.vertexColors=!0),a&&(t.flatShading=!0),r&&(t.normalScale&&(t.normalScale.y*=-1),t.clearcoatNormalScale&&(t.clearcoatNormalScale.y*=-1)),this.cache.add(e,t),this.associations.set(t,this.associations.get(n))),n=t}e.material=n}getMaterialType(){return vu}loadMaterial(e){let t=this,n=this.json,r=this.extensions,i=n.materials[e],a,o={},s=i.extensions||{},c=[];if(s[Z.KHR_MATERIALS_UNLIT]){let e=r[Z.KHR_MATERIALS_UNLIT];a=e.getMaterialType(),c.push(e.extendParams(o,i,t))}else{let n=i.pbrMetallicRoughness||{};if(o.color=new J(1,1,1),o.opacity=1,Array.isArray(n.baseColorFactor)){let e=n.baseColorFactor;o.color.setRGB(e[0],e[1],e[2],xt),o.opacity=e[3]}n.baseColorTexture!==void 0&&c.push(t.assignTexture(o,`map`,n.baseColorTexture,bt)),o.metalness=n.metallicFactor===void 0?1:n.metallicFactor,o.roughness=n.roughnessFactor===void 0?1:n.roughnessFactor,n.metallicRoughnessTexture!==void 0&&(c.push(t.assignTexture(o,`metalnessMap`,n.metallicRoughnessTexture)),c.push(t.assignTexture(o,`roughnessMap`,n.metallicRoughnessTexture))),a=this._invokeOne(function(t){return t.getMaterialType&&t.getMaterialType(e)}),c.push(Promise.all(this._invokeAll(function(t){return t.extendMaterialParams&&t.extendMaterialParams(e,o)})))}i.doubleSided===!0&&(o.side=2);let l=i.alphaMode||oy.OPAQUE;if(l===oy.BLEND?(o.transparent=!0,o.depthWrite=!1):(o.transparent=!1,l===oy.MASK&&(o.alphaTest=i.alphaCutoff===void 0?.5:i.alphaCutoff)),i.normalTexture!==void 0&&a!==ds&&(c.push(t.assignTexture(o,`normalMap`,i.normalTexture)),o.normalScale=new U(1,1),i.normalTexture.scale!==void 0)){let e=i.normalTexture.scale;o.normalScale.set(e,e)}if(i.occlusionTexture!==void 0&&a!==ds&&(c.push(t.assignTexture(o,`aoMap`,i.occlusionTexture)),i.occlusionTexture.strength!==void 0&&(o.aoMapIntensity=i.occlusionTexture.strength)),i.emissiveFactor!==void 0&&a!==ds){let e=i.emissiveFactor;o.emissive=new J().setRGB(e[0],e[1],e[2],xt)}return i.emissiveTexture!==void 0&&a!==ds&&c.push(t.assignTexture(o,`emissiveMap`,i.emissiveTexture,bt)),Promise.all(c).then(function(){let n=new a(o);return i.name&&(n.name=i.name),ly(n,i),t.associations.set(n,{materials:e}),i.extensions&&cy(r,n,i),n})}createUniqueName(e){let t=hp.sanitizeNodeName(e||``);if(this.nodeNamesUsed.has(t)){let e=this.nodeNamesUsed.get(t)+1;return this.nodeNamesUsed.set(t,e),t+`_`+e}return this.nodeNamesUsed.set(t,0),t}loadGeometries(e){let t=this,n=this.extensions,r=this.primitiveCache;function i(e){return n[Z.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(e,t).then(function(n){return gy(n,e,t)})}let a=[];for(let n=0,o=e.length;n<o;n++){let o=e[n],s=dy(o),c=r[s];if(c)a.push(c.promise);else{let e;e=o.extensions&&o.extensions[Z.KHR_DRACO_MESH_COMPRESSION]?i(o):gy(new So,o,t),o.mode===Tv.TRIANGLE_STRIP?e=e.then(e=>_0(e,1)):o.mode===Tv.TRIANGLE_FAN&&(e=e.then(e=>_0(e,2))),r[s]={primitive:o,promise:e},a.push(e)}}return Promise.all(a)}loadMesh(e){let t=this,n=this.json,r=this.extensions,i=n.meshes[e],a=i.primitives,o=[];for(let e=0,t=a.length;e<t;e++){let t=a[e].material===void 0?sy(this.cache):this.getDependency(`material`,a[e].material);o.push(t)}return o.push(t.loadGeometries(a)),Promise.all(o).then(async function(n){let o=n.slice(0,n.length-1),s=n[n.length-1],c=[];for(let n=0,l=s.length;n<l;n++){let l=s[n],u=a[n],d,f=o[n];if(u.mode===Tv.TRIANGLES||u.mode===Tv.TRIANGLE_STRIP||u.mode===Tv.TRIANGLE_FAN||u.mode===void 0){let e=i.isSkinnedMesh===!0,t=l.hasAttribute(`skinIndex`)&&l.hasAttribute(`skinWeight`);e&&t===!1&&console.warn(`THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled.`),d=e&&t?new pc(l,f):new nc(l,f),d.isSkinnedMesh===!0&&d.normalizeSkinWeights()}else if(u.mode===Tv.LINES)d=new yl(l,f);else if(u.mode===Tv.LINE_STRIP)d=new hl(l,f);else if(u.mode===Tv.LINE_LOOP)d=new bl(l,f);else if(u.mode===Tv.POINTS)d=new El(l,f);else throw Error(`THREE.GLTFLoader: Primitive mode unsupported: `+u.mode);Object.keys(d.geometry.morphAttributes).length>0&&uy(d,i),d.name=t.createUniqueName(i.name||`mesh_`+e),ly(d,i),u.extensions&&cy(r,d,u),t.assignFinalMaterial(d),c.push(d)}for(let n=0,r=c.length;n<r;n++)t.associations.set(c[n],{meshes:e,primitives:n});if(c.length===1)return i.extensions&&cy(r,c[0],i),c[0];let l=new gi;i.extensions&&cy(r,l,i),t.associations.set(l,{meshes:e});for(let e=0,t=c.length;e<t;e++)l.add(c[e]);return l})}loadCamera(e){let t,n=this.json.cameras[e],r=n[n.type];if(!r)console.warn(`THREE.GLTFLoader: Missing camera parameters.`);else return n.type===`perspective`?t=new gf(yn.radToDeg(r.yfov),r.aspectRatio||1,r.znear||1,r.zfar||2e6):n.type===`orthographic`&&(t=new xf(-r.xmag,r.xmag,r.ymag,-r.ymag,r.znear,r.zfar)),n.name&&(t.name=this.createUniqueName(n.name)),ly(t,n),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],n=[];for(let e=0,r=t.joints.length;e<r;e++)n.push(this._loadNodeShallow(t.joints[e]));return t.inverseBindMatrices===void 0?n.push(null):n.push(this.getDependency(`accessor`,t.inverseBindMatrices)),Promise.all(n).then(function(e){let n=e.pop(),r=[],i=[];for(let a=0,o=e.length;a<o;a++){let o=e[a];if(o){r.push(o);let e=new q;n!==null&&e.fromArray(n.array,a*16),i.push(e)}else console.warn(`THREE.GLTFLoader: Joint "%s" could not be found.`,t.joints[a])}return new vc(r,i)})}loadAnimation(e){let t=this.json,n=this,r=t.animations[e],i=r.name?r.name:`animation_`+e,a=[],o=[],s=[],c=[],l=[];for(let e=0,t=r.channels.length;e<t;e++){let t=r.channels[e],n=r.samplers[t.sampler],i=t.target,u=i.node,d=r.parameters===void 0?n.input:r.parameters[n.input],f=r.parameters===void 0?n.output:r.parameters[n.output];i.node!==void 0&&(a.push(this.getDependency(`node`,u)),o.push(this.getDependency(`accessor`,d)),s.push(this.getDependency(`accessor`,f)),c.push(n),l.push(i))}return Promise.all([Promise.all(a),Promise.all(o),Promise.all(s),Promise.all(c),Promise.all(l)]).then(function(e){let t=e[0],a=e[1],o=e[2],s=e[3],c=e[4],l=[];for(let e=0,r=t.length;e<r;e++){let r=t[e],i=a[e],u=o[e],d=s[e],f=c[e];if(r===void 0)continue;r.updateMatrix&&r.updateMatrix();let p=n._createAnimationTracks(r,i,u,d,f);if(p)for(let e=0;e<p.length;e++)l.push(p[e])}let u=new _d(i,void 0,l);return ly(u,r),u})}createNodeMesh(e){let t=this.json,n=this,r=t.nodes[e];return r.mesh===void 0?null:n.getDependency(`mesh`,r.mesh).then(function(e){let t=n._getNodeRef(n.meshCache,r.mesh,e);return r.weights!==void 0&&t.traverse(function(e){if(e.isMesh)for(let t=0,n=r.weights.length;t<n;t++)e.morphTargetInfluences[t]=r.weights[t]}),t})}loadNode(e){let t=this.json,n=this,r=t.nodes[e],i=n._loadNodeShallow(e),a=[],o=r.children||[];for(let e=0,t=o.length;e<t;e++)a.push(n.getDependency(`node`,o[e]));let s=r.skin===void 0?Promise.resolve(null):n.getDependency(`skin`,r.skin);return Promise.all([i,Promise.all(a),s]).then(function(e){let t=e[0],n=e[1],r=e[2];r!==null&&t.traverse(function(e){e.isSkinnedMesh&&e.bind(r,my)});for(let e=0,r=n.length;e<r;e++)t.add(n[e]);if(t.userData.pivot!==void 0&&n.length>0){let e=t.userData.pivot,r=n[0];t.pivot=new W().fromArray(e),t.position.x-=e[0],t.position.y-=e[1],t.position.z-=e[2],r.position.set(0,0,0),delete t.userData.pivot}return t})}_loadNodeShallow(e){let t=this.json,n=this.extensions,r=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let i=t.nodes[e],a=i.name?r.createUniqueName(i.name):``,o=[],s=r._invokeOne(function(t){return t.createNodeMesh&&t.createNodeMesh(e)});return s&&o.push(s),i.camera!==void 0&&o.push(r.getDependency(`camera`,i.camera).then(function(e){return r._getNodeRef(r.cameraCache,i.camera,e)})),r._invokeAll(function(t){return t.createNodeAttachment&&t.createNodeAttachment(e)}).forEach(function(e){o.push(e)}),this.nodeCache[e]=Promise.all(o).then(function(t){let o;if((o=i.isBone===!0?new mc:t.length>1?new gi:t.length===1?t[0]:new hi)!==t[0])for(let e=0,n=t.length;e<n;e++)o.add(t[e]);if(i.name&&(o.userData.name=i.name,o.name=a),ly(o,i),i.extensions&&cy(n,o,i),i.matrix!==void 0){let e=new q;e.fromArray(i.matrix),o.applyMatrix4(e)}else i.translation!==void 0&&o.position.fromArray(i.translation),i.rotation!==void 0&&o.quaternion.fromArray(i.rotation),i.scale!==void 0&&o.scale.fromArray(i.scale);if(!r.associations.has(o))r.associations.set(o,{});else if(i.mesh!==void 0&&r.meshCache.refs[i.mesh]>1){let e=r.associations.get(o);r.associations.set(o,{...e})}return r.associations.get(o).nodes=e,o}),this.nodeCache[e]}loadScene(e){let t=this.extensions,n=this.json.scenes[e],r=this,i=new gi;n.name&&(i.name=r.createUniqueName(n.name)),ly(i,n),n.extensions&&cy(t,i,n);let a=n.nodes||[],o=[];for(let e=0,t=a.length;e<t;e++)o.push(r.getDependency(`node`,a[e]));return Promise.all(o).then(function(e){for(let t=0,n=e.length;t<n;t++){let n=e[t];n.parent===null?i.add(n):i.add(v0(n))}return r.associations=(e=>{let t=new Map;for(let[e,n]of r.associations)(e instanceof as||e instanceof cr)&&t.set(e,n);return e.traverse(e=>{let n=r.associations.get(e);n!=null&&t.set(e,n)}),t})(i),i})}_createAnimationTracks(e,t,n,r,i){let a=[],o=e.name?e.name:e.uuid,s=[],c;function l(e){e.morphTargetInfluences&&s.push(e.name?e.name:e.uuid)}switch(iy[i.path]===iy.weights?(l(e),e.isGroup&&e.children.forEach(l)):s.push(o),iy[i.path]){case iy.weights:c=fd;break;case iy.rotation:c=md;break;case iy.translation:case iy.scale:c=gd;break;default:c=n.itemSize===1?fd:gd}let u=r.interpolation===void 0?R:ay[r.interpolation],d=this._getArrayFromAccessor(n);for(let e=0,n=s.length;e<n;e++){let n=new c(s[e]+`.`+iy[i.path],t.array,d,u);r.interpolation===`CUBICSPLINE`&&this._createCubicSplineTrackInterpolant(n),a.push(n)}return a}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let e=py(t.constructor),n=new Float32Array(t.length);for(let r=0,i=t.length;r<i;r++)n[r]=t[r]*e;t=n}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(e){return new(this instanceof md?wv:Sv)(this.times,this.values,this.getValueSize()/3,e)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function gy(e,t,n){let r=t.attributes,i=[];function a(t,r){return n.getDependency(`accessor`,t).then(function(t){e.setAttribute(r,t)})}for(let t in r){let n=ry[t]||t.toLowerCase();n in e.attributes||i.push(a(r[t],n))}if(t.indices!==void 0&&!e.index){let r=n.getDependency(`accessor`,t.indices).then(function(t){e.setIndex(t)});i.push(r)}return K.workingColorSpace!==`srgb-linear`&&`COLOR_0`in r&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${K.workingColorSpace}" not supported.`),ly(e,t),function(e,t,n){let r=t.attributes,i=new fa;if(r.POSITION!==void 0){let e=n.json.accessors[r.POSITION],t=e.min,a=e.max;if(t!==void 0&&a!==void 0){if(i.set(new W(t[0],t[1],t[2]),new W(a[0],a[1],a[2])),e.normalized){let t=py(Ev[e.componentType]);i.min.multiplyScalar(t),i.max.multiplyScalar(t)}}else{console.warn(`THREE.GLTFLoader: Missing min/max properties for accessor POSITION.`);return}}else return;let a=t.targets;if(a!==void 0){let e=new W,t=new W;for(let r=0,i=a.length;r<i;r++){let i=a[r];if(i.POSITION!==void 0){let r=n.json.accessors[i.POSITION],a=r.min,o=r.max;if(a!==void 0&&o!==void 0){if(t.setX(Math.max(Math.abs(a[0]),Math.abs(o[0]))),t.setY(Math.max(Math.abs(a[1]),Math.abs(o[1]))),t.setZ(Math.max(Math.abs(a[2]),Math.abs(o[2]))),r.normalized){let e=py(Ev[r.componentType]);t.multiplyScalar(e)}e.max(t)}else console.warn(`THREE.GLTFLoader: Missing min/max properties for accessor POSITION.`)}}i.expandByVector(e)}e.boundingBox=i;let o=new fo;i.getCenter(o.center),o.radius=i.min.distanceTo(i.max)/2,e.boundingSphere=o}(e,t,n),Promise.all(i).then(function(){return t.targets===void 0?e:function(e,t,n){let r=!1,i=!1,a=!1;for(let e=0,n=t.length;e<n;e++){let n=t[e];if(n.POSITION!==void 0&&(r=!0),n.NORMAL!==void 0&&(i=!0),n.COLOR_0!==void 0&&(a=!0),r&&i&&a)break}if(!r&&!i&&!a)return Promise.resolve(e);let o=[],s=[],c=[];for(let l=0,u=t.length;l<u;l++){let u=t[l];if(r){let t=u.POSITION===void 0?e.attributes.position:n.getDependency(`accessor`,u.POSITION);o.push(t)}if(i){let t=u.NORMAL===void 0?e.attributes.normal:n.getDependency(`accessor`,u.NORMAL);s.push(t)}if(a){let t=u.COLOR_0===void 0?e.attributes.color:n.getDependency(`accessor`,u.COLOR_0);c.push(t)}}return Promise.all([Promise.all(o),Promise.all(s),Promise.all(c)]).then(function(t){let n=t[0],o=t[1],s=t[2];return r&&(e.morphAttributes.position=n),i&&(e.morphAttributes.normal=o),a&&(e.morphAttributes.color=s),e.morphTargetsRelative=!0,e})}(e,t.targets,n)})}var _y={default:{head:[`head`,`Head`,`mixamorigHead`,`CC_Base_Head`,`Wolf3D_Head`],neck:[`neck`,`Neck`,`mixamorigNeck`],eyeLeft:[`eyeLeft`,`LeftEye`,`Eye_L`,`mixamorigLeftEye`],eyeRight:[`eyeRight`,`RightEye`,`Eye_R`,`mixamorigRightEye`],aliases:{browInnerUp:[`browInnerUp`,`browInnerUp_L`,`browInnerUp_R`],jawOpen:[`jawOpen`,`mouthOpen`],eyeBlinkLeft:[`eyeBlinkLeft`,`eyeBlink_L`,`blinkLeft`],eyeBlinkRight:[`eyeBlinkRight`,`eyeBlink_R`,`blinkRight`]},gain:{}},"lumi.glb":{head:[`head`],neck:[`neck`],eyeLeft:[`eyeLeft`],eyeRight:[`eyeRight`],aliases:{},gain:{jawOpen:.62,mouthClose:.62}}},vy=48,yy=28;function by(e,t,n){let r=t.length/3,i=new Float32Array(r*9);for(let a=0;a<r;a++){let[r,o,s]=[t[a*3]*3,t[a*3+1]*3,t[a*3+2]*3];for(let t=0;t<3;t++){let c=n.getComponent(t);i[a*9+t]=e[r+t]-c,i[a*9+3+t]=e[o+t]-e[r+t],i[a*9+6+t]=e[s+t]-e[r+t]}}let a=new Float32Array(1344),o=(e,t,n)=>{let r=0;for(let a=0;a<i.length;a+=9){let o=i[a],s=i[a+1],c=i[a+2],l=i[a+3],u=i[a+4],d=i[a+5],f=i[a+6],p=i[a+7],m=i[a+8],h=t*m-n*p,g=n*f-e*m,_=e*p-t*f,v=l*h+u*g+d*_;if(Math.abs(v)<1e-12)continue;let y=(-o*h-s*g-c*_)/v;if(y<-.001||y>1.001)continue;let b=-s*d+c*u,x=-c*l+o*d,S=-o*u+s*l,C=(e*b+t*x+n*S)/v;if(C<-.001||y+C>1.001)continue;let w=(f*b+p*x+m*S)/v;w>r&&(r=w)}return r},s=0,c=0;for(let e=0;e<yy;e++)for(let t=0;t<vy;t++){let n=t/vy*Math.PI*2,r=(e+.5)/yy*Math.PI,i=Math.sin(r),l=o(Math.sin(n)*i,Math.cos(r),Math.cos(n)*i);a[e*vy+t]=l,l&&(s+=l,c++)}let l=c?s/c:.1;for(let e=0;e<a.length;e++)a[e]||(a[e]=a[e-vy]||l);return e=>{let t=(Math.atan2(e.x,e.z)/(Math.PI*2)+1)%1*vy,n=Math.min(27,Math.max(0,Math.acos(Math.min(1,Math.max(-1,e.y)))/Math.PI*yy-.5)),r=Math.floor(t)%vy,i=(r+1)%vy,o=Math.floor(n),s=Math.min(27,o+1),c=t-Math.floor(t),l=n-o;return(a[o*vy+r]*(1-c)+a[o*vy+i]*c)*(1-l)+(a[s*vy+r]*(1-c)+a[s*vy+i]*c)*l}}var xy={w:128,h:72,data:`DxAQEBAQEBISEhISFRUXGRkbHR0fIiIkJi06R0Q+QEFChtwbF1ZGDJmOtLmot7Wp1NTF3rbM0q7Us9HV2L+epq7Dg6CUrLqcnoaunZ+3uKy5z7i4gNmPSXGx/05RTkVJU1dQQzIoJSYmJiYlJSUlIyIiIB8dHRsZGRcVFRQSEhIPDw8PDw8PEBAQERIUFRYXGBocHR8hIiQoMDxERkNFT27IwnddVl1ToLnIvbO/09rm5dbMs7rH0ubZ1L+6rqWpsLSgsrGxsKiwq7i0usLHwr29taquyXlKca/1c1dNSUtSVE9ENSsmJSUlJiUlJSUjIiEgHx0cGxkZFxUUExIRDwwNDQ0NDQ4PDw8QERMUFRYXGRsdHyAiJCgwPERHRUlWg/emR0BIYmyvxc7O1trd2Nnl39K6vMvc5NXKtq+koqmztaSvsLCxs7avtq6utL+6qaO0tLvSnnquyaxuV01JS1JUT0U3LCYkJCUlJSUlJCMiISAfHhwbGRkXFRQTEhISDAwMDAwMDQ4PDw8QEhMVFhcYGh0fICIkKDA8REdFSVaC9qFHRT9JZLfR0dLX0MrIxMjGx7e5xM/Pvru1sKqst8C9pra9uri8yMfHt7Cvsqqdory8sLmmi6vZ9YFbTkpMUlRQRzgtJiMjJCQlJSUlIyIhIB8eHRsaGBcVFBMSEQ8LCwsLCwwNDg8PDxARExQVFxgaHR4gIiQoMDxER0VIUnC9eU1STVNnttzi3djOzcqxsba2qLK9wbKirbSzsrK0vMazubSvsrHAycWrp6irrK+gl4uBnMGjg4asel5PS01TVVJIOi8nIyMjJCUlJSUkIyIhIB4dGxkYFxUUEhEQDwsLCwsLDAwNDg8PEBESFBUXGRsdHiAhIycvO0NGREZQdPfChV88S3TN9v358ujk4MC9wr+wtLK5v7iupbC7rai1vqSttbOsmaCloJifmpWjtqWNjZyyuZKMlcScb1dOTlNVU0s9MCgjIiMjJCUlJCQjIiEgHh0bGRgXFRMSEA8PCwsLCwsLDA0NDg8QERITFRcYGhwdHyEjJy87REdFRU1t8vnha0Vrk9jq5d/n3L+1pKatqZSdpKmpo52XmpeRlZmVh5ainIN0jZWJfYeRkZOZmKKroZ6kmp+W+vmSYlNQU1ZVTUEyKCMiIiMkJCQkIyMiISAeHBsZGBYVExEQDw8LCwsKCwsMDQ0ODxAREhMUFhcZGx0eICInLztESUhHSlVkj45HPX+23c++vsi9oZiNfneOoKqckpGZs7addWyCjomImJJ8YFyGoZqGkqelj5WdrbGnprTM5LX7+pdlVVFTV1ZQQzMpIyEhIiMjIyMiIiEgHx0cGhkXFhQSEA8PDwsLCgoKCwwMDQ4PDxAREhMVFxkaHB4fISYuO0ZMTUxScfS6hEtHgqzGtJicoY+MlYuEjZ2Lg318fYKZl4Z3eI6Tg32VnZN6anJyf35+hYuLtbqxqbCztM76w8zOiGJVUlRYV1BDMygiICAhIiIiIiIhISAfHRsZGBcVExIQDw8PCwsLCgsLCwwNDg8PEBESExUWGBkbHB4gJS48SE9QUFh/+cNlQl6gq5h/UVVZSVFlYmFYVkxSVllZV2VqZ2hwiJaGcXtzZmZrdGVoYmeAf1lnZ2x4ioeRzP39/fqVYlRTVlhWTkIyKCIgICAhISIhISEgHx4dGxkXFhQTERAPDw8LCgoKCgsLDA0ODw8QERITFRYXGBkbHR8lLzxIUFJSXIn69oFYeaeecF5DXGVHNiwtQ0lKUGBTXImTgXh5fH+JeVpJWlZKREJDPkI7PE5IMzY2Pj8+Q2S8+v///JdjVFRXV1RMPzEnIiAgICAgICAgIB8eHRwbGRcVFBIQDw8ODAYICAgJCgsMDA0ODxAREhMVFhcXGRobHiUvPUlPUFFYcbyWalVaX1A9RDQ6PUhKOjlLRk5JSElkl5+LfXl7gpKDZV1pW0VITDkrMSsoMjc3PDg/OTAqMV+l+//8mGNUVFZWUUg6LiYhHx8fICAgHx8fHx4dHBoYFxUTEhAPDw8PBgcHBwkKCwwMDQ4PEBESExQVFhcYGRoeJjJAS1BPUFVlhFBESkhER0JPPj8+U1U9MzYoJzE7LCo9RE9YYV9gZ2RPQERMRjw4MCUnLC09QU5kXVdCLC03T2PD/fyXY1RTVFRPRDcsJCAfHh8fHx8fHx4eHRwbGRgWFBMREA8PDxAGBwcHCQoLDAwNDg8QERITFBUWFhcYGR4nNUNNUVBSW3SsXjNJW0o+SHVUUFxmPxsQOzowLTYyMz9FV0RFU2qCe1A3NDQwKyYlMT1HP09SQzo+cXBHJ0JwX2/5/JBhVFJSUk1ENisjHx4eHh4eHh4dHR0cHBsZFxUUEhEQDw8ODQYGCAkKCwsMDA0ODxAREhITFBUVFhcZHic2RE9TU1dspvrpYmFzX1BVVVBISkk5IgcNIzUzPjItQE9eVF9US112XT8wLCokHT2ae1NEREZCQlC6paQ6T4ZoWNv6il9TUFBRTUQ2KyMfHh0dHR0dHR0cHBsbGhkXFRMSERAPDg0NBgcICgoKCwwMDQ4PEBESEhMTFBUVFhgcJTJCTVNVXH34+ZBSRlRiYm1YSUE/PTgtIyMrLCEmLj5OS05UbHtkTVFSQDY8OS8zbfCCTz47Ozw9Q1BKTi0tR1Fq5fuJXlJPUFFORDYrIx4dHR0dHR0cHBsbGhoZGBYVExIREA8ODQwGBwgKCgkLDAwNDg8QERISEhMTFBUWFxsjLz9KUVNZdO2tVDNDle6IhVVBOjg4NjEsKiYYGRocLEZCQTxNbm1ma1g+MCIaFhs7b1M9NTMzMzEvJxcZHy1MW2O6+YheUlBRU09GOCwjHh0dHR0cHBsbGhoZGRgXFhQTEhEQDw0MDAYHCAoKCQoMDA0ODw8QERISEhMTFBUWGiItPEdOUVh3969PLi5GTj88OjQyNDUzMCwqJSQyKiI2WkhGRV52dWZaPSIdKigPCic+NispKSkmIBkIBhUyMz1EVq35il9UU1VWUkk7LSQfHR0dHBwbGxsaGRkYFxYVFBMSEQ8ODQwMBggJCgsKCwwMDQ4PDxAREhISEhITFBUZICs5Q0pNU2jHfmVXRT8vJScpKSksLiwnJSMWGC0zJShBRmt7l7OmjH5YNCgoHwwHGjIhEBgaGhUGBgUGFTQpGxZG8//3dVlVV1hVSz0uJR8eHR0cGxsbGhkZGBcXFhUUExEQDw4NDAwGCQoLCwoKCwwNDg8PDxARERISEhITFBceKDU/RUdIR4NjQjhNYT4tNzUkGRsfHBEVHR0aHykvMD9Ig6fG4suvnGlANDEkFAsTJiIKBgYGBgUFBQgeOCUSDCGH+/t/XVdZWldMPS8lHx4dHRwcGxsaGRkYFxcWFRQTEhAPDg0MDQsLCwsKCQkLDAwODw8PDxAQEREREhITFx4nMjtAQ0hWgWYyLE5qUEFPRiAgQkMwICgwLSghKjY0PlWUrcnq18PGmFM5PzcjFBEQDQUFBQUFCAgJDh0wKxkTLH37+4NfWFlZVks8LiUgHh4dHR0cGxoaGRgYFxYVFBMSERAPDQ0MCwsLCwoJCgsMDQ4PDw8PDw8QEBAREhMXHygzPEBDSVt8YTo3UGldQTUwHyMzPD0tKzMuOT1FPztVdKixxujbuqZ/VUlMPTIrLCASCAcHBwwWEhIVGiMwMT+3+f/6dVlVVldUSjsuJSAfHx4eHR0cGxsaGRgXFhUVFBISEQ8PDxALCwsLCwoKCwwMDg8PDw8PDw8PDxARExghLTc/QkVLUWtgQDRBUkwtHR0UFCY6NiIkNy8zO0tQU19ol8Lb9vLGoHNRSk89Ni86PTIbFRMPCxAVGxkSDxUaKJv7/tZhU1NUVlJJOi4mISAfHx8eHh0cHBsaGhgXFhUUExIREBAQEAYKCwoKCQkKCwwNDg4ODw8PDw8PDxATGCMvOkBESl2dxno3M0NLSkRBRS8cITIxJC5JQkRFYmVZcZKz0Nbr9ti6j2VZW0VDPkJAPCopLSwhJiouLSQbHB0ZTOb7jFZSU1ZWUkg5LiYiISEhICAgHx4eHRwbGhgXFhUUEhIQEBASBgkKCQgHBwgKDAwNDQ0ODg8PDw8PEBIYIS44QERIV3zRXzNCTFt0fHhzTUJabV89OVFIQj9WYWN/l67MzNrs2buac19cTFNRS0A7LC84NykxODIoHhoiMTSC+/uHXlZXWFdSSDkuJyMjIyMjIiIhICAfHRwbGhgXFhUTEhEQERULCggHBwYHCAoLDAwMDA0NDg8PDw8QEhcgKzU9QENLW3E6OFxjfZN3XGFNS1tdTT8zQFx2dYyZoKyoq9Lp+f7ry62flHhOSVJJNTc3OkJCNTg9MSUjKTA8Q5n5+YlhV1hYVlBHOi8oJCMkJCQkIyMiISEfHRwbGRgXFhQTERASFQsJBwYGBgcJCgsMDAwMDA0ODw8PDxASFyArNDs8PUBFRUUzPVB7pqKBb1FSeoJtf4htWGZ7maumnae15Pv//ubHnYOOonheU05GVks+Tl9FOz87QEE9NUdZdqy+c1xWVlVTTkU7MCgkIyMjIyMiIiIhIR8eHBsZGBgWFRMSERMYCwgGBgYGBwkKCwsLCwwMDA0ODw8PEBMYISw1Oz07OjkwSUBRZouwvq+GYlRZVmCRqZd0anqWmqGvvcDx////7tCfgYOAVFlsdGFURkFQVERWW0pIQUNMdJCX1/Z5W1RSUE1LRj4zKSMiISEgICAgHx8fHhwbGhkYFxYUExIRExoGBgYGBgYGCAkKCgoLDAwMDQ4PDxARExggLDY8Pjs5MxkiNWNrgqzIwqyckY1zaoGKm6qkp7mlmqm+x/r////wzpiBgY11amVwYVlXVmZoYG1ZT1tWXGJ7gW+OtW1ZUk9MSklGPzQpIh8eHh0dHR0cHBwbGhkZGBcWFRQSERESGAYGBgYGBgYGBwgJCgsLDAwNDg8QERITFx8qNj5APj0/Q0s7T2yJnKOeloyawbikoJCQm6K0wrGsssXS/P////PToZqXkIJ8cXpqVEFEYXNxdHKQpnxmYGBfWp32fF1UTktJSEdANCkiHhwcGxsaGhoaGhoZGBcWFhUUExIRERIVBgYGBgYGBgYGBwgJCwsMDQ4PDxASEhQYHyk2P0NBQUI8SysuQld7pKGMfHV3gJmzpJGLj6OmjJCnv8rx///+7M6Se3ZqXWVdX2pxbXGEhX1rWWaJeGNcW11JjPiMZVdRTUpLSEE2KiIeHBwbGxoaGhoaGhkYFxcWFhUUExMSEhUGBgYGBgYGBgYGBwgKCwwNDg8QERITFRggKjZBRkdGTXKAQDZMYn+Wk315dl1bf6ypp6mmq6qatcfR0vH///7pwYlvYVFHQDZMcGBTZ5SUdWhfVmhnUElRY0B6+JJoWlRRTU1KQjYrIx8eHh4dHR0dHR0dHBsaGRkYFxYWFRUUFQYGBgYGBgYGBgYHCAoMDA0ODxESExUXGiItOkRJSkhEQEE0RldmdXZ/mKykjYmVus/Otqy1vLTKzdXS+f////7kqol8Y1JgZX+kmoaNrKmCgoVzem1dcnRhRbX6mWlaVFBPT0tCNiwlIiIiISEiIiEhISAfHx4dHBsaGRgYFxcXBgYGBgYGBgYGBgcJCwwNDg8QERMUFhgcJDI+R0tMSUErLTA/RkdXa3J6j5+yr5iisLWonJaVkqmzyuH+//////y8gG+AfJCMk6W4qZ21wqiwr5eim3hqUFdeu/mSZ1dSUE9PTEM3LigmJSUlJSUlJCQkIyIiISAfHh0cGxoZGRkGBgYGBgYGBgYGBggKDAwODhARExUXGR4mNEBJTU5NTWaOjIJUPViBjJmsjm1rdXyBkJucn6KXmaza8P/////+8baBZlNDWF1wnLB5ZIu2nHFeTVhmWUY2P0+Q5YhkWFNSUlJORjowKigoJycmJiYmJiUlJCQjIiEgIB4dHBsaGQYGBgYGBgYGBgYGBwkLDA0NDhATFRcZHic1QEhNT09UdfNuQDhAVF5jZW1hV2mMnY2HfXCDrqqkwfz+//7+/e/cr4h1a1JRSVd1hmJJYoyAUU5MX2VZWVlNToDviGVZVlZWVVBHOjErKSkpKCgnJycmJiYlJSQjIiEhIB4dGxsbBgYGBgYGBgYGBgYHCAkLDAwNDxIUFhgeJzU/RUlMTlR18npKUmBobGVTV2l1c4+tlYF4YHCwoY629fPz6dLAvbaOcWdnX1xIUoCbc0tagGtOWlhmX0A9OTVswKh7YlpYWFhWUEY6MSspKSkpKCgoJycmJiUlJCMiIiEgHx0cGxsGBgYGBgYGBgcHBwgICQsMDA0PERMVGB4nND1BREdKTVduRkVaXk9ERlFLTl5vd29jeIZjW4CHlL/WvrSwk3tyeXublUwmLzdIa3lzWl16bVdxbWFUUWxQOrz5pXRfWVlXV1VPRDkxLCoqKikpKSkpKCcmJiUkIyIiISAfHRwbGQYGBgYGBgYHCAkKCwsMDQ0NDhARExUYHiczPEBDSElKS0NNTkNERkphdmdaVF59kIWcp4R+qL7N39ewf2hcUkdegr7RpWNpWE9eVUxZgKRzMCwxNTI8VD48nPaUalxZWFVUVE9FOjItLCsrKysrKysrKikoJyYlJCMjISAfHhwbBgYGBgYGCAkKDAwNDw8QEBERExQVFhogKTQ7QEVJS0xTYHppYnBWQFNmX25xVldqX26AdHWarpNvaFlSSTs2NURNaIuZfpCFaWluSUmAvIo2KDA0KjFKNUWgnXhhW1hVUlJUUEk9NC8tLS0uLi4uLi4tLCwrKikoJyYlJCIhHx4GBgYGBgcJCwwNDxAREhMTFBUWFxkaHSMtOD9DRkpLTlyG9/ikcU1BSkw9Rl9hXW5tbGRbbH+AZUxPRT44Jx8dJCQrPFhljZF1d5RsXXKHaT1BUEo4SWhBY92VcGBbWVRRUVNRS0A2MC4uLy8vMDAwMDAvLi4tLCsqKSgnJiQjIgYGBgYGCAoLDQ4QEhITFBUXGBobHR4hJzI8REhKSUpOXY76/J1mRUhca1JKc4N0jKCfjX6LYT05LiowNS4dFRcpKSUmQk9UYml7mHReYldLaYBMKSlFSzmT+J9yY19bVVFQU1FMQzgxLy8vLzAwMTExMTAwLy8uLSwrKikoJyYlBgYGBgcJCwwNDxASExMVFhgaHB4gISQqND5GTE5MSUxYfMD81XpINDpJSU9eWmKCi4Z2f6N3NjMsKSMdHyUfJDo7Lig/TEhJTV5zal1iZ1RFUEZBPDEwYPf6nHFjX1xVUVBRUUxDODIwMDAwMTExMTExMTAwMC8tLSwrKyopKCcGBgYGBggJCwwODxESExQWGBodHyEjJSozPUdNT05KSlFpoPvNYkU9Rk1NT11iaWZeaWRrgWE8PyYbFyQrJR0fKSMaGjRCQ05UXWRobG9/azw4MDEwMEXI+7mAaGBdW1dTUVBQS0E4MzExMjIyMjIyMjIxMTAwLy4tLCwrKiopKAYGBgYGBgcICgsNDxARExUXGh0fISQmKjM+R05QTkpJTV2Q+etcOD1KQT1GYmFfX2B4fnt1X1hrRzwnKiovMCcYCwgROEE8WG9pVlNlcYeEWFcyKzpDUp/biWpgXl5eWlVSUE9JQDgzMjIyMzMzNDQzMzMyMjEwLy4tLCsqKSgnBgYGBgYGBwcICQsMDg8QEhQXGh0fIiQpMz9ITlFQTEpMV3vA+qdQRUA3OkZLP0hebISImrORXEtBUjUrJysuLiUSDhc2NTdZaU46NkVWbG5FPCsnJycuRVZeXF1gYV9aVFFQT0pBODIwMDEyMzM0NDQ0NDQzMzIxMC8uLSsqKScGBwcHBwcICAgJCwwMDQ4PERQXGRsdISgzP0hOUVFPTE1Ubab5mD80Lyw4MjREXW5sg3+HnI5jTkZVRT81LiwjHyc7Qj01RE9FSE1VfWY2MDFCNjs+PlFCS1RaX2FhXlhUUlJRTEM3MC0tLi8wMTIyMzM0NDQzMzIxMC8uLSsqKQsKCgoKCgoLCwwNDQ0ODxARExUWGBsfJjE9RkxPT05OT1Rnmvr4hWFVPjg7V3FwYUpVWmuLoIZmTEE4RUU+OispMkpMRklXTjpGSzw9RUFBKy4xOEJbe0tKU1pfYWBbV1VVVVJNRDcvKykpKissLS4vMDExMjIyMTEwLy4tLCsqCwsLCwwMDA0ODxAQERESExQVFhcZGx8lLjpCSEtLS0xOU2GCvPZ6S09dZUYsPGNZSlVWaXVrZnJxakY7NCclJygqNTIsLDczKjpJPzo/SkspLTs/OUlLKkdTWl9gXFhVV1dWU0xDNy4qKCcnKCgoKSoqKywtLS4uLi4tLCsqKSkLCwsMDAwNDhAREhMUFRYWGBkZGhwdICUtNz9FSEhISEpPWW+Oq4N0cVpaXzsvRE1KUEl3n4p5enJwUkNBUV5hWUZEQ1VeVTw8WWxHPVBZTzlFS01SgolcVldbYGBbV1RWVVRQSkE2LyspKCcnJycnJycnJygoKCkpKSkoKCcmJgsKCwsMDA0OEBETFBUWFxkaGxweHyEjJy84P0VISEhISUxUYnR8dYSCb2JZQEJNPT9lYYSlkXp3X2Fxa1pmb2JRUmpsd25SPWWckDoqPkBDQDwyND49SVtcXF9hYV1YVFJRT0xGPzcxLi0sKyoqKSgoJycmJiYlJSUlJSQjIyIgCwkJCgsMDA4PERMUFRYYGRscHh8iJCcqMDhBSExNTUpJSlBaZWdGSkJFWm5aRTsvNk5NYW1GPk85KTBDQjUzOzw2QEVPWE89UFFEJyg/RD07QD8uHh5IWV5hYmJgXVlTUE5MSkU/OTUzMzIxMDAvLSwrKikoJyYlJSQjIiIhIB0GBwcICQoLDA0PEhQVFxkaHB0fISMmKSswOENLUFJSUExLTlZgboaPNhszd4tkSkU9PEJTTi8pJxYPFCEiHR8pLDxOOCg1TDw/RUdETFhCOT9DPDokJEhZYWRiX1taV1JPTk1NSEE7ODc3Nzc2NjU0MzIxLy4sKykoJyYkIyIhHwYGBgcHCAkKDA0PERQWGBocHiAiJCcpLDA3QktQU1RST0xOU11vm/V1GBIuTmNmZkozNzkwKS0qFg8UHCIjGhYaKjQkEBAfJi01NTxCRTM0MDJWdEFAUFxkZWBaV1ZWU1FSU1FLQzw4ODg5OTo6Ojk5ODc2NDMxMC4sKykoJiUjBgcHBwgICAkLDA0OEBIUFhkbHiEjJigrLzZASE5QUVBOTE5SWGWQ9q8zFhwxSlddWEtGPjw6RldTTVFAQT0qHydFSi0VERcUEyA0PkRJNC9DgaxJI0JUX2VkXVZTVFdWVlZVU01FPTg3ODk5Ojs7PDs7Ojo5ODY1MzIwLy0rKigLCgoKCgoLCwwMDQ4PEBETFRcaHR8iJSkuNj5FSUpLS0tLTlFTWm+j7otSQ0lANTtQamtWUUxITkhUa1xUU01NT1JCMCUiJyosMTU/V1kwKEyRcy04SVhgY2BaU1FTVlZWVlVTTkU9OTc3ODg5Ojo7Ozs7Ozo6OTc2NTMyMS8uLAsKCwsMDA0NDg4PEBAREhMUFRcZGx4iJy43PkRHSUpJSUlLUFFTW3CQonFXZl9TXGRmUj1BOjtOOzJARktALS09Qi0nMzpIWFhTUVRtYCooTWA3OEFMVlpbWFNQUFRVVFRUU1FNRT46ODg4OTk5OTo6Ojo6OTk4NzY1NDMyMS8uBggKCwwODxAREhMUFRUVFhYXGBkbHiInLzk/REZKS0pISUtPUlNUX3zLfUlKUG2ShGRMS2NLNDs0LzI0OjMlMUA3LzU1LkNdSTo8RGBdOTxLNSM4QkpQUVBPTk5QU1RSUVFRT0tFPzs6Ojo7Ozs7Ozo6OTk4Nzc2NTQyMjEwLi0GBwgKDA4QEhMVFhcYGRoaGxwdHR4gIygwOkBDRklMS0pKTVJWV1ZYXmElHzY5Qk1MTU9aamFzknBNOzxDQTxaclY+P0hHSUxLPjhFanNST0ApMztARklJSkpMTlFTVFJSUlFQTEU/Ozo7Ozw9PT09PDw7Ojk4NjU0MzEwLy4tKwYGBwgKDA4QExUWGBkbHB4fICIjJCUnKzI7QkVJTE1NTU1PVVhaW1pXUDs4TzswPkhGP0lRW3iFalhUTz83O0ZSWGJyhHtgP0JBOExmYUY8IjI6PUBER0dHSUxQVVhXVVVVVFJORkA8Ozs8PT0+Pj4+Pj08Ozk3NjQzMjAuLSwqBgYGBwcJCw0QEhQWGBocHiAiJSYoKisuND1FS1BTVFNSUVJVWVtcXFpVSkREMztBOTAnQGB1na2JdoJ9WE5SVFdVWWduXFZZYTkoNU1dXGJCP0BAQkVISEhKT1dcXVxZWFdWVlFJQT07Ozw9PT4/Pz8/Pj08Ojk3NjQzMTAuLSsGBgYGBgcICgwOEBIUFxocHyIlJyosLjE3PkZNVFpbWlpYV1hZWFlcXFlTTUtFdHVGKiU4R2F+j5afuLCCgYt5a29iSk1TQz9SLiQ4YW5RSkNERENDRUhJSk5UXWFhXltaWVlYVExDPj09PT4+Pj8/Pz8+Pjw7OTg2NTQzMjAuLQYGBgcHBwcICgwNDxETFhkdICQnKSwvMjg9RExUW11dXV1cXVxYV1haWldVWXOYyINGRlBQZnJ/lZWHeYSrmWNbb3FsZVxXS001N2PIuUk6QUZHRUVGSUtOU1thZGNgXVxcXFpVTEI9PD09Pj4+Pz8/Pj49PDo5ODY1NDMyMTAvBgcHCAkJCQoLDAwNDhATFhoeISUoKy4yODxARU1UV1pcXV9fXltXVldXVVNTWE1wiFQ7SFhPNz9dV0ZObX5mR1BjUkpEOzo5QUZYYV9LPENGSUpKS0tNUFVaXmFiYmBeXVxcWlRKQTs5Ojs8PD09Pj4+PTw7Ojk3NjU0MzMyMTELCgoLCwsLCwwMDAwNDhATFhkdISUoLDE3Oz1BRUpOUldbXl5eW1hWVVJPSkInLkh5YEhNTDcmKT1EPTdLZmJHVG5OOzU1P0lIRU1IO0JkU01OUVRUU1RXWlxdXV5dXVxbWlpXUklAOjc3Nzg4OTo6Ozs7Ozo5ODc2NTQzMjIxMAsLCwsMDAwMDAwMDA0ODxETFhgbHyInLDQ6PT9CRklNUldaW1pXVVZVUk5IQjhPS0tRb4FYOzIuKyUkKERlUSonMSsyOSo4aHpaRjEsRWVZU1RYWlpZWVpbW1lZWVlZWVlXVVRQSEA7NzY2NjY2NjY3Nzc3Nzc3NjY1NDMzMjEwCwsLCwwMDAwMDA0NDg8QERIUFRcaHSIoMDk+QUJFSEtPU1VVU1JSVFdWUktFP09HOD1RZk02MDw8Kx4iNkUzGBAaKi8sGh5JXz86OzFBZFxYWFxcW1pZV1dWVldYWFdXVlRTUk9JQj06ODg3NzY2NTU1NDQ0NDQ0NDMzMzIxMTELCgsLDAwMDAwNDg8QERESExQVFhgbHyUtNj1CRUhKTVBRUVFQUFFVV1dTTk1dcFs9PUE2NT8yKSUaFiUuKRwNCRk4MhgOHktHNDAxMlN/ZV5eX1tXVlZWVlVVWFlZV1VUU1NTUEtFQT49PTw7Ojk4NzY1NDMzMjIxMTAwMC8vLgYICQsLDAwMDQ4PEBITFBUWFxcYGRsfJSw0O0BFSUtPUlJRUVBQUlVWVFBJQDQ8QzEsMSYeJSoiGxsjKyATDQcFChMUCgkYMi8nKi0tSoFvZGNhXFZVVlpbWFZXWltYVlRVVVRRTEdEQkJCQkFAPz49Ozk4NjUzMjEwLy4tLSwsCwgICgsMDAwNDhAREhQVFhgZGhscHSAmLjU7P0RHSU5RU1RVVFJSU1NPSkAvGx01VWZHLSo6QhkQGy4wGgsHBggNCQkHBQgRGR8kMThapoxuZWFbVVRZXF9eWVhbXlxYVlZWVFBLR0VEREVFRkZFRENCQD48Ojg2NDIwLi0sKyoGBggJCgsMDA0ODxASFBUXGBobHB4gIigvNz5DR0lJS09SWFxZVFFRUEpFOBQJCh1DVzwxPkwpDgsjQEEuFw0LCygSBwUFBgoSHyg2N1K46XxkXlhTUldbYWNcWl5hYVtWVVZVUUtGRERERUdISUlISEdFREJAPjs5NjQxMC4sKwYGCwsLCwsMDA8PEBITExUXGhsdHyAiJis2Q0pQUUpHSU5da2JUTlJTR0FDCAUFCB5NMhkaDgUFBTg/GktJS1AVsSUFBQURIC5YTEMjDED/WFtdVU9OT1VjbF9YXmVnXFJRVVhTS0ZCQkNERkhKSkpKSklIR0ZDQT47ODUzMC0s`},Sy={eyeGap:393,cx:811,eyeY:215,nose:246,mouth:475},Cy={value:0},wy={value:0},Ty=4.8,Ey=null;function e2(){if(!Ey){let e=atob(xy.data);Ey=new hc(Uint8Array.from(e,e=>e.charCodeAt(0)),xy.w,xy.h,F),Ey.minFilter=Ey.magFilter=g,Ey.needsUpdate=!0}return Ey}function t2(e,t,n,r){let i=Math.max(1e-4,n.x-r.x),a=n.clone().add(r).multiplyScalar(.5),o=-9,s=200,c=0,l=0;for(let n=0;n<e.length/3;n++){let r=(e[n*3]-a.x)/i,u=(e[n*3+1]-a.y)/i,d=(e[n*3+2]-a.z)/i,f=-u*Ty*Sy.eyeGap/(Ty-d);Math.abs(r)<.12&&u<-.2&&u>-.9&&d>o&&(o=d,s=f),t[n*4]>.6&&Math.abs(r)<.2&&(c+=f,l++)}return[Math.max(80,s),Math.max(s+60,l?c/l:430)]}function n2(e,t,n=1,r){let i=new vu({color:e===`dark`?`#050505`:`#ffffff`,roughness:e===`skin`?.52:.2,metalness:0,side:2});return i.name=`luma-${e}`,i.envMapIntensity=0,i.onBeforeCompile=i=>{i.uniforms.uR={value:n},i.uniforms.uEyeL={value:r?.eyeL??new W(0,99,0)},i.uniforms.uEyeR={value:r?.eyeR??new W(0,99,0)},i.uniforms.uChin={value:new U(r?.chinY??-99,r?.height??1)},i.uniforms.uMarks={value:new U(...r?.marks??[200,430])},i.uniforms.uTone={value:e2()},i.uniforms.uProbe=Cy,i.uniforms.uTalk=wy,i.vertexShader=m0(i.vertexShader,`#include <common>`,`${t?`attribute vec4 _mask;`:``} varying vec4 vMask; varying vec3 vRest, vRestN;`),i.vertexShader=m0(i.vertexShader,`#include <begin_vertex>`,`vRest = position; vRestN = normal; vMask = ${t?`_mask`:`vec4(0.0, 1.0, 0.0, 1.0)`};`),i.fragmentShader=m0(i.fragmentShader,`#include <common>`,`varying vec4 vMask; varying vec3 vRest, vRestN; uniform float uR; uniform vec3 uEyeL, uEyeR; uniform vec2 uChin, uMarks; uniform sampler2D uTone; uniform float uProbe, uTalk;
      const float PX = ${Sy.eyeGap.toFixed(1)}, CX = ${Sy.cx.toFixed(1)}, EYE = ${Sy.eyeY.toFixed(1)}, NOSE = ${Sy.nose.toFixed(1)}, MOUTH = ${Sy.mouth.toFixed(1)};`),i.fragmentShader=m0(i.fragmentShader,`#include <opaque_fragment>`,e===`skin`?`
      float nv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
      // 쉬는 얼굴을 참고 사진과 같은 카메라로 본 자리. 두 눈 사이가 1인 좌표라 고개를 돌려도 명암이 얼굴에 붙어 있다
      float ed = max(1e-4, uEyeL.x - uEyeR.x); vec3 e = (vRest - 0.5 * (uEyeL + uEyeR)) / ed; e.xy *= ${Ty.toFixed(2)} / (${Ty.toFixed(2)} - e.z);
      float down = -e.y * PX, py = down < uMarks.x ? down * mix(1.0, NOSE / uMarks.x, step(0.0, down)) : down < uMarks.y ? mix(NOSE, MOUTH, (down - uMarks.x) / (uMarks.y - uMarks.x)) : MOUTH + (down - uMarks.y);
      vec2 ph = vec2(CX + e.x * PX, EYE + py) / vec2(1672.0, 941.0);
      float tone = texture2D(uTone, vec2(ph.x, ph.y)).r; tone *= tone * 1.4;
      // 사진 위로 잘린 이마와 옆머리는 실제 3D 굴곡으로 잇는다
      float up = 1.0 - smoothstep(-0.12, 0.02, ph.y);
      tone *= mix(1.0, smoothstep(0.14, 0.72, nv) * (1.0 - 0.45 * smoothstep(0.55, 0.95, abs(e.x))), up);
      // 사진에서 비스듬히 보여 잴 수 없는 옆얼굴은 3D 굴곡의 옅은 빛으로 채운다
      float seen = max(smoothstep(0.30, 0.58, normalize(vRestN).z), 1.0 - smoothstep(0.42, 0.62, abs(e.x))) * (1.0 - smoothstep(0.84, 1.0, abs(e.x)));
      tone = mix(0.10 + 0.20 * smoothstep(0.25, 0.85, nv) * (0.55 + 0.45 * smoothstep(-0.2, 0.6, normalize(normal).y + 0.3)), tone, seen);
      tone = mix(tone, 0.13, smoothstep(0.97, 1.06, ph.y)); // 사진 아래로 잘린 목
      // 표정과 고개 방향이 만드는 변화: 지금 빛과 쉬는 얼굴 빛의 비율
      vec3 L = normalize(vec3(0.0, 0.72, 0.70)), n1 = normalize(normal), n0 = normalize(vRestN);
      float now = 0.30 + 0.70 * max(dot(n1, L), 0.0), was = 0.30 + 0.70 * max(dot(n0, L), 0.0);
      float l = tone * clamp(now / was, 0.45, 1.6) * min(1.0, smoothstep(0.04, 0.62, nv) / max(0.12, smoothstep(0.04, 0.62, n0.z)));
      l *= smoothstep(uChin.x - 0.42 * uChin.y, uChin.x - 0.14 * uChin.y, vRest.y);
      float lip = smoothstep(0.22, 0.70, vMask.x) * smoothstep(0.10, 0.45, nv), ring = smoothstep(0.02, 0.22, vMask.x) * (1.0 - lip);
      l = mix(l, l * 0.62, ring * uTalk); // 입술 둘레를 살짝 눌러 경계를 세운다
      l = mix(l, max(l * 0.8, 0.13 + 0.33 * smoothstep(-0.40, 0.35, normalize(normal).y)), lip * uTalk); // 위에서 온 빛: 윗입술은 어둡고 아랫입술은 밝다
      float inside = (1.0 - smoothstep(0.85, 1.15, abs(e.x))) * smoothstep(-1.75, -1.55, e.y);
      outgoingLight = vec3(l, 0.62 * inside * (1.0 - smoothstep(0.02, 0.14, l)), 0.0); // 초록 채널: 조각이 드물어지는 곳
      if (uProbe > 0.5) outgoingLight = vec3(ph, 1.0); // 명암표를 맞출 때만: 이 점이 사진의 어디인지`:e===`eye`?`
      // 눈은 눈구멍의 어둠 속에서 아주 희미하게만 빛난다. 깜빡임과 시선이 읽히는 정도
      float r = length(vRest.xy) / (uR * 0.415), iris = (1.0 - smoothstep(0.92, 1.06, r)) * step(0.0, vRest.z);
      outgoingLight = vec3(0.012 + 0.105 * iris * exp(-r * r * 1.6), 0.62, 0.0);`:e===`dark`?`
      outgoingLight = vec3(0.0, 1.0, 0.0);`:`
      outgoingLight = vec3(dot(outgoingLight, vec3(0.333)) * 0.10 + 0.05, 0.6, 0.0);`,`before`)},i.customProgramCacheKey=()=>`luma-${e}-${t}`,i}var r2=class extends Error{};async function i2(e,t){let n=await fetch(e,{signal:t??null});if(!n.ok)throw new r2(`모델 파일이 없어요 (${n.status})`);let r=await n.arrayBuffer();if(r.byteLength<20||new DataView(r).getUint32(0,!0)!==0x46546c67)throw new r2(`GLB 형식이 아니에요`);return r}async function a2(e,t,n){let r=typeof e==`string`?e:e.name,i=typeof e==`string`?await i2(e,n):await e.arrayBuffer(),a;try{a=(await new b0().parseAsync(i,``)).scene}catch(e){throw new r2(`모델을 읽지 못했어요: ${e.message}`)}return new o2(a,r,t)}var o2=class{scene;url;kind=`glb`;root=new gi;head;metrics;marks=null;tone=e2();probe=Cy;supported;neck;eyes;rest=new Map;chest;chestPos=new W;channels=[];midBlink=[];notes=[];styles=[];style=`portrait`;q=new bn;e=new Cr(0,0,0,`YXZ`);constructor(e,t,n){this.scene=e,this.url=t;let r=function(e){let t=_y;return t[e.split(`/`).pop()??``]??t.default}(t),i=t=>{for(let n of t){let t=e.getObjectByName(n);if(t)return t}return null};e.updateMatrixWorld(!0);let a=[];if(e.traverse(e=>{e.isMesh&&a.push(e)}),!a.length)throw new r2(`모델 안에 그릴 메시가 없어요`);let o=i(r.head);o||this.notes.push(`머리 본이 없어 모델 전체를 돌려요`),this.head=o??e,this.neck=i(r.neck),this.chest=e.getObjectByName(`chest`)??null,this.chest&&this.chestPos.copy(this.chest.position),this.eyes={left:i(r.eyeLeft),right:i(r.eyeRight)},this.eyes.left&&this.eyes.right||this.notes.push(`눈 피벗이 없어 시선은 모프로만 움직여요`);for(let e of[this.head,this.neck,this.eyes.left,this.eyes.right])e&&this.rest.set(e,e.quaternion.clone());let s=new Set;for(let e of a){let t=e.morphTargetDictionary,n=e.morphTargetInfluences;if(t&&n){for(let e of us)for(let i of r.aliases[e]??[e]){let a=t[i];a!==void 0&&(this.channels.push({influences:n,index:a,name:e,rest:n[a]??0,gain:r.gain[e]??1}),s.add(e))}for(let e of[`Left`,`Right`]){let r=t[`eyeBlinkMid${e}`];r!==void 0&&this.midBlink.push({influences:n,index:r,side:e})}e.frustumCulled=!1}}this.supported=s,this.metrics=this.measure(a),this.dress(a,n),this.root.add(e);let c=uu.filter(e=>!s.has(e));if(c.length)throw this.dispose(),new r2(`꼭 필요한 표정이 없어요: ${c.join(`, `)}`)}measure(e){let t=e.find(e=>e.name===`Skin`)??[...e].sort((e,t)=>t.geometry.attributes.position.count-e.geometry.attributes.position.count)[0],n=t.geometry,r=n.attributes.position,i=new q().copy(this.head.matrixWorld).invert().multiply(t.matrixWorld),a=new W,o=new Float32Array(r.count*3),s=new fa,c=n.attributes.skinWeight,l=n.attributes.skinIndex,u=(t.skeleton?.bones??[]).indexOf(this.head),d=new Uint8Array(r.count).fill(1);for(let e=0;e<r.count;e++){if(a.fromBufferAttribute(r,e).applyMatrix4(i).toArray(o,e*3),c&&l&&u>=0){let t=0;for(let n=0;n<4;n++)l.getComponent(e,n)===u&&(t+=c.getComponent(e,n));t<.6&&(d[e]=0)}d[e]&&s.expandByPoint(a)}let f=n.index?n.index.array:Uint32Array.from({length:r.count},(e,t)=>t),p=[];for(let e=0;e<f.length;e+=3)d[f[e]]&&d[f[e+1]]&&d[f[e+2]]&&p.push(f[e],f[e+1],f[e+2]);let m=s.max.y-s.min.y,h=new W(0,s.min.y+m*.62,(s.min.z+s.max.z)/2-m*.05),g=s.min.y;for(let e=0,t=-1;e<r.count;e++){let n=o[e*3+1],r=o[e*3+2];d[e]&&Math.abs(o[e*3])<m*.05&&r>s.max.z-m*.24&&(t<0||n<g)&&(g=n,t=r)}return{crownY:s.max.y,chinY:g,browY:g+(s.max.y-g)*.56,earX:s.max.x,center:h,radius:by(o,p,h)}}dress(e,t){let n=e=>e?e.getWorldPosition(new W):new W(0,99,0),r=this.metrics.crownY-this.metrics.chinY,i={eyeL:n(this.eyes.left),eyeR:n(this.eyes.right),chinY:n(this.head).y+this.metrics.chinY,height:r};for(let e of[i.eyeL,i.eyeR])e.z+=.012;let a=e.find(e=>e.geometry.attributes._mask);a&&(this.marks=i.marks=t2(a.geometry.attributes.position.array,a.geometry.attributes._mask.array,i.eyeL,i.eyeR));for(let n of e){let e=n.material,r=null;if(n.name===`Skin`&&n.geometry.attributes._mask){let e=this.metrics.crownY-this.metrics.chinY,n=this.head.getWorldPosition(new W).y+this.metrics.chinY;r=h0(t,{headHeight:e,dissolveTop:n-e*.2,dissolveBottom:n-e*.5,hasMask:!0})}else if(e.name===`eye`){let e=n.geometry.attributes.position,i=Array.from({length:e.count},(t,n)=>Math.hypot(e.getX(n),e.getY(n),e.getZ(n)));r=g0(t,Math.min(...i))}else e.name===`teeth`?(e.color.set(`#c4d2d6`),e.roughness=.22,e.side=2):e.name===`tongue`?(e.color.set(`#6d4350`),e.roughness=.4):e.name===`mouth`?(e.color.set(`#1c1218`),e.side=2):(e.name===`lash`||e.name===`brow`)&&(e.color.set(e.name===`lash`?`#071019`:`#3c5a69`),e.roughness=.55);r&&(n.material=r,e.dispose());let a=!!n.geometry.attributes._mask,o=e.name===`eye`?new fa().setFromBufferAttribute(n.geometry.attributes.position).max.x:1,s=e.name===`eye`||/eye(ball)?/i.test(n.name)?`eye`:e.name===`teeth`||/teeth/i.test(n.name)?`teeth`:[`mouth`,`tongue`,`lash`,`brow`].includes(e.name)?`dark`:`skin`;this.styles.push({mesh:n,portrait:n.material,data:n2(s,a,o,i)})}}setStyle(e){this.style=e;for(let t of this.styles)t.mesh.material=t[e],t.portrait.name===`brow`&&(t.mesh.visible=e===`portrait`)}turn(e,t,n,r){e&&e.quaternion.copy(this.rest.get(e)).multiply(this.q.setFromEuler(this.e.set(-n,t,r)))}applyPose(e){for(let t of this.channels)t.influences[t.index]=t.rest+e.weights[t.name]*t.gain*(1-t.rest);for(let t of this.midBlink){let n=e.weights[`eyeBlink${t.side}`];t.influences[t.index]=4*n*(1-n)}let t=this.neck?.32:0;this.turn(this.neck,e.headYaw*t,e.headPitch*t,e.headRoll*t),this.turn(this.head,e.headYaw*(1-t),e.headPitch*(1-t),e.headRoll*(1-t)),this.turn(this.eyes.left,e.eyeYaw,e.eyePitch,0),this.turn(this.eyes.right,e.eyeYaw,e.eyePitch,0),this.chest&&this.chest!==this.head&&this.chest.position.set(this.chestPos.x,this.chestPos.y+(e.breath-.5)*.0022,this.chestPos.z+(e.breath-.5)*.0012)}report(){let e=new fa().setFromObject(this.scene).getSize(new W),t=e=>e?e.getWorldPosition(new W).toArray():null,n=[];this.scene.traverse(e=>{if(!e.isMesh)return;let t=e.geometry;n.push({name:e.name,material:e.material.name,vertices:t.attributes.position.count,triangles:(t.index?.count??t.attributes.position.count)/3,uv:!!t.attributes.uv,normals:!!t.attributes.normal,skinned:!!e.isSkinnedMesh,morphs:e.morphTargetInfluences?.length??0})});let r=us.filter(e=>!this.supported.has(e)),i=[`Teeth`,`GumsTongue`,`Lashes`,`Brows`,`MouthSocket`].filter(e=>{let t=this.scene.getObjectByName(e)??null;for(;t&&t!==this.head;)t=t.parent;return!!t});return{kind:`glb`,label:this.url.split(`/`).pop()??this.url,ok:uu.every(e=>this.supported.has(e)),bounds:{size:e.toArray(),unit:`m`},up:`+Y`,forward:`+Z`,pivots:{head:t(this.head),neck:t(this.neck),eyeLeft:t(this.eyes.left),eyeRight:t(this.eyes.right)},meshes:n,triangles:n.reduce((e,t)=>e+t.triangles,0),morphs:[...this.supported],missing:r,notes:[...this.notes,`머리를 따라가는 부품: ${i.join(`, `)||`확인 필요`}`]}}dispose(){for(let e of this.styles)e[this.style===`data`?`portrait`:`data`].dispose();s2(this.root),s2(this.scene)}};function s2(e){e.traverse(e=>{if(e.geometry){e.geometry.dispose(),e.skeleton?.dispose();for(let t of Array.isArray(e.material)?e.material:[e.material]){for(let e of Object.values(t))e instanceof cr&&e.dispose();t.dispose()}}}),e.removeFromParent()}var c2={Right:{up:[246,161,160,159,158,157,173],low:[7,163,144,145,153,154,155],corner:[33,133]},Left:{up:[466,388,387,386,385,384,398],low:[249,390,373,374,380,381,382],corner:[263,362]}},l2=[95,88,178,87,14,317,402,318,324,146,91,181,84,17,314,405,321,375,77,90,180,85,16,315,404,320,307,96,89,179,86,15,316,403,319,325],u2=[191,80,81,82,13,312,311,310,415,185,40,39,37,0,267,269,270,409,184,74,73,72,11,302,303,304,408,183,42,41,38,12,268,271,272,407],d2=[61,291,78,308,76,306,62,292],f2=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95],p2=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],m2=[0,-1.6,-2.6],h2=.01,g2=class{reason;kind=`fallback`;root=new gi;head=new gi;metrics;supported;eyes=[];morphed=[];styles=[];neck=new gi;jaw=new gi;style=`portrait`;constructor(e,t=``){this.reason=t,this.root.name=`FallbackAvatar`,this.head.name=`head`,this.head.position.set(0,0,0),this.root.add(this.neck,this.head);let n=Float64Array.from(p0.vertices),r=e=>new W(n[e*3],n[e*3+1],n[e*3+2]);for(let e=0;e<468;e++){let t=n[e*3+1];n[e*3]=n[e*3]*(1-.07*i(-3,-8,t))}for(let[e,t]of[[l2,1],[u2,-1]])for(let r of e){let e=n[r*3+1];n[r*3+1]=e+t*.285*(1-i(.35,1.5,Math.abs(e+4.27)))}let a={Right:r(33).lerp(r(133),.5),Left:r(263).lerp(r(362),.5)},o=1.32;for(let e of[`Left`,`Right`])a[e].y+=.05,a[e].z=(r(c2[e].up[3]).z+r(c2[e].low[3]).z)/2-o-.06;let s=this.faceMesh(n,a,o),c=e=>new W((e.x-m2[0])*h2,(e.y-m2[1])*h2,(e.z-m2[2])*h2),l=s.geometry;this.head.add(s),l.computeBoundingBox();let u=l.boundingBox,d=c(r(152)).y,f=u.max.y,p=new W(0,d+(f-d)*.62,(u.min.z+u.max.z)/2-.008);this.metrics={crownY:f,chinY:d,browY:c(r(105)).y,earX:u.max.x,center:p,radius:by(l.attributes.position.array,l.index.array,p)};let m=f-d,h={eyeL:c(a.Left),eyeR:c(a.Right),chinY:d,height:m};h.eyeL.z+=.012,h.eyeR.z+=.012,h.marks=t2(l.attributes.position.array,l.attributes._mask.array,h.eyeL,h.eyeR),this.wear(s,h0(e,{headHeight:m,dissolveTop:-90,dissolveBottom:-91,hasMask:!0}),n2(`skin`,!0,1,h));for(let t of[`Left`,`Right`]){let n=new nc(new cu(o*h2,48,32).rotateX(Math.PI/2));n.name=`eye${t}`,n.position.copy(c(a[t])),this.wear(n,g0(e,o*h2),n2(`eye`,!1,o*h2)),this.head.add(n),this.eyes.push(n)}this.mouthInside(c,r),this.neckMesh(e,d,m),this.supported=new Set(this.morphed.flatMap(e=>e.names)),this.root.traverse(e=>{e.frustumCulled=!1})}wear(e,t,n){e.material=t,this.styles.push({mesh:e,portrait:t,data:n})}deltas(e,t,n){let r={},a=t=>r[t]=new Float64Array(e.length),o=new Set(l2),s=new Set(u2),c=new Set(d2),l=new Set([...l2,...u2,...d2]),u={x:0,y:(e[40]+e[43])/2,z:e[41]},d=(t,n,r)=>Math.exp(-((e[t*3]-e[n*3])**2+(e[t*3+1]-e[n*3+1])**2+(e[t*3+2]-e[n*3+2])**2)/(r*r)),f=a(`jawOpen`),p=a(`mouthClose`),m=a(`mouthFunnel`),h=a(`mouthPucker`),g=a(`browInnerUp`);for(let t=0;t<e.length/3;t++){let n=e[t*3],r=e[t*3+1],a=e[t*3+2],_=i(u.y+.35,u.y-1,r),v=o.has(t)?1:s.has(t)?0:c.has(t)?.4:_*(1-.75*i(4.5,7.4,Math.abs(n)));o.has(t)&&(v*=1-.45*i(1.2,2.4,Math.abs(n)));let y=.3*v,b=Math.cos(y),x=Math.sin(y),S=r-1.2,C=a- -1.2,w=S*b-C*x-S,T=S*x+C*b-C;f[t*3+1]=w,f[t*3+2]=T,o.has(t)?(p[t*3+1]=-w*.82,p[t*3+2]=-T*.82):s.has(t)?p[t*3+1]=-.3:c.has(t)&&(p[t*3+1]=-w*.6);let E=l.has(t)?1:Math.exp(-((n/2.6)**2)-((r-u.y)/1.5)**2)*i(3,5,a)*.8;h[t*3]=-n*.42*E,h[t*3+1]=-(r-u.y)*.08*E,h[t*3+2]=.72*E,m[t*3]=-n*.3*E,m[t*3+1]=(o.has(t)?-.32:s.has(t)?.22:0)*E,m[t*3+2]=.52*E,g[t*3+1]=.62*(d(t,107,2)+d(t,336,2)+.5*d(t,9,2))}for(let r of[`Left`,`Right`]){let i=r===`Left`?1:-1,o=r===`Left`?291:61,s=r===`Left`?280:50,c=a(`mouthSmile${r}`),l=a(`mouthStretch${r}`),u=a(`eyeBlink${r}`),f=a(`cheekSquint${r}`),p=a(`eyeWide${r}`);for(let t=0;t<e.length/3;t++){let n=d(t,o,2),r=d(t,s,2.4),a=e[t*3];c[t*3]=i*.62*n,c[t*3+1]=.72*n+.28*r,c[t*3+2]=-.28*n+.22*r,l[t*3]=i*.75*n,l[t*3+1]=-.1*n,l[t*3+2]=-.22*n,f[t*3+1]=.4*r*(a*i>0),f[t*3+2]=.16*r}let m=c2[r],h=t[r];m.up.forEach((t,r)=>{let i=m.low[r],a=new W(e[i*3],e[i*3+1]+.04,e[i*3+2]),o=a.clone().sub(h);o.length()<n+.07&&a.copy(h).add(o.setLength(n+.07)),a.toArray().forEach((n,r)=>{u[t*3+r]=n-e[t*3+r]}),p[t*3+1]=.13});for(let t=0;t<e.length/3;t++){if(m.up.includes(t)||m.low.includes(t)||m.corner.includes(t))continue;let n=e[t*3]-h.x,r=e[t*3+1]-h.y,i=Math.exp(-((n/1.5)**2)-((r-.75)/.42)**2);i>.02&&r>0&&(u[t*3+1]=-.42*i,u[t*3+2]=.1*i)}}return r}faceMesh(e,t,n){let r=this.deltas(e,t,n),a=Object.keys(r),o=[...[`Left`,`Right`].map(e=>new Set([...c2[e].up,...c2[e].low,...c2[e].corner])),new Set(f2)],s=p0.triangles,c=[];for(let e=0;e<s.length;e+=3){let t=[s[e],s[e+1],s[e+2]];o.some(e=>t.every(t=>e.has(t)))||c.push(...t)}let l=[Array.from(e),...a.map(e=>Array.from(r[e]))],u=new W(0,2.4,-2.4),d=new W(7.85,10.1,9.1),f=new W,p=new W(0,.05,-1).normalize(),m=new W,h=u.clone().addScaledVector(p,d.z),g=[...p2],_=468;for(let t=1;t<=10;t++){let n=t/10*.985,r=[];p2.forEach(o=>{let s=new W(e[o*3],e[o*3+1],e[o*3+2]),c=s.clone().sub(u),h=c.length();c.normalize(),f.copy(c).applyAxisAngle(m.crossVectors(c,p).normalize(),c.angleTo(p)*n);let g=1/Math.hypot(f.x/d.x,f.y/d.y,f.z/d.z),v=1/Math.hypot(c.x/d.x,c.y/d.y,c.z/d.z),y=i(-2.5,-7,s.y),b=f.multiplyScalar(g+(h-v)*Math.exp(-n*(6+8*y))).add(u),x=_++;r.push(x),l[0].push(b.x,b.y,b.z),a.forEach((e,n)=>{let r=t===1?.5:t===2?.15:0,i=l[n+1];i.push(i[o*3]*r,i[o*3+1]*r,i[o*3+2]*r)})});for(let e=0;e<p2.length;e++){let t=(e+1)%p2.length,n=g[e],i=g[t],a=r[e],o=r[t];c.push(n,i,a,i,o,a)}g=r}let v=_++;l[0].push(h.x,h.y,h.z-.02),a.forEach((e,t)=>l[t+1].push(0,0,0));for(let e=0;e<p2.length;e++)c.push(g[e],g[(e+1)%p2.length],v);let y=new Set([...l2,...u2,...d2]);l.push(Array.from({length:_},(e,t)=>[+!!y.has(t),+(t<468),0]).flat());for(let e=0;e<2;e++)({tri:c,ch:l}=_2(c,l));let b=l[0].length/3,x=new Float32Array(b*3),S=new Float32Array(b*4);for(let e=0;e<b*3;e++)x[e]=(l[0][e]-m2[e%3])*h2;let C=[t.Left,t.Right],w=e[40];for(let e=0;e<b;e++){let[t,n,r]=[l[0][e*3],l[0][e*3+1],l[0][e*3+2]],a=l.at(-1),o=Math.min(...C.map(e=>Math.hypot((t-e.x)/1.7,(n-e.y)/1.1))),s=Math.hypot(t/1.6,(n+1)/2.2),c=Math.hypot(t/3,(n-w)/1.5),u=i(1,3,r),d=Math.exp(-((t/1.5)**2)-((n+1.75)/.5)**2)*u,f=Math.min(...C.map(e=>Math.abs(Math.hypot((t-e.x)/1.55,(n-e.y)/.85)-1)));S.set([i(.25,.9,a[e*3]),1-.42*d-.3*i(.35,0,f)*u-.35*i(-6.5,-8.5,n)*i(3,-1,r),u*(1-i(.9,1.7,Math.min(o,s,c))),i(0,.6,a[e*3+1])],e*4)}let T=new So;T.setAttribute(`position`,new io(x,3)),T.setAttribute(`_mask`,new io(S,4)),T.setIndex(c),T.computeVertexNormals();let E=new Float32Array(b*2);for(let e=0;e<b;e++)E[e*2]=.5+Math.atan2(x[e*3],x[e*3+2]+.02)/(Math.PI*2),E[e*2+1]=x[e*3+1]*4+.5;T.setAttribute(`uv`,new io(E,2));let D=T.attributes.normal.array,O=[],k=[],A=new So;A.setIndex(c),a.forEach((e,t)=>{let n=Float32Array.from(l[t+1],e=>e*h2),r=new Float32Array(b*3);for(let e=0;e<n.length;e++)r[e]=x[e]+n[e];A.setAttribute(`position`,new io(r,3)),A.computeVertexNormals();let i=A.attributes.normal.array,a=new io(n,3);a.name=e,O.push(a),k.push(new io(Float32Array.from(i,(e,t)=>e-D[t]),3))}),A.dispose(),T.morphTargetsRelative=!0,T.morphAttributes.position=O,T.morphAttributes.normal=k;let j=new nc(T);return j.name=`Skin`,j.updateMorphTargets(),this.morphed.push({mesh:j,names:a}),j}mouthInside(e,t){let n=e(t(13)),r=new vu({color:`#1c1218`,side:1,roughness:.8}),i=new nc(new cu(.031,28,18).scale(1,.9,1.05),r);i.name=`MouthPocket`,i.position.copy(n).add(new W(0,-.006,-.0375));let a=n2(`dark`,!1);this.wear(i,r,a),this.head.add(i);let o=(e,t)=>new ou(.0205,.0205,t,40,2,!0,-.95,1.9).scale(1,1,.95).translate(n.x,n.y+e,n.z-.0275),s=(e,t)=>new vu({color:e,roughness:t,side:2}),c=new W(0,(1.2-m2[1])*h2,(-1.2-m2[2])*h2);this.jaw.position.copy(c),this.head.add(this.jaw);let l=new nc(o(.0025,.009)),u=new nc(o(-.0075,.008).translate(-c.x,-c.y,-c.z)),d=new nc(new cu(.014,20,12).scale(1,.42,1.3).translate(n.x-c.x,n.y-.014-c.y,n.z-.032-c.z));l.name=`TeethUpper`,u.name=`TeethLower`,d.name=`Tongue`,this.wear(l,s(`#c4d2d6`,.25),n2(`teeth`,!1)),this.wear(u,s(`#c4d2d6`,.25),n2(`teeth`,!1)),this.wear(d,s(`#6d4350`,.4),n2(`dark`,!1)),this.head.add(l),this.jaw.add(u,d)}neckMesh(e,t,n){let r=[],a=[];for(let e=0;e<=30;e++)for(let o=0;o<=56;o++){let s=e/30,c=o/56*Math.PI*2,l=t+n*.26-s*n*.82,u=i(.55,1,s),d=.045+.105*u**1.5,f=.046+.026*u;if(r.push(Math.sin(c)*d,l-Math.abs(Math.sin(c))**2*u*.018,Math.cos(c)*f-.012+.01*s),e<30&&o<56){let t=e*57+o;a.push(t,t+56+1,t+1,t+1,t+56+1,t+56+2)}}let o=new So;o.setAttribute(`position`,new so(r,3)),o.setIndex(a),o.computeVertexNormals();let s=new nc(o);s.name=`Neck`,this.wear(s,h0(e,{headHeight:n,dissolveTop:t-n*.2,dissolveBottom:t-n*.5,hasMask:!1}),n2(`skin`,!1,1,{eyeL:new W(.03,t+n*.5,0),eyeR:new W(-.03,t+n*.5,0),chinY:t,height:n})),this.neck.add(s)}setStyle(e){this.style=e;for(let t of this.styles)t.mesh.material=t[e]}applyPose(e){for(let{mesh:t,names:n}of this.morphed)n.forEach((n,r)=>{t.morphTargetInfluences[r]=e.weights[n]});this.jaw.rotation.x=e.weights.jawOpen*.3*(1-.8*e.weights.mouthClose),this.head.rotation.set(-e.headPitch,e.headYaw,e.headRoll,`YXZ`);for(let t of this.eyes)t.rotation.set(-e.eyePitch,e.eyeYaw,0,`YXZ`);this.neck.position.y=(e.breath-.5)*.002}report(){let e=[];this.root.updateMatrixWorld(!0),this.root.traverse(t=>{let n=t;if(n.isMesh&&this.styles.some(e=>e.mesh===n)){let t=n.geometry;e.push({name:n.name,material:n.material.name,vertices:t.attributes.position.count,triangles:(t.index?.count??0)/3,uv:!!t.attributes.uv,normals:!!t.attributes.normal,skinned:!1,morphs:n.morphTargetInfluences?.length??0})}});let t=e=>e.getWorldPosition(new W).toArray();return{kind:`fallback`,label:`기본 모델 (코드로 만든 얼굴)`,ok:!0,bounds:{size:new fa().setFromObject(this.root).getSize(new W).toArray(),unit:`m`},up:`+Y`,forward:`+Z`,pivots:{head:t(this.head),jaw:t(this.jaw),eyeLeft:t(this.eyes[0]),eyeRight:t(this.eyes[1])},meshes:e,triangles:e.reduce((e,t)=>e+t.triangles,0),morphs:[...this.supported],missing:us.filter(e=>!this.supported.has(e)),notes:[`고해상도 완성 모델과 똑같은 모습은 아니에요`,...this.reason?[`기본 모델을 쓰는 이유: ${this.reason}`]:[]]}}dispose(){for(let e of this.styles)e[this.style===`data`?`portrait`:`data`].dispose();s2(this.root)}};function _2(e,t){let n=t[0].length/3,r=new Map,i=Array.from({length:n},()=>new Set),a=Array.from({length:n},()=>[]),o=(e,t)=>e<t?`${e}_${t}`:`${t}_${e}`;for(let t=0;t<e.length;t+=3)for(let n=0;n<3;n++){let a=e[t+n],s=e[t+(n+1)%3],c=e[t+(n+2)%3],l=o(a,s),u=r.get(l);i[a].add(s),i[s].add(a),u?u.opp.push(c):r.set(l,{a,b:s,opp:[c],id:0})}for(let e of r.values())e.opp.length===1&&(a[e.a].push(e.b),a[e.b].push(e.a));let s=[...r.values()];s.forEach((e,t)=>{e.id=n+t});let c=t.map(e=>{let t=Array((n+s.length)*3);for(let r=0;r<n;r++)for(let n=0;n<3;n++){let o=e[r*3+n],s=a[r];if(s.length>=2)t[r*3+n]=.75*o+.125*(e[s[0]*3+n]+e[s[1]*3+n]);else{let a=i[r].size,s=a===3?3/16:3/(8*a),c=0;for(let t of i[r])c+=e[t*3+n];t[r*3+n]=o*(1-a*s)+c*s}}for(let n of s)for(let r=0;r<3;r++){let i=e[n.a*3+r]+e[n.b*3+r];t[n.id*3+r]=n.opp.length===2?.375*i+.125*(e[n.opp[0]*3+r]+e[n.opp[1]*3+r]):.5*i}return t}),l=[];for(let t=0;t<e.length;t+=3){let[n,i,a]=[e[t],e[t+1],e[t+2]],s=r.get(o(n,i)).id,c=r.get(o(i,a)).id,u=r.get(o(a,n)).id;l.push(n,s,u,i,c,s,a,u,c,s,c,u)}return{tri:l,ch:c}}var v2={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},y2=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},b2=new xf(-1,1,1,-1,0,1),x2=new class extends So{constructor(){super(),this.setAttribute(`position`,new so([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new so([0,2,0,0,2,0],2))}},S2=class{constructor(e){this._mesh=new nc(x2,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,b2)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},C2=class extends y2{constructor(e,t=`tDiffuse`){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof gu?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=pu.clone(e.uniforms),this.material=new gu({name:e.name===void 0?`unspecified`:e.name,defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new S2(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?e.setRenderTarget(null):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil)),this._fsQuad.render(e)}dispose(){this.material.dispose(),this._fsQuad.dispose()}},w2=class extends y2{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state,a,o;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0),this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},T2=class extends y2{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},E2=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let n=e.getSize(new U);this._width=n.width,this._height=n.height,t=new dr(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:E}),t.texture.name=`EffectComposer.rt1`}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new C2(v2),this.copyPass.material.blending=0,this.timer=new ip}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}w2!==void 0&&(r instanceof w2?n=!0:r instanceof T2&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new U);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,(e=this.renderTarget1.clone()).setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},e4={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},t4=class extends y2{constructor(){super(),this.isOutputPass=!0,this.uniforms=pu.clone(e4.uniforms),this.material=new _u({name:e4.name,uniforms:this.uniforms,vertexShader:e4.vertexShader,fragmentShader:e4.fragmentShader}),this._fsQuad=new S2(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},K.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7?this.material.defines.NEUTRAL_TONE_MAPPING=``:this._toneMapping===5&&(this.material.defines.CUSTOM_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?e.setRenderTarget(null):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil)),this._fsQuad.render(e)}dispose(){this.material.dispose(),this._fsQuad.dispose()}},n4=class extends y2{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new J}render(e,t,n){let r=e.autoClear,i,a;e.autoClear=!1,this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},r4={name:`LuminosityHighPassShader`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new J(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = clamp( texture2D( tDiffuse, vUv ), 0.0, 65504.0 ); // clamp to the half float range to prevent NaN, negative and infinite values from propagating

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},i4=class e extends y2{constructor(e,t=1,n,r){super(),this.strength=t,this.radius=n,this.threshold=r,this.resolution=e===void 0?new U(256,256):new U(e.x,e.y),this.clearColor=new J(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);this.renderTargetBright=new dr(i,a,{type:E,depthBuffer:!1}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new dr(i,a,{type:E,depthBuffer:!1});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let n=new dr(i,a,{type:E,depthBuffer:!1});n.texture.name=`UnrealBloomPass.v`+e,n.texture.generateMipmaps=!1,this.renderTargetsVertical.push(n),i=Math.round(i/2),a=Math.round(a/2)}let o=r4;this.highPassUniforms=pu.clone(o.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new gu({uniforms:this.highPassUniforms,vertexShader:o.vertexShader,fragmentShader:o.fragmentShader}),this.separableBlurMaterials=[];let s=[6,10,14,18,22];i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(s[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new U(1/i,1/a),i=Math.round(i/2),a=Math.round(a/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new W(1,1,1),new W(1,1,1),new W(1,1,1),new W(1,1,1),new W(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=pu.clone(v2.uniforms),this.blendMaterial=new gu({uniforms:this.copyUniforms,vertexShader:v2.vertexShader,fragmentShader:v2.fragmentShader,premultipliedAlpha:!0,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new J,this._oldClearAlpha=1,this._basic=new ds,this._fsQuad=new S2(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.materialHighPassFilter.dispose(),this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),r=Math.round(t/2);this.renderTargetBright.setSize(n,r);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,r),this.renderTargetsVertical[e].setSize(n,r),this.separableBlurMaterials[e].uniforms.invSize.value=new U(1/n,1/r),n=Math.round(n/2),r=Math.round(r/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this._fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this._fsQuad.render(t),s=this.renderTargetsVertical[n];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?t.setRenderTarget(null):t.setRenderTarget(r),this._fsQuad.render(t),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=o}_getSeparableBlurMaterial(e){let t=[],n=e/3;for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(n*n))/n);let r=[],i=[];for(let n=1;n<e;n+=2){let a=t[n],o=n+1<e?t[n+1]:0,s=a+o;r.push((n*a+(n+1)*o)/s),i.push(s)}return new gu({defines:{KERNEL_PAIRS:r.length},uniforms:{colorTexture:{value:null},invSize:{value:new U(.5,.5)},direction:{value:new U(.5,.5)},centerWeight:{value:t[0]},gaussianOffsets:{value:r},gaussianWeights:{value:i}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new gu({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};i4.BlurDirectionX=new U(1,0),i4.BlurDirectionY=new U(0,1);function a4(e){let t=e.reduce((e,t)=>e+t.points.length*2,0),n=e.reduce((e,t)=>e+(t.points.length-1)*6,0),r=new Float32Array(t*3),i=new Float32Array(t*3),a=new Float32Array(t*4),o=new Float32Array(t),s=new Float32Array(t),c=new Uint32Array(n),l=0,u=0,d=new W;for(let t of e)t.points.forEach((e,n)=>{let f=t.points.length;d.subVectors(t.points[Math.min(f-1,n+1)],t.points[Math.max(0,n-1)]).normalize();for(let c of[-1,1])e.toArray(r,l*3),d.toArray(i,l*3),a.set([c,n/(f-1),t.alpha,t.seed],l*4),o[l]=t.gold??0,s[l]=t.width,l++;if(n<f-1){let e=l-2;c.set([e,e+1,e+2,e+1,e+3,e+2],u),u+=6}});let f=new So;return f.setAttribute(`position`,new io(r,3)),f.setAttribute(`aTan`,new io(i,3)),f.setAttribute(`aData`,new io(a,4)),f.setAttribute(`aGold`,new io(o,1)),f.setAttribute(`aWidth`,new io(s,1)),f.setIndex(new io(c,1)),f}function o4(e,t){return new gu({uniforms:{...e,uPx:t.px,uLag:t.lag??{value:new W},...t.uniforms},transparent:!0,depthWrite:!1,depthTest:!0,blending:2,side:2,vertexShader:`
      attribute vec3 aTan; attribute vec4 aData; attribute float aGold; attribute float aWidth;
      uniform float uPx, uTime, uPulse; uniform vec3 uLag;
      varying float vT, vA, vSeed, vGold, vS; varying vec3 vP, vTan, vView;
      void main() {
        vec3 p = position; float t = aData.y, seed = aData.w;
        p += uLag * t * t;
        ${t.move??``}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec3 tv = normalize(normalMatrix * aTan);
        vec3 sideV = normalize(cross(tv, mv.xyz) + vec3(1e-6));
        float px = -mv.z * uPx, hw = max(aWidth, px * 0.62);
        mv.xyz += sideV * aData.x * hw;
        vT = t; vSeed = seed; vGold = aGold; vS = aData.x; vA = aData.z * min(1.0, aWidth / hw); vP = position; vTan = tv; vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      uniform vec3 uGlow, uHair; uniform float uTime, uPulse; ${Object.keys(t.uniforms??{}).map(e=>`uniform float ${e};`).join(` `)}
      varying float vT, vA, vSeed, vGold, vS; varying vec3 vP, vTan, vView;
      void main() {
        float t = vT, seed = vSeed, a = vA * (1.0 - vS * vS * 0.55);
        ${t.shade??``}
        vec3 c = mix(${t.color??`uGlow`}, vec3(0.906, 0.647, 0.374), vGold);
        gl_FragColor = vec4(c * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})}var s4=class{motion;group=new gi;listen={value:0};energy={value:0};particles;particleCount=260;constructor(e,t,n,r,a){this.motion=a;let o=pr(4242),s=e.crownY-e.chinY,c=t.y+e.chinY;this.group.name=`Aura`,this.group.add(this.backdrop(n)),this.group.add(this.collar(n,t,c,s));let l=c-s*.5,u=t.z-.005,d=[];for(let e=0;e<9;e++){let t=.052+e*.0165+(e>5?(e-5)*.006:0),n=[];for(let r=0;r<=128;r++){let i=r/128*Math.PI*2;n.push(new W(Math.cos(i)*t,l+Math.sin(i*2+e)*4e-4,u+Math.sin(i)*t*.62))}d.push({points:n,width:e===4?9e-4:28e-5,alpha:e===4?1.1:.42-e*.03,seed:e/9})}let f=new nc(a4(d),o4(n,{px:r,uniforms:{uListen:this.listen,uEnergy:this.energy},move:`p.y += uListenV * 0.0032 * sin(seed * 34.0 - uTime * 5.2);`,shade:`a *= 0.72 + uListen * (0.35 + 0.65 * (0.5 + 0.5 * sin(seed * 34.0 - uTime * 5.2))) + uEnergy * 0.1;`})),p=f.material;p.uniforms.uListenV=this.listen,p.vertexShader=p.vertexShader.replace(`uniform vec3 uLag;`,`uniform vec3 uLag; uniform float uListenV;`),f.name=`Base`,f.renderOrder=4;let m=new nc(new su(.52,.34),new gu({uniforms:{...n,uListen:this.listen},transparent:!0,depthWrite:!1,blending:2,vertexShader:`varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`uniform vec3 uGlow; uniform float uListen; varying vec2 vU; void main(){ float d = length(vU); float a = pow(max(0.0, 1.0 - d), 2.6) * (0.30 + 0.12 * uListen); gl_FragColor = vec4(uGlow * a, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));m.rotation.x=-Math.PI/2,m.position.set(0,l-.001,u),m.renderOrder=3;let h=[];for(let e=0;e<132;e++){let e=o()*Math.PI*2,t=Math.sign(Math.cos(e))*Math.abs(Math.cos(e))**.8,n=new W(t*(.115+o()*.03),c-s*(.36+.07*o()-.05*(1-Math.abs(t))),u+Math.sin(e)*.05),r=new W(t*(.05+o()*.07),l,u+Math.sin(e)*(.03+o()*.04)),a=[];for(let e=0;e<=14;e++){let t=e/14,o=i(0,1,t);a.push(new W(n.x+(r.x-n.x)*o,n.y+(r.y-n.y)*t,n.z+(r.z-n.z)*o))}h.push({points:a,width:11e-5+o()*1e-4,alpha:.18+o()*.5,seed:o()})}let g=new nc(a4(h),o4(n,{px:r,uniforms:{uListen:this.listen,uEnergy:this.energy},shade:`float run = fract(t - uTime * 0.09 + seed); a *= smoothstep(0.0, 0.35, t) * (0.38 + 0.9 * smoothstep(0.93, 1.0, run) + 0.3 * t + uListen * 0.12 + uEnergy * 0.08);`}));g.name=`Threads`,g.renderOrder=4;let _=[],v=(e,n,r,i,a,o,s,c,l)=>{let u=[];for(let s=0;s<=120;s++){let c=a+(o-a)*(s/120),l=Math.cos(c)*e,d=Math.sin(c)*n;u.push(new W(l*Math.cos(r)-d*Math.sin(r),t.y+.03+l*Math.sin(r)+d*Math.cos(r),i+Math.sin(c)*.02))}_.push({points:u,width:s,alpha:c,seed:_.length/5,gold:l})};v(.232,.176,.36,t.z-.17,-.5,3.75,42e-5,.62,0),v(.232,.176,.36,t.z-.17,3.95,4.9,42e-5,.5,1),v(.285,.15,-.27,t.z-.21,.45,3.4,3e-4,.44,0),v(.285,.15,-.27,t.z-.21,3.65,5.4,3e-4,.32,.55);let y=new nc(a4(_),o4(n,{px:r,shade:`a *= smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.84, 1.0, t)) * (0.75 + 0.35 * smoothstep(0.96, 1.0, fract(t - uTime * 0.03 + seed)));`}));y.name=`Orbit`,y.renderOrder=1,this.particles=this.dust(o,t,n);for(let e of[f,m,g,y,this.particles])e.frustumCulled=!1,this.group.add(e)}backdrop(e){let t=new nc(new su(2,2),new gu({uniforms:e,depthTest:!1,depthWrite:!1,vertexShader:`varying vec2 vU; void main(){ vU = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`,fragmentShader:`uniform vec3 uGlow; varying vec2 vU;
        void main(){ vec2 q = vU * vec2(0.85, 0.9) - vec2(0.0, 0.12); float d = exp(-dot(q, q) * 1.35);
          vec3 c = mix(vec3(0.0009, 0.0052, 0.0092), vec3(0.0030, 0.0168, 0.0296), d); c += uGlow * 0.006 * exp(-dot(q, q) * 4.0);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }`}));return t.name=`Backdrop`,t.renderOrder=-10,t.frustumCulled=!1,t}collar(e,t,n,r){let a=[],o=[],s=[];for(let e=0;e<=22;e++)for(let c=0;c<=120;c++){let l=e/22,u=c/120,d=.2*(1-.35*l)+(Math.PI*2-.4*(1-.35*l))*u,f=(1-Math.cos(d))/2,p=n-r*(.165-.13*f),m=n-r*(.42-.1*f),h=m+(p-m)*l,g=.066+.044*(1-l)**2.2+.008*i(.7,1,l);if(a.push(Math.sin(d)*g*1.02,h,t.z-.004+Math.cos(d)*g*.98+.012*(1-l)),o.push(u,l),e<22&&c<120){let t=e*121+c;s.push(t,t+1,t+120+1,t+1,t+120+2,t+120+1)}}let c=new So;c.setAttribute(`position`,new so(a,3)),c.setAttribute(`uv`,new so(o,2)),c.setIndex(s),c.computeVertexNormals();let l=new nc(c,new gu({uniforms:{...e,uEnergy:this.energy},transparent:!0,depthWrite:!1,side:2,blending:2,vertexShader:`varying vec3 vN, vV; varying vec2 vU; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; vU = uv; gl_Position = projectionMatrix * mv; }`,fragmentShader:`uniform vec3 uGlow; uniform float uEnergy; varying vec3 vN, vV; varying vec2 vU;
        void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
          float ew = fwidth(vU.y), top = 1.0 - smoothstep(0.006, 0.006 + ew * 1.5 + 0.004, 1.0 - vU.y), sw = fwidth(vU.x), edge = 1.0 - smoothstep(0.0012, 0.0012 + sw * 1.6, min(vU.x, 1.0 - vU.x));
          float inner = 1.0 - smoothstep(0.0, ew * 1.4 + 0.004, abs(vU.y - 0.93));
          float a = (0.020 + 0.30 * f + 0.55 * top + 0.40 * edge + 0.12 * inner) * smoothstep(0.02, 0.62, vU.y) * (1.0 + 0.1 * uEnergy);
          gl_FragColor = vec4(uGlow * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment> }`}));return l.name=`Collar`,l.renderOrder=5,l.frustumCulled=!1,l}dust(e,t,n){let r=[],i=[];for(let n=0;n<this.particleCount;n++){let n=.17+e()*.36,a=e()*Math.PI*2;r.push(Math.cos(a)*n*1.35,t.y+Math.sin(a)*n*.8,t.z-.14-e()*.5),i.push(e())}let a=new So;a.setAttribute(`position`,new so(r,3)),a.setAttribute(`aSeed`,new so(i,1));let o=new El(a,new gu({uniforms:{...n,uH:{value:1080},uMotion:this.motion},transparent:!0,depthWrite:!1,blending:2,vertexShader:`attribute float aSeed; uniform float uTime, uH, uMotion; varying float vA; void main(){ vec3 p = position; p.y += uMotion * 0.012 * sin(uTime * (0.12 + aSeed * 0.2) + aSeed * 40.0); p.x += uMotion * 0.008 * cos(uTime * 0.1 + aSeed * 70.0); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float s = (0.0009 + aSeed * aSeed * 0.0017) * uH / -mv.z * 2.0; vA = min(1.0, s / 1.6) * (0.16 + 0.42 * aSeed * aSeed); gl_PointSize = max(1.6, s); }`,fragmentShader:`uniform vec3 uGlow; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.8) * vA; gl_FragColor = vec4(uGlow * a, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));return o.name=`Dust`,o.renderOrder=0,o}setDensity(e){this.particles.geometry.setDrawRange(0,Math.round(this.particleCount*e))}setBufferHeight(e){this.particles.material.uniforms.uH.value=e}update(e,t){let n=1-Math.exp(-e/.18);this.listen.value+=(t.listen-this.listen.value)*n,this.energy.value+=(t.speak-this.energy.value)*(1-Math.exp(-e/.06))}},c4={height:941,halfWidth:502,pitch:30.8},l4=class{target;scene=new wi;camera=new xf(-1,1,1,-1,0,1);mat;constructor(e){this.target=new dr(1024,576,{type:E,samples:4,generateMipmaps:!0,minFilter:v}),this.mat=new gu({depthTest:!1,depthWrite:!1,uniforms:{...e,tFace:{value:this.target.texture},uRes:{value:new U(1,1)},uUnit:{value:1},uCy:{value:0},uBright:{value:1},uListen:{value:0},uEnergy:{value:0},uShift:{value:0},uDetail:{value:1},uFlow:{value:1},uIntro:{value:-1}},vertexShader:`void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:u4});let t=new nc(new su(2,2),this.mat);t.frustumCulled=!1,this.scene.add(t)}setSize(e,t,n){this.mat.uniforms.uRes.value.set(e,t),this.mat.uniforms.uUnit.value=n;let r=Math.min(768,Math.max(360,Math.round(t*.7)));this.target.setSize(Math.max(64,Math.round(r*e/t)),r)}setDetail(e){this.mat.uniforms.uDetail.value=e}setIntro(e){this.mat.uniforms.uIntro.value=e}update(e,t){let n=this.mat.uniforms,r=t=>1-Math.exp(-e/t);n.uListen.value+=(t.listen-n.uListen.value)*r(.18),n.uEnergy.value+=(t.speak-n.uEnergy.value)*r(.06),n.uBright.value=t.brightness,n.uShift.value=t.shift}render(e){e.render(this.scene,this.camera)}dispose(){this.target.dispose(),this.mat.dispose(),this.scene.children[0].geometry.dispose()}},u4=`
precision highp float;
uniform sampler2D tFace; uniform vec2 uRes; uniform float uUnit, uTime, uBright, uListen, uEnergy, uShift, uDetail; uniform vec3 uGlow;
uniform float uIntro;
const float R = ${c4.halfWidth.toFixed(1)}, PITCH = ${c4.pitch.toFixed(1)};

float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + 1.0), f.x), f.y); }

// 얼굴 밝기: p는 참고 사진 단위(중앙이 0,0 / 위가 +)
vec2 face2(vec2 p, float lod) { return textureLod(tFace, p / uUnit / uRes + 0.5, lod).rg; }
float face(vec2 p, float lod) { return textureLod(tFace, p / uUnit / uRes + 0.5, lod).r; }

// 가장자리를 픽셀 너비로 부드럽게 자른 사각형
float box(vec2 d, vec2 half_, float aa) { vec2 q = clamp((half_ - abs(d)) / aa + 0.5, 0.0, 1.0); return q.x * q.y; }

/**
 * 빛 빗줄기 한 겹(위→아래). p는 참고 사진 단위(위가 +), H는 화면 높이(참고 사진 단위).
 * 열마다 얇고 날카로운 빛줄기 코어 + 부드러운 꼬리 + 머리 끝의 동그란 빛방울. 깊이(원경·중경·근경)마다 두께·속도·길이가 다르다.
 */
float rainLayer(vec2 p, float H, float t, float cols, float wmin, float wmax, float tailN, float speed, float gain, float seed) {
  float spanW = 2.5 * H;
  float cu = (p.x / spanW + 0.5) * cols, col = floor(cu);
  float yDown = 0.5 * H - p.y, acc = 0.0;
  for (int k = -1; k <= 1; k++) {
    float id = col + float(k);
    vec2 ra = h22(vec2(id, seed * 37.0 + 3.0)), rb = h22(vec2(id + 71.0, seed * 17.0 + 5.0));
    float xc = ((id + 0.5 + (ra.x - 0.5) * 0.72) / cols - 0.5) * spanW, dx = p.x - xc;
    float w = mix(wmin, wmax, ra.y * ra.y);
    float line = exp(-dx * dx / (w * w)) + 0.34 * exp(-dx * dx / (w * w * 10.0)) + 0.10 * exp(-dx * dx / (w * w * 42.0));
    if (line < 0.003) continue;
    float cs = 0.0;
    for (int s = 0; s < 2; s++) {
      float fs = float(s);
      vec2 rc = h22(vec2(id * 1.63 + fs * 19.7, seed * 53.0 + 1.0));
      float spd = speed * (0.58 + 0.86 * rc.x);
      float len = H * tailN * (0.60 + 0.85 * ra.y);
      float yHead = fract(t * spd * H / (H + len + 40.0) + rc.y * 13.0 + fs * 0.41 + rb.x * 0.13) * (H + len + 40.0) - len - 20.0;
      float d = yHead - yDown;
      if (d >= 0.0 && d <= len) {
        float tail = exp(-d / len * 4.2) * (1.0 - smoothstep(len * 0.86, len, d));
        float head = exp(-(d * d) / ((w * 2.4 + 3.4) * (w * 2.4 + 3.4)));
        float shim = 0.76 + 0.24 * sin(t * 7.0 + rc.x * 36.0 + yDown * 0.05);
        cs += (tail * 0.88 + head * 1.30) * shim;
      }
    }
    acc += cs * line;
  }
  return acc * gain;
}

/** 가늘게 떨어지는 미세한 빛 입자(반짝임) — 빗줄기 사이를 채운다 */
float rainDust(vec2 p, float H, float t) {
  float yDown = 0.5 * H - p.y;
  vec2 uv = vec2(p.x / 24.0 + 0.5, (yDown - t * 240.0) / 24.0), id = floor(uv), f = fract(uv) - 0.5;
  vec2 r = h22(id + 17.0);
  float d = length(f - (r - 0.5) * 0.55);
  float tw = 0.55 + 0.45 * sin(t * 8.0 + r.x * 47.0);
  return smoothstep(0.15, 0.0, d) * step(0.70, r.y) * tw;
}

/** 조각의 깜빡임: 저마다 다른 때에 천천히 켜지고 꺼진다 */
float life(float seed) { float t = uTime * (0.10 + 0.22 * fract(seed * 7.3)) + seed * 17.0; float f = fract(t); return smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.80, 1.0, f)); }

/** 볼 옆과 턱 아래로 흐르는 주름 빛 */
float folds(vec2 p) {
  float x = p.x, y = p.y, m = 0.0;
  m += exp(-pow((y + 272.0 - (x - 282.0) * 1.50) / 17.0, 2.0)) * smoothstep(265.0, 300.0, x) * (1.0 - smoothstep(390.0, 440.0, x));
  m += exp(-pow((y + 392.0 - (x - 240.0) * 0.27) / 15.0, 2.0)) * smoothstep(225.0, 260.0, x) * (1.0 - smoothstep(400.0, 440.0, x)) * 0.8;
  m += exp(-pow((y + 105.0 + (x + 476.0) * 0.62) / 13.0, 2.0)) * smoothstep(-490.0, -455.0, x) * (1.0 - smoothstep(-290.0, -235.0, x)) * 0.8;
  m += exp(-pow((y + 330.0 + (x + 470.0) * 0.22) / 14.0, 2.0)) * smoothstep(-485.0, -450.0, x) * (1.0 - smoothstep(-310.0, -260.0, x)) * 0.7;
  return m * 1.35;
}

/** 흩어진 가로 조각 한 겹. cell: 칸 크기, sz: 조각 크기 범위 */
vec2 dashes(vec2 p, vec2 cell, vec4 sz, float seed, float gain, float snap, float aa) {
  vec2 acc = vec2(0.0); float row = floor(p.y / cell.y), sh = h12(vec2(row, seed)) * cell.x, cx = floor((p.x + sh) / cell.x);
  for (float k = -1.0; k <= 1.0; k += 1.0) {
    vec2 id = vec2(cx + k, row) + seed * 131.0; vec2 a = h22(id), b = h22(id + 71.7);
    vec2 c = vec2((cx + k + 0.15 + 0.7 * a.x) * cell.x - sh, (row + 0.5 + (a.y - 0.5) * 0.35) * cell.y);
    float mid = (floor((c.x + 8.0) / PITCH) + 0.5) * PITCH - 13.1; if (a.y < snap) c.x = mid + (a.x - 0.5) * 9.0; // 대부분의 조각은 줄기 위에 얹혀 있다
    float s = abs(c.x) / R; if (s > 1.0 + 0.012 * b.y) continue;
    vec2 fv = face2(c, 1.6); float f = clamp(fv.x, 0.0, 1.3), edge = smoothstep(0.76, 0.985, s);
    float wave = uListen * 0.30 * smoothstep(0.75, 1.0, sin(length(c - vec2(0.0, -300.0)) * 0.021 - uTime * 4.6));
    float fo = folds(c), prob = 0.34 + 1.05 * f + 0.46 * edge + 0.85 * fo + wave; prob *= 1.0 - 0.74 * clamp(fv.y, 0.0, 1.0);
    if (b.x > prob * gain) continue;
    vec2 q = h22(id + 13.1);
    vec2 hs = 0.5 * vec2(mix(sz.x, sz.y, q.x * q.x) * mix(1.0, 0.68, edge), mix(sz.z, sz.w, q.y));
    float lum = (0.22 + 1.62 * b.y * b.y * b.y + 0.40 * fo + 0.12 * edge) * mix(0.86, 1.12, clamp(f * 1.8 + edge * 0.55, 0.0, 1.0)) * mix(1.0, 0.40, clamp(fv.y, 0.0, 1.0)) * mix(0.35, 1.0, life(a.x + b.y));
    acc.x += box(p - c, hs, aa) * lum * (0.72 + 0.28 * box(p - c, hs * vec2(0.8, 0.5), aa));
    acc.y += exp(-dot((p - c) / (hs + 5.0), (p - c) / (hs + 5.0)) * 1.4) * lum; // 조각 둘레의 옅은 번짐
  }
  return acc;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) * uUnit; float aa = max(uUnit, 0.9);
  float s = abs(p.x) / R, sx = p.x / R;

  // 배경: 왼쪽 위는 검고 오른쪽 아래로 가로로 번진 남색 빛
  vec2 q = p / 941.0;
  float streak = vn(vec2(q.x * 1.3 + 3.0, q.y * 9.0 - q.x * 1.4)) * 0.6 + vn(vec2(q.x * 2.1 + 9.0, q.y * 21.0 - q.x * 2.6)) * 0.4;
  float side = smoothstep(0.50, 0.95, abs(q.x)) , low = (1.0 - smoothstep(-0.42, 0.42, q.y + (q.x > 0.0 ? 0.0 : 0.16)));
  float bg = 0.02 + 1.25 * smoothstep(0.34, 0.78, streak) * low * mix(0.45, 1.0, step(0.0, q.x)) * (1.0 - smoothstep(0.55, 1.05, abs(q.x)));

  float body = 1.0 - smoothstep(0.985, 1.004, s + 0.018 * (h12(vec2(floor(p.y / 4.7), 3.0)) - 0.4)), edgeFall = 1.0 - smoothstep(0.80, 1.0, s);
  // 세로 줄기: 밝은 띠 20 + 어두운 틈 10.8
  float cu = (p.x + 8.0 + uShift) / PITCH, col = floor(cu), fu = fract(cu) * PITCH, cj = h12(vec2(col, 11.0));
  float strip = smoothstep(0.0, aa, fu - 0.4) * (1.0 - smoothstep(0.0, aa, fu - 20.6 - cj * 1.4));
  float tone3 = face(p, 3.0), gap = mix(mix(0.62, 0.40, smoothstep(0.05, 0.45, tone3)), 1.0, strip) * (0.92 + 0.12 * cj);
  // 줄기 안의 희미한 세로 결
  gap *= 1.0 - 0.10 * step(0.5, h12(vec2(floor(p.x / 5.13), 5.0)));

  // 촘촘한 바탕 타일: 크기가 다른 세 겹. 칸 가운데의 얼굴 밝기를 쓴다
  float lum = 0.0, wsum = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i); vec2 cell = i == 0 ? vec2(10.3, 3.1) : i == 1 ? vec2(19.6, 4.7) : vec2(5.2, 2.35);
    float row = floor(p.y / cell.y), off = h12(vec2(row, 40.0 + fi)) * cell.x; vec2 id = vec2(floor((p.x + off) / cell.x), row);
    vec2 c = vec2((id.x + 0.5) * cell.x - off, (row + 0.5) * cell.y);
    float n = h12(id + 200.0 * fi), tw = 0.5 + 0.5 * sin(uTime * (0.5 + 1.6 * n) + n * 60.0);
    float f = face(c, 1.0); float v = f * (0.45 + 0.95 * n * mix(0.75, 1.0, tw)); lum += v; wsum = max(wsum, v);
  }
  lum = mix(lum / 3.0, wsum, 0.42);
  float soft = face(p, 3.0), wide = face(p, 5.0);
  float base = mix(lum * 0.55 + soft * 0.42, soft * 1.05 + lum * 0.28, smoothstep(0.40, 0.85, soft)) * gap;                // 아주 밝은 곳은 결이 녹아 매끈한 빛줄기가 된다
  // 원통 전체에 깔린 옅은 빛
  float amb = (0.105 + 0.070 * vn(vec2(p.x * 0.012, p.y * 0.018 + 4.0)) + 0.05 * edgeFall * (1.0 - smoothstep(-0.5, -0.1, q.y))) * mix(0.62, 1.0, strip) * mix(0.72, 1.0, edgeFall);
  float t1 = h12(vec2(floor((p.x + h12(vec2(floor(p.y / 3.6), 7.0)) * 14.0) / 14.0), floor(p.y / 3.6)));
  float t2 = h12(vec2(floor((p.x + h12(vec2(floor(p.y / 2.4), 9.0)) * 6.0) / 6.0), floor(p.y / 2.4)) + 31.0);
  amb *= (0.56 + 0.58 * t1 + 0.34 * t2) * (1.0 - 0.58 * clamp(face2(p, 1.5).y, 0.0, 1.0));
  float L = base + amb + 0.13 * folds(p) * strip * t1;

  vec2 d = dashes(p, vec2(25.0, 5.3), vec4(5.0, 22.0, 2.0, 3.6), 1.0, 0.74, 0.55, aa);
  d += dashes(p, vec2(13.0, 4.3), vec4(3.0, 10.0, 1.8, 3.0), 2.0, 0.74 * uDetail, 0.0, aa) * 0.80;
  d += dashes(p, vec2(43.0, 8.7), vec4(9.0, 22.0, 3.0, 4.6), 3.0, 0.52, 0.8, aa);
  d += dashes(p, vec2(PITCH, 4.7), vec4(9.0, 21.0, 1.8, 3.6), 4.0, 1.25 * smoothstep(0.03, 0.26, tone3), 1.0, aa) * vec2(0.66, 0.4) * uDetail; // 볼·이마에 겹겹이 쌓이는 조각
  d.x *= mix(mix(0.62, 0.42, smoothstep(0.05, 0.4, tone3)), 1.0, max(strip, smoothstep(0.80, 0.95, s))); // 틈 위에서는 조각도 어두워진다
  L = (L + d.x * 1.06) * body + d.x * 1.06 * (1.0 - body) + d.y * 0.055;
  L += (soft * 0.10 + wide * 0.09) * mix(0.35, 1.0, body);        // 밝은 곳의 은은한 번짐
  L *= uBright * (1.0 + 0.10 * uEnergy * smoothstep(0.25, 0.8, soft + 0.3));
  L = max(L, 0.0); L = L < 0.52 ? L : 1.0 - 0.48 * exp(-(L - 0.52) / 0.48); // 겹친 조각도 저마다 밝기 차이가 남는다

  // 사진의 색 단계: 남색 → 청회색 → 흰빛. 색을 바꾸면 중간 단계의 색만 바뀐다
  vec3 g = uGlow / max(max(uGlow.r, uGlow.g), uGlow.b);
  vec3 c0 = vec3(0.0, 0.006, 0.020), c1 = mix(vec3(0.30), g, 0.92) * vec3(0.066, 0.158, 0.186), c2 = mix(vec3(1.0), g, 0.62) * vec3(0.42, 0.53, 0.545), ch = mix(vec3(1.0), g, 0.40) * vec3(0.79, 0.86, 0.88), c3 = mix(vec3(1.0), g, 0.02);
  vec3 c = L < 0.12 ? mix(c0, c1, L / 0.12) : L < 0.48 ? mix(c1, c2, (L - 0.12) / 0.36) : L < 0.78 ? mix(c2, ch, (L - 0.48) / 0.30) : mix(ch, c3, (L - 0.78) / 0.22);
  vec3 bc = mix(vec3(0.0, 0.004, 0.018), mix(vec3(0.3), g, 0.9) * vec3(0.070, 0.265, 0.36), bg) * (0.35 + 0.65 * side + 0.2);
  c = mix(bc * uBright, c, body) + (1.0 - body) * (c * smoothstep(0.03, 0.4, d.x) + vec3(0.02, 0.05, 0.075) * exp(-max(0.0, s - 1.0) * 14.0));
  c += body * vec3(0.012, 0.050, 0.100) * (1.0 - smoothstep(-0.52, -0.34, q.y)) * (1.0 - s * 0.7) * mix(vec3(0.6), g * 1.05, 0.8);
  if (uIntro >= 0.0) {
    // ── 빛 빗줄기 등장 (위에서 아래로 쏟아지며 홀로그램을 실체화한다)
    float H = uRes.y * uUnit, t = uIntro, topY = 0.5 * H, botY = -0.5 * H;
    float rainEnv = smoothstep(0.0, 0.30, t) * (1.0 - smoothstep(2.28, 3.30, t));
    float rain = 0.0, dust = 0.0;
    if (rainEnv > 0.001) {
      // 원경(가늘고 빠름·흐림) → 중경 → 근경(굵고 길게) 세 겹 시차
      float focus = 0.70 + 0.30 * exp(-p.x * p.x / (620.0 * 620.0));
      rain += rainLayer(p, H, t, 150.0, 0.80, 1.45, 0.16, 0.50, 0.62, 1.0);
      rain += rainLayer(p, H, t, 84.0, 1.10, 1.95, 0.23, 0.74, 0.90, 2.0);
      rain += rainLayer(p, H, t, 40.0, 1.65, 3.10, 0.30, 1.04, 1.25, 3.0);
      rain *= rainEnv * focus;
      dust = rainDust(p, H, t) * rainEnv * focus;
    }
    // 위 → 아래 실체화 스캔(0.16s ~ 2.28s). 스캔이 지난 높이부터 홀로그램이 켜진다
    float sP = clamp((t - 0.16) / 2.12, 0.0, 1.0), e = sP * sP * (3.0 - 2.0 * sP);
    float sy = mix(topY + H * 0.03, botY - H * 0.035, e) + sin(p.x * 0.009 + t * 2.2) * H * 0.005, band = 42.0 + H * 0.013;
    float rv = smoothstep(sy - band, sy + band * 0.55, p.y);
    float front = 1.0 - abs(rv * 2.0 - 1.0); // 전선 한가운데일수록 1
    float flick = (h12(floor(vec2(p.x, p.y) / 5.0) + floor(t * 22.0)) - 0.5) * 0.42;
    rv = clamp(rv + flick * front * 1.7, 0.0, 1.0);
    // 안착 잔광(스캔이 바닥에 닿은 뒤 잠시)
    float lt = t - 2.20, landEnv = lt > 0.0 ? smoothstep(0.0, 0.22, lt) * exp(-lt / 0.62) : 0.0;
    // 등장 전 바탕: 아주 어두운 남색
    vec2 dq = p / (H * 0.9);
    vec3 dark = vec3(0.0006, 0.0020, 0.0042) + vec3(0.0022, 0.0085, 0.0135) * exp(-dot(dq, dq) * 2.2);
    vec3 outc = mix(dark, c, rv);
    // 스캔 전선: 홀로그램의 세로 빛줄기를 따라 밝게 타오르는 빛 + 전선 위로 번지는 잔열
    float edge = exp(-pow((p.y - sy) / (band * 0.52), 2.0)) * (0.50 + 0.50 * vn(vec2(p.x * 0.012, t * 5.0)));
    outc += mix(uGlow, vec3(1.0), 0.32) * edge * (0.07 + 0.40 * strip) * (0.30 + 0.70 * e);
    outc += c * edge * 0.60;
    // 전선 바로 위(이미 켜진 쪽)에만 잔열을 더한다 — 아래(아직 어두운 쪽)에는 새면 안 된다
    float above = smoothstep(sy - 6.0, sy + 28.0, p.y);
    outc += c * above * exp(-max(0.0, p.y - sy) / (H * 0.085)) * 0.32 * (1.0 - 0.55 * e);
    // 바닥 안착 잔광과 미세 빛 입자
    float landY = botY + H * 0.095;
    float land = exp(-pow((p.y - landY) / (H * 0.068), 2.0)) * exp(-pow(p.x / (H * 0.46), 2.0));
    float sp = h12(floor(p / vec2(4.2, 4.2)) + floor(t * 11.0));
    float spark = pow(sp, 30.0) * exp(-pow(p.y - landY, 2.0) / (H * 0.012 * H * 0.012)) * exp(-pow(p.x / (H * 0.52), 2.0)) * 1.6;
    outc += uGlow * land * landEnv * 0.60 + mix(uGlow, vec3(1.0), 0.5) * spark * landEnv;
    // 빛 빗줄기 (더하기 혼합)
    vec3 rc = mix(uGlow, vec3(1.0), 0.62);
    outc += rc * (rain * 0.66 + dust * 0.55) + uGlow * rain * 0.20;
    outc += (h12(gl_FragCoord.xy + 0.5) - 0.5) / 255.0;
    gl_FragColor = vec4(max(outc, 0.0), 1.0);
  } else {
    c += (h12(gl_FragCoord.xy + 0.5) - 0.5) / 255.0;
    gl_FragColor = vec4(c, 1.0);
  }
}`,d4=new W(1,0,0),f4=new W(0,1,0),p4=new W(0,0,1),m4=class{m;group=new gi;lag={value:new W};vel=new W;fibers;fiberIndex;partStart=.98;last={yaw:0,pitch:0};constructor(e,t,n){this.m=e;let r=pr(815);this.group.name=`Hair`;let i=new W;for(let t=1.5;t>.3;t-=.02)if(i.set(0,Math.cos(t),Math.sin(t)),e.center.y+i.y*e.radius(i)>this.hairlineY(0)){this.partStart=t;break}this.group.add(this.cap());let a=[];for(let[e,t,n,i]of[[340,.0025,.0078,.6],[420,.0052,.006,.85],[420,.0078,.0044,1]])for(let o=0;o<e;o++){let s=this.grow(r,o/e,t);s&&a.push({path:s,width:n*(.7+r()*.6),seed:r(),shade:i*(.85+r()*.3)})}let o=new nc(this.ribbons(a),this.clumpMaterial(t));o.name=`HairVolume`,o.castShadow=!0,o.frustumCulled=!1;let s=[];for(let e=0;e<2600;e++){let e=r()<.07,t=this.grow(r,r(),.0085+r()*.0045+(e?.005:0),e);t&&s.push({points:t.p,width:11e-5+r()*16e-5,alpha:.25+r()*.75,seed:r()})}let c=a4(s);this.fiberIndex=c.index.count,this.fibers=new nc(c,o4(t,{px:n,lag:this.lag,color:`uHair`,shade:`
        vec3 L = normalize(vec3(-0.45, 0.75, 0.5)); vec3 V = normalize(-vView);
        float tl = dot(vTan, L), tv = dot(vTan, V);
        float sp = pow(clamp(sqrt(1.0 - tl * tl) * sqrt(1.0 - tv * tv) - tl * tv, 0.0, 1.0), 26.0);
        float tip = smoothstep(0.72, 1.0, t);
        a *= (0.10 + 0.55 * sp + 0.42 * tip * (1.0 + uPulse)) * smoothstep(0.0, 0.05, t) * (1.0 - 0.75 * smoothstep(0.93, 1.0, t));`})),this.fibers.name=`HairStrands`,this.fibers.renderOrder=6,this.fibers.frustumCulled=!1,this.group.add(o,this.fibers)}surface(e,t){return this.m.radius(e)+t}hairlineY(e){let{browY:t,crownY:n,chinY:r}=this.m,a=n-t,o=Math.abs(e),s=n-r,c=t+a*.53-.08*a*i(.1,.7,o),l=t+a*.06,u=r+s*.3;return o<1.25?c+(l-c)*i(.62,1.2,o):l+(u-l)*i(1.62,2.05,o)}grow(e,t,n,r=!1){let{center:a,crownY:o,chinY:s,browY:c}=this.m,l=o-s,u=.105*l,d=new W,f;for(let n=0;;n++){if(n>40)return null;if(t<.52){let t=e(),n=this.partStart-t*(this.partStart+.77);f=e()<.62?-1:1,d.set((u*(1-.5*t)+f*(e()-.35)*.003)/(.5*l),Math.cos(n),Math.sin(n)).normalize()}else{let t=(e()*2-1)*Math.PI,n=e();d.set(Math.sin(t)*Math.sqrt(1-n*n),n*1.25-.42,Math.cos(t)*Math.sqrt(1-n*n)).normalize(),f=d.x>u/(.5*l)*sp(d.y,0,1)?1:-1}let r=a.y+d.y*this.m.radius(d),i=Math.atan2(d.x,d.z);if(r>this.hairlineY(i)+e()*.004)break}let p=[],m=[],h=d.clone().multiplyScalar(this.surface(d,.0022)).add(a),g=new W,_=new W,v=new W,y=e()*6.28,b=(e()-.5)*.34,x=s+l*(.085+.09*e()),S=.25+e()*.35,C=0;for(let e=0;e<44;e++){_.subVectors(h,a);let t=_.length();_.divideScalar(t),p.push(h.clone()),m.push(_.clone());let o=sp(_.y,0,1),s=sp(_.z+.35,0,1.2),u=i(-.1,.5,_.z)*i(c+.24*l,c+.06*l,h.y);v.set(0,0,0).addScaledVector(d4,f*((.95*o+.12)*i(-.75,.15,_.z)+b*.5)).addScaledVector(p4,-(.58*s+.14+1.9*u)+b*.5*o).addScaledVector(f4,-(.22+1.25*(1-o))),v.addScaledVector(d4,.1*Math.sin(C*55+y));let d=i(.045,0,h.y-x),w=Math.abs(_.x);v.addScaledVector(p4,-d*S*.9*w).addScaledVector(_,-d*(r?-.5:.45)),v.addScaledVector(_,-v.dot(_)*(1-.85*d)).normalize(),e===0?g.copy(v).addScaledVector(_,.35).normalize():g.lerp(v,.42).normalize(),h.addScaledVector(g,.0088),C+=.0088,_.subVectors(h,a);let T=_.length();_.divideScalar(T);let E=i(0,.045,C),D=.0055*sp(_.y,0,1)*i(-.9,.2,_.z+.5),O=this.surface(_,.0026+E*(n+D+.004*i(.3,.9,w))),k=_.y<-.1?i(-.1,-.5,_.y):0;if(T<O?h.copy(_).multiplyScalar(O).add(a):h.copy(_).multiplyScalar(T+(O-T)*.35*(1-k)).add(a),h.y<x||_.z>.62&&h.y<c)break}return p.length>5?function(e,t,n){let r={p:[],n:[]};for(let i=0;i<n;i++){let n=i/14*(e.length-1),a=Math.min(e.length-2,Math.floor(n)),o=n-a,s=e[Math.max(0,a-1)],c=e[a],l=e[a+1],u=e[Math.min(e.length-1,a+2)],d=(e,t,n,r)=>.5*(2*t+(n-e)*o+(2*e-5*t+4*n-r)*o*o+(3*t-e-3*n+r)*o*o*o);r.p.push(new W(d(s.x,c.x,l.x,u.x),d(s.y,c.y,l.y,u.y),d(s.z,c.z,l.z,u.z))),r.n.push(t[a].clone().lerp(t[a+1],o).normalize())}return r}(p,m,15):null}cap(){let e=[],t=[],n=[],r=[],a=new W,o=this.m.center;for(let s=0;s<=40;s++)for(let c=0;c<=72;c++){let l=c/72*Math.PI*2-Math.PI,u=s/40*2.3;a.set(Math.sin(l)*Math.sin(u),Math.cos(u),Math.cos(l)*Math.sin(u));let d=this.surface(a,0),f=o.y+a.y*d,p=this.hairlineY(l),m=i(p-.001,p+.012,f);if(a.toArray(t,t.length),o.clone().addScaledVector(a,d-.004+.0052*m).toArray(e,e.length),r.push(m),s<40&&c<72){let e=s*73+c;n.push(e,e+72+1,e+1,e+1,e+72+1,e+72+2)}}let s=[];for(let e=0;e<n.length;e+=3)r[n[e]]+r[n[e+1]]+r[n[e+2]]>.2&&s.push(n[e],n[e+1],n[e+2]);let c=new So;c.setAttribute(`position`,new so(e,3)),c.setAttribute(`normal`,new so(t,3)),c.setIndex(s);let l=new nc(c,new vu({color:`#1f3743`,roughness:.75,side:2}));return l.name=`HairCap`,l.frustumCulled=!1,l}ribbons(e){let t=[],n=[],r=[],a=[],o=[],s=new W,c=new W,l=new W;for(let{path:{p:u,n:d},width:f,seed:p,shade:m}of e){let e=t.length/3;u.forEach((h,g)=>{let _=g/(u.length-1);s.subVectors(u[Math.min(u.length-1,g+1)],u[Math.max(0,g-1)]).normalize(),c.crossVectors(s,d[g]).normalize();let v=f*(.16+.84*i(0,.2,_))*(1-.88*i(.62,1,_));for(let e of[-1,0,1])l.copy(h).addScaledVector(c,e*v).addScaledVector(d[g],e===0?v*.26:0).toArray(t,t.length),l.copy(d[g]).addScaledVector(c,e*.55).normalize().toArray(n,n.length),s.toArray(r,r.length),a.push(e,_,p,m);if(g<u.length-1){let t=e+g*3;o.push(t,t+3,t+1,t+1,t+3,t+4,t+1,t+4,t+2,t+2,t+4,t+5)}})}let u=new So;return u.setAttribute(`position`,new so(t,3)),u.setAttribute(`normal`,new so(n,3)),u.setAttribute(`aTan`,new so(r,3)),u.setAttribute(`aData`,new so(a,4)),u.setIndex(o),u}clumpMaterial(e){return new gu({uniforms:{...e,uLag:this.lag},side:2,vertexShader:`
        attribute vec3 aTan; attribute vec4 aData; uniform vec3 uLag;
        varying vec3 vN, vT, vV; varying vec4 vD; varying float vUp;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position + uLag * aData.y * aData.y, 1.0);
          vN = normalMatrix * normal; vT = normalMatrix * aTan; vV = -mv.xyz; vD = aData; vUp = normal.y; gl_Position = projectionMatrix * mv;
        }`,fragmentShader:`
        uniform vec3 uHair, uGlow; uniform float uPulse;
        varying vec3 vN, vT, vV; varying vec4 vD; varying float vUp;
        float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
        float lobe(vec3 T, vec3 L, vec3 V, float shift, float e, vec3 N) {
          vec3 t = normalize(T + N * shift); float a = dot(t, L), b = dot(t, V);
          return pow(clamp(sqrt(1.0 - a * a) * sqrt(max(0.0, 1.0 - b * b)) - a * b, 0.0, 1.0), e);
        }
        void main() {
          vec3 N = normalize(vN), T = normalize(vT), V = normalize(vV);
          // 다발 안의 가는 결. 멀어지면 평균값으로 풀린다
          float s = vD.x * 7.0 + vD.z * 57.0, i = floor(s), f = fract(s), w = fwidth(s);
          float grain = mix(mix(h1(i), h1(i + 1.0), smoothstep(0.2, 0.8, f)), 0.5, smoothstep(0.4, 1.2, w));
          vec3 K = normalize(vec3(-0.45, 0.75, 0.5)), R = normalize(vec3(0.75, 0.25, -0.62)), R2 = normalize(vec3(-0.85, 0.2, -0.5));
          float dif = clamp(dot(N, K) * 0.55 + 0.45, 0.0, 1.0);
          float sh = (grain - 0.5) * 0.16;
          float s1 = lobe(T, K, V, -0.06 + sh, 60.0, N), s2 = lobe(T, K, V, 0.12 + sh, 14.0, N);
          float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.4);
          float back = pow(clamp(dot(N, R), 0.0, 1.0), 1.6) + pow(clamp(dot(N, R2), 0.0, 1.0), 1.6) * 0.8;
          vec3 base = mix(uHair * vec3(0.10, 0.145, 0.175), uHair * vec3(0.34, 0.42, 0.46), grain * 0.7 + 0.3 * vD.y);
          float depth = vD.w * mix(0.55, 1.0, 1.0 - abs(vD.x) * 0.6);
          vec3 c = base * (0.16 + 0.95 * dif * dif) * depth;
          c += uHair * (s1 * 0.36 + s2 * 0.17) * (0.35 + grain) * depth * clamp(dif * 1.3, 0.0, 1.0);
          c += uGlow * (rim * 0.26 + back * 0.36) * (0.45 + 0.8 * grain) * depth;
          c += uHair * smoothstep(0.78, 1.0, vD.y) * 0.10 * (1.0 + uPulse);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`})}setDensity(e){this.fibers.geometry.setDrawRange(0,Math.floor(this.fiberIndex*e/84)*84)}update(e,t,n){let r=Math.min(e,.05),i=sp((t-this.last.yaw)/Math.max(e,.001),-3,3),a=sp((n-this.last.pitch)/Math.max(e,.001),-3,3);this.last={yaw:t,pitch:n};let o=this.lag.value;this.vel.x+=(-i*.55-o.x*95-this.vel.x*11)*r,this.vel.y+=(a*.18-o.y*95-this.vel.y*11)*r,o.addScaledVector(this.vel,r),o.clampLength(0,.012)}reset(){this.lag.value.set(0,0,0),this.vel.set(0,0,0)}},h4={ice:{glow:`#9bdcff`,tint:`#ffffff`,iris:`#4f9fcb`,hair:`#b4edff`},blue:{glow:`#5aa8ff`,tint:`#d5e4ff`,iris:`#3f7fd8`,hair:`#8fc4ff`},violet:{glow:`#b58cff`,tint:`#ecdfff`,iris:`#8463dd`,hair:`#d3bcff`},gold:{glow:`#ffcf8a`,tint:`#fff0da`,iris:`#b98647`,hair:`#ffe2b4`}},g4=class{uniforms={uGlow:{value:new J(h4.ice.glow)},uTint:{value:new J(h4.ice.tint)},uIris:{value:new J(h4.ice.iris)},uHair:{value:new J(h4.ice.hair)},uPulse:{value:0},uTime:{value:0}};target=h4.ice;tmp=new J;setColor(e){this.target=h4[e]}update(e){let t=1-Math.exp(-e/.13),n=this.uniforms;n.uGlow.value.lerp(this.tmp.set(this.target.glow),t),n.uTint.value.lerp(this.tmp.set(this.target.tint),t),n.uIris.value.lerp(this.tmp.set(this.target.iris),t),n.uHair.value.lerp(this.tmp.set(this.target.hair),t)}},_4=[{dust:1,bloom:1,hair:1,scale:1,shadow:2048,pixels:8294400},{dust:.35,bloom:1,hair:1,scale:1,shadow:2048,pixels:8294400},{dust:.35,bloom:.5,hair:1,scale:1,shadow:1024,pixels:8294400},{dust:.2,bloom:0,hair:.8,scale:1,shadow:1024,pixels:8294400},{dust:.2,bloom:0,hair:.5,scale:1,shadow:1024,pixels:8294400},{dust:.2,bloom:0,hair:.5,scale:.8,shadow:1024,pixels:3686400},{dust:.1,bloom:0,hair:.3,scale:.66,shadow:0,pixels:2073600},{dust:0,bloom:0,hair:.2,scale:.5,shadow:0,pixels:921600}],v4={auto:1,high:0,balanced:3,low:6},y4=class{targetMs;level=v4.auto;slow=0;fast=0;sinceUp=1/0;patience=12;constructor(e=1e3/60){this.targetMs=e}reset(e=v4.auto){this.level=e,this.slow=this.fast=0,this.patience=12,this.sinceUp=1/0}push(e){if(e>1e3)return!1;let t=e/1e3;return this.sinceUp+=t,e>this.targetMs*1.35?(this.slow+=t,this.fast=0):e<this.targetMs*1.08&&(this.fast+=t,this.slow=Math.max(0,this.slow-t*2)),this.slow>1.6&&this.level<_4.length-1?(this.level++,this.slow=this.fast=0,this.sinceUp<10&&(this.patience=Math.min(120,this.patience*2.5)),!0):this.fast>this.patience&&this.level>0&&(this.level--,this.fast=this.slow=0,this.sinceUp=0,!0)}},b4=class e{canvas;host;look=new g4;renderer;scene=new wi;camera=new gf(28,1,.1,6);avatar=null;lost=!1;px={value:.001};motion={value:1};hair=null;aura=null;style=`data`;data;studio=new gi;top=new Cf(`#ffffff`,3.1);topRig=new gi;composer=null;bloom=null;key=new Cf(`#eaf6ff`,1.75);auto=new y4;mode=`auto`;level=v4.auto;safe={top:0,bottom:0};brightness=1;targetBrightness=1;frames=new Float32Array(240);frameAt=0;envTarget=null;viewYaw=0;ro;gpuName;headAt=new W;introT=-1;introPaused=!1;static INTRO_DUR=3.45;constructor(e,t,n,r){this.canvas=e,this.host=t,this.renderer=new f0({canvas:e,antialias:!0,powerPreference:`high-performance`}),this.renderer.toneMapping=4,this.renderer.outputColorSpace=bt,this.renderer.info.autoReset=!1,this.renderer.shadowMap.enabled=!0,this.renderer.shadowMap.type=1;let i=this.renderer.getContext(),a=i.getExtension(`WEBGL_debug_renderer_info`);this.gpuName=String(a?i.getParameter(a.UNMASKED_RENDERER_WEBGL):i.getParameter(i.RENDERER)),e.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),this.lost=!0,n()}),e.addEventListener(`webglcontextrestored`,()=>{this.lost=!1,this.buildEnvironment(),this.applyLevel(),r()}),this.data=new l4(this.look.uniforms),this.lights(),this.buildEnvironment(),this.ro=new ResizeObserver(()=>this.applyLevel()),this.ro.observe(t),this.applyLevel()}lights(){this.key.position.set(-.42,.62,.95),this.key.castShadow=!0;let e=this.key.shadow.camera;e.left=e.bottom=-.2,e.right=e.top=.2,e.near=.4,e.far=2.2,this.key.shadow.radius=5,this.key.shadow.bias=-6e-4,this.key.shadow.normalBias=.0016,this.key.shadow.intensity=.72;let t=new Cf(`#6fb4dc`,.5);t.position.set(.8,.05,.7);let n=new Cf(`#8fd6ff`,2.6);n.position.set(-.85,.3,-.75);let r=new Cf(`#a9e4ff`,3.4);r.position.set(.9,.42,-.68);let i=new Cf(`#4fa8d8`,.35);i.position.set(0,-1,.5),this.studio.add(this.key,this.key.target,t,n,r,i,new rf(`#a7d5ea`,`#10232e`,.42)),this.top.castShadow=!0;let a=this.top.shadow;a.camera.left=a.camera.bottom=-.2,a.camera.right=a.camera.top=.2,a.camera.near=.2,a.camera.far=2,a.mapSize.setScalar(1024),a.radius=6,a.normalBias=.0018,a.bias=-5e-4;let o=new Cf(`#ffffff`,.75);o.position.set(0,.1,1),this.topRig.add(this.top,this.top.target,o),this.scene.add(this.studio,this.topRig)}buildEnvironment(){this.envTarget?.dispose();let e=new wi,t=(t,n,r,i,a)=>{let o=new nc(new su(r,i),new ds({color:new J(t).multiplyScalar(n),side:2}));o.position.set(...a),o.lookAt(0,0,0),e.add(o)};e.add(new nc(new cu(20),new ds({color:`#0b2230`,side:1}))),t(`#e8f6ff`,7,6,5,[-6,6,7]),t(`#9bd4f5`,2.2,4,7,[8,1,4]),t(`#b7e6ff`,8,3,9,[8,3,-7]),t(`#8ccaf0`,6,3,9,[-8,2,-7]),t(`#5fa9d0`,.9,9,4,[0,-7,4]);let n=new ym(this.renderer);this.envTarget=n.fromScene(e,.04),n.dispose(),e.traverse(e=>{e.isMesh&&(e.geometry.dispose(),e.material.dispose())}),this.scene.environment=this.envTarget.texture,this.scene.environmentIntensity=.4}setAvatar(e){this.avatar?.dispose(),this.hair&&s2(this.hair.group),this.aura&&s2(this.aura.group),this.avatar=e,this.scene.add(e.root),e.root.updateMatrixWorld(!0),e.head.getWorldPosition(this.headAt),this.hair=new m4(e.metrics,this.look.uniforms,this.px),e.head.add(this.hair.group),this.aura=new s4(e.metrics,this.headAt,this.look.uniforms,this.px,this.motion),this.scene.add(this.aura.group),e.root.traverse(e=>{e.isMesh&&[`Skin`,`HairVolume`,`HairCap`].includes(e.name)&&(e.castShadow=!0,e.receiveShadow=e.name===`Skin`)}),this.key.target.position.copy(this.headAt),this.key.position.set(-.42,.62,.95).add(this.headAt),this.top.target.position.copy(this.headAt),this.top.position.set(-.05,.98,.56).add(this.headAt),this.setStyle(this.style),this.motion.value>.5?this.replayIntro():(this.introT=-1,this.data.setIntro(-1))}replayIntro(){this.introPaused=!1,this.introT=0,this.data.setIntro(0)}introSeek(e){e===null?this.introPaused=!1:(this.introPaused=!0,this.introT=Math.max(0,e),this.data.setIntro(this.introT))}introInfo(){return{t:this.introT,paused:this.introPaused}}setStyle(e){this.style=e;let t=e===`portrait`;this.avatar?.setStyle(e),this.studio.visible=t,this.topRig.visible=!t,this.hair&&(this.hair.group.visible=t),this.aura&&(this.aura.group.visible=t),this.scene.environmentIntensity=t?.4:0,this.applyLevel()}setQuality(e){this.mode=e,this.level=v4[e],this.auto.reset(this.level),this.applyLevel()}setSafeArea(e){(e.top!==this.safe.top||e.bottom!==this.safe.bottom)&&(this.safe=e,this.frameCamera())}setReducedMotion(e){this.motion.value=+!e,e&&this.introT>=0&&(this.introT=-1,this.data.setIntro(-1))}setBrightness(e){this.targetBrightness=e}setViewYaw(e){this.viewYaw=e*Math.PI/180,this.frameCamera()}applyLevel(){if(this.lost)return;let e=_4[this.level],t=function(e,t,n,r,i){let a=Math.min(2.5,Math.max(.25,n))*r.scale;return a=Math.min(a,Math.sqrt(r.pixels/Math.max(1,e*t)),i/Math.max(e,t,1)),{w:Math.max(1,Math.floor(e*a)),h:Math.max(1,Math.floor(t*a)),ratio:a}}(Math.max(1,this.host.clientWidth),Math.max(1,this.host.clientHeight),window.devicePixelRatio||1,e,this.renderer.capabilities.maxTextureSize);this.renderer.setPixelRatio(1),this.renderer.setSize(t.w,t.h,!1);let n=e.shadow>0;if(this.key.castShadow=n,n&&this.key.shadow.mapSize.x!==e.shadow&&(this.key.shadow.mapSize.setScalar(e.shadow),this.key.shadow.map?.dispose(),this.key.shadow.map=null),this.hair?.setDensity(e.hair),this.aura?.setDensity(e.dust),this.aura?.setBufferHeight(t.h),e.bloom&&this.style===`portrait`)this.composer||(this.composer=new E2(this.renderer,new dr(t.w,t.h,{type:E,samples:4})),this.bloom=new i4(new U(t.w,t.h),.07,.5,.95),this.composer.addPass(new n4(this.scene,this.camera)),this.composer.addPass(this.bloom),this.composer.addPass(new t4)),this.composer.setPixelRatio(1),this.composer.setSize(t.w,t.h),this.bloom.setSize(t.w*e.bloom,t.h*e.bloom);else if(this.composer){for(let e of this.composer.passes)e.dispose();this.composer.dispose(),this.composer=null,this.bloom=null}this.frameCamera()}frameCamera(){let e=Math.max(1,this.host.clientWidth),t=Math.max(1,this.host.clientHeight);this.camera.aspect=e/t,this.px.value=2*Math.tan(this.camera.fov*Math.PI/360)/Math.max(1,this.renderer.domElement.height);let n=this.avatar;n&&(this.style===`data`?this.frameData(n,e,t):this.framePortrait(n,e,t)),this.camera.updateProjectionMatrix()}framePortrait(e,t,n){let r=this.headAt.y+e.metrics.crownY+.018,i=r-(this.headAt.y+e.metrics.chinY),a=Math.tan(this.camera.fov*Math.PI/360),o=Math.max(.35,(n-this.safe.top-this.safe.bottom)/n),s=i/Math.min(.62,o*.8),c=.262/this.camera.aspect,l=Math.max(s,c),u=l/(2*a),d=r+l*Math.max(this.safe.top/n+.015,(o-i/l)*.12+this.safe.top/n)-l/2,f=this.headAt.y+e.metrics.chinY+i*.5,p=this.headAt.z+.05;this.camera.position.set(Math.sin(this.viewYaw)*u,f,p+Math.cos(this.viewYaw)*u),this.camera.lookAt(0,f,p),this.camera.setViewOffset(t,n,0,Math.round((f-d)/l*n),t,n)}frameData(e,t,n){let r=Math.max(.5,1-this.safe.bottom/n)+.045,i=Math.min(1,r/.905),a=Math.max(c4.height/(n*i),1050/t),o=e.metrics.crownY-e.metrics.chinY,s=o/1350,c=n*a*s,l=c/(2*Math.tan(this.camera.fov*Math.PI/360)),u=this.headAt.y+e.metrics.chinY,d=u+o*.5,f=this.headAt.z+.05,p=Math.max(Sy.eyeY/941*i,Math.min(.46,Math.min(r-.02,.908)-640/(n*a))),m=u+o*.5074+c*(p-.5);this.camera.position.set(Math.sin(this.viewYaw)*l,d,f+Math.cos(this.viewYaw)*l),this.camera.lookAt(0,d,f),this.camera.setViewOffset(t,n,0,Math.round((d-m)/c*n),t,n);let h=this.renderer.domElement;this.data.setSize(h.width,h.height,a*t/h.width)}mouthOnScreen(){let e=this.avatar,t=this.host.clientHeight;if(!e)return{middle:0,bottom:0};let n=e.metrics.crownY-e.metrics.chinY,r=this.headAt.y+e.metrics.chinY,i=this.headAt.z+.09,a=e=>(1-new W(this.headAt.x,r+n*e,i).project(this.camera).y)/2*t;return{middle:a(.185),bottom:a(.135)}}render(t,n,r){if(this.lost||!this.avatar)return;let i=t*1e3;this.frames[this.frameAt++%this.frames.length]=i,this.mode===`auto`&&this.auto.push(i)&&(this.level=this.auto.level,this.applyLevel()),this.look.update(t),this.look.uniforms.uTime.value+=t*this.motion.value,this.look.uniforms.uPulse.value=Math.min(.1,r.speak*.1),this.brightness+=(this.targetBrightness-this.brightness)*(1-Math.exp(-t/.13)),this.introT>=0&&(this.introPaused||(this.introT+=t),this.introT>=e.INTRO_DUR?(this.introT=-1,this.data.setIntro(-1)):this.data.setIntro(this.introT));let a=1;if(this.style===`portrait`&&this.introT>=0){let e=Math.min(1,Math.max(0,(this.introT-.25)/1.9));a=.02+.98*(e*e*(3-2*e))}this.renderer.toneMappingExposure=.86*this.brightness*a,wy.value+=((r.talk??0)-wy.value)*(1-Math.exp(-t/.12)),this.avatar.applyPose(n),this.hair?.update(t,n.headYaw,n.headPitch),this.aura?.update(t,r),this.data.update(t,{...r,brightness:this.brightness,shift:0}),this.renderer.info.reset(),this.draw(t)}draw(e){if(this.style===`data`){let e=this.renderer,t=e.toneMapping;e.toneMapping=0,e.setRenderTarget(this.data.target),e.setClearColor(0,1),e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(null),this.data.render(e),e.toneMapping=t}else this.composer?this.composer.render(e):this.renderer.render(this.scene,this.camera)}info(){let e=Math.min(this.frameAt,this.frames.length),t=[...this.frames.subarray(0,e)].sort((e,t)=>e-t),n=n=>t[Math.min(e-1,Math.floor(e*n))]??0,r=this.renderer.domElement,i=e?t.reduce((e,t)=>e+t,0)/e:0;return{css:[this.host.clientWidth,this.host.clientHeight],buffer:[r.width,r.height],dpr:window.devicePixelRatio,ratio:r.width/Math.max(1,this.host.clientWidth),renderer:this.gpuName,software:/swiftshader|llvmpipe|software|basic render/i.test(this.gpuName),level:this.level,mode:this.mode,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,median:n(.5),p95:n(.95),fps:i?1e3/i:0,maxTexture:this.renderer.capabilities.maxTextureSize}}async still(e,t,n){let r=this.renderer.capabilities.maxTextureSize;if(e>r||t>r)throw Error(`이 기기는 한 변에 ${r}픽셀까지 저장할 수 있어요.`);let i=this.host;i.clientWidth,i.clientHeight;let a=this.safe;this.renderer.setSize(e,t,!1),this.composer?.setSize(e,t),this.safe={top:0,bottom:0},this.camera.aspect=e/t;let o=this.px.value;this.px.value=2*Math.tan(this.camera.fov*Math.PI/360)/t,this.camera.clearViewOffset(),this.camera.updateProjectionMatrix(),this.avatar?.applyPose(n),this.draw(0);let s=await new Promise(e=>this.canvas.toBlob(e,`image/png`));if(this.safe=a,this.px.value=o,this.applyLevel(),!s)throw Error(`이미지를 저장하지 못했어요.`);return s}dispose(){if(this.ro.disconnect(),this.avatar?.dispose(),this.hair&&s2(this.hair.group),this.aura&&s2(this.aura.group),this.composer){for(let e of this.composer.passes)e.dispose();this.composer.dispose()}this.envTarget?.dispose(),this.renderer.dispose()}},x4=[`ice`,`blue`,`violet`,`gold`],S4={brightness:[.3,1.2],yaw:[-30,30]},C4=class{state={color:`ice`,brightness:1,yaw:0};listeners=new Set;get(){return{...this.state}}apply(e){let{gesture:t,...n}=e;this.state={...this.state,...n};let r=this.get();for(let t of this.listeners)t(r,e);return r}subscribe(e){return this.listeners.add(e),()=>this.listeners.delete(e)}};function Q(e,t={},...n){let r=document.createElement(e);for(let[e,n]of Object.entries(t))typeof n==`function`?r.addEventListener(e,n):n===!0?r.setAttribute(e,``):n!==!1&&r.setAttribute(e,n);return r.append(...n),r}var w4=(e,t,n=``,r=``)=>Q(`button`,{type:`button`,class:n,...r?{"aria-label":r}:{},click:()=>t()},e);function T4(e,t,n,r){let i=Q(`select`,{change:()=>r(i.value)}),a=(e,t)=>{i.replaceChildren(...e.map(([e,t])=>Q(`option`,{value:e},t))),i.value=t};return a(t,n),{row:Q(`label`,{class:`row`},Q(`span`,{},e),i),set:e=>{i.value=e},fill:a}}function E4(e,t,n,r,i,a,o){let s=Q(`output`,{},a(i)),c=Q(`input`,{type:`range`,min:String(t),max:String(n),step:String(r),input:()=>{s.textContent=a(+c.value),o(+c.value)}});return c.value=String(i),{row:Q(`label`,{class:`row`},Q(`span`,{},e),c,s),set:e=>{c.value=String(e),s.textContent=a(e)}}}function e3(e,t,n){let r=Q(`input`,{type:`checkbox`,change:()=>n(r.checked)});return r.checked=t,Q(`label`,{class:`row check`},Q(`span`,{},e),r)}var t3=new URL(`./data/`,document.baseURI).href,n3=new URL(`../data/`,document.baseURI).href,r3=[],i3=new Map,a3=new Set;function o3(e){let t=e,n=i3.get(t);if(n)return n;let r=(async()=>{let n=performance.now();try{let r=await fetch(e,{cache:`force-cache`});if(!r.ok){if(r3.push({url:e,ms:performance.now()-n,ok:!1,cached:!1}),r.status===404)return null;throw Error(`HTTP ${r.status}`)}let i=await r.json();return a3.add(t),r3.push({url:e,ms:performance.now()-n,ok:!0,cached:!1}),i}catch(r){return console.warn(`[LUMI] 데이터를 불러오지 못했어요:`,e,r),i3.delete(t),r3.push({url:e,ms:performance.now()-n,ok:!1,cached:!1}),null}})();return i3.set(t,r),r}async function s3(e,t){let n=`js:${e}`,r=i3.get(n);if(r)return r;let i=(async()=>{let r=performance.now();try{let i=await fetch(e,{cache:`force-cache`});if(!i.ok)return r3.push({url:e,ms:performance.now()-r,ok:!1,cached:!1}),null;let a=await i.text(),o=a.indexOf(`${t}=`),s=a.indexOf(`{`,o>=0?o:0);if(s<0)return null;let c=a.slice(s).trim().replace(/;\s*$/,``),l=JSON.parse(c);return a3.add(n),r3.push({url:e,ms:performance.now()-r,ok:!0,cached:!1}),l}catch(t){return console.warn(`[LUMI] JS 데이터를 읽지 못했어요:`,e,t),i3.delete(n),r3.push({url:e,ms:performance.now()-r,ok:!1,cached:!1}),null}})();return i3.set(n,i),i}function c3(e){let t=0;for(let n of String(e||``).toUpperCase())t+=n.charCodeAt(0);return String(t%64).padStart(2,`0`)}var l3=class{index=null;sectorMap=new Map;krPromise=null;usFundPromise=null;usUnivPromise=null;usFin12Promise=null;extrasKrPromise=null;extrasUsPromise=null;krProductsPromise=null;usProductsPromise=null;dartDocsPromise=null;dartFinPromise=null;dartCashPromise=null;seedPromise=null;seed=null;async loadIndex(){if(this.index)return this.index;let e=await o3(`${t3}search-index.json`);if(e){this.index=e;for(let t of e.sectors||[])this.sectorMap.set(t.id,t)}return e}async loadSeed(){return this.seedPromise||=o3(`${n3}company-seed.json`).then(e=>this.seed=e??null),this.seedPromise}usUniverse(){return this.usUnivPromise||=o3(`${n3}us-universe.json`).then(e=>e?.companies??null),this.usUnivPromise}sector(e){return e?this.sectorMap.get(e)??null:null}krResolved=null;krAll(){return this.krPromise||=o3(`${n3}companies-kr.json`).then(e=>this.krResolved=e),this.krPromise}krPeek(e){return this.krResolved?.[e]??null}async krCompany(e){return(await this.krAll())?.[e]??null}usFund(){return this.usFundPromise||=o3(`${t3}us-fundamentals.json`),this.usFundPromise}async usCompany(e){return(await this.usFund())?.companies?.[e.toUpperCase()]??null}usFin12(){return this.usFin12Promise||=o3(`${n3}us-financials.json`).then(e=>e?.companies??null),this.usFin12Promise}extrasKr(){return this.extrasKrPromise||=s3(`${n3}company-extras.js`,`window.SRS_EXTRAS`),this.extrasKrPromise}async krExtras(e){return(await this.extrasKr())?.kr?.[e]??null}extrasUs(){return this.extrasUsPromise||=o3(`${n3}company-extras-us.json`).then(e=>e?.companies??null),this.extrasUsPromise}async usExtras(e){return(await this.extrasUs())?.[e.toUpperCase()]??null}krProducts(){return this.krProductsPromise||=o3(`${n3}companies-products.json`).then(e=>e?.companies??null),this.krProductsPromise}async krProduct(e){return(await this.krProducts())?.[e]??null}usProducts(){return this.usProductsPromise||=o3(`${n3}companies-products-us.json`).then(e=>e?.companies??null),this.usProductsPromise}async usProduct(e){return(await this.usProducts())?.[e.toUpperCase()]??null}dartDocs(){return this.dartDocsPromise||=o3(`${n3}dart/kr-docs.json`),this.dartDocsPromise}async dartDoc(e){return(await this.dartDocs())?.[e]??null}dartFin(){return this.dartFinPromise||=o3(`${n3}dart/kr-fin.json`),this.dartFinPromise}dartCash(){return this.dartCashPromise||=o3(`${n3}dart/kr-cash.json`),this.dartCashPromise}async shard(e,t,n){return(await o3(`${n3}${e}/${t}/${c3(n)}.json`))?.c?.[n]??null}quarters(e,t){return this.shard(`quarters`,e,t)}intel(e,t){return this.shard(`intel`,e,t)}research(e,t){return this.shard(`research`,e,t)}sectorRec(e,t){return this.shard(`sectors`,e,t)}enrichment(e,t){return this.shard(`enrichment`,e,t)}async dartFilings(e){return(await o3(`${n3}dart/kr-filings/${c3(e)}.json`))?.c?.[e]??null}async preloadCore(){await this.loadIndex(),setTimeout(()=>{this.warmBackground(),Promise.allSettled([this.loadSeed(),this.usUniverse(),this.dartDocs(),this.dartFin(),this.dartCash()])},650)}warmBackground(){setTimeout(()=>{Promise.allSettled([this.krAll(),this.usFund(),this.usFin12()])},0)}warmCompany(e,t){setTimeout(()=>{Promise.allSettled([this.sectorRec(e,t),this.intel(e,t),this.research(e,t),this.quarters(e,t),this.enrichment(e,t)]),Promise.allSettled(e===`kr`?[this.dartFilings(t),this.krExtras(t)]:[this.usExtras(t)])},250)}isCached(e){for(let t of a3)if(t.includes(e))return!0;return!1}},u3={KRW:`원`,USD:`달러`,EUR:`유로`,JPY:`엔`,CNY:`위안`,TWD:`대만달러`,DKK:`덴마크 크로네`,GBP:`파운드`,CAD:`캐나다달러`,AUD:`호주달러`,HKD:`홍콩달러`,CHF:`스위스 프랑`,SEK:`스웨덴 크로나`,NOK:`노르웨이 크로네`,BRL:`브라질헤알`,INR:`인도루피`,SGD:`싱가포르달러`,ZAR:`남아프리카랜드`,MXN:`멕시코페소`,ILS:`이스라엘셰켈`,PLN:`폴란드즈워티`,KRX:`원`,KR:`원`},d3={KRW:`₩`,USD:`$`,EUR:`€`,JPY:`¥`,CNY:`¥`,GBP:`£`,TWD:`NT$`,HKD:`HK$`,CAD:`C$`,AUD:`A$`,CHF:`CHF `},f3={원:`KRW`,달러:`USD`,유로:`EUR`,엔:`JPY`,위안:`CNY`,대만달러:`TWD`,파운드:`GBP`,"덴마크 크로네":`DKK`,"스위스 프랑":`CHF`,캐나다달러:`CAD`,호주달러:`AUD`,홍콩달러:`HKD`};function p3(e,t){let n=String(e||``).trim().toUpperCase();if(n&&n!==`KRX`&&n!==`KR`)return n===`KR`?`KRW`:n;if(n===`KR`||n===`KRX`)return`KRW`;let r=String(t||``).trim();if(r){if(r.includes(`억원`)||r.includes(`백만원`)||r.includes(`원`))return`KRW`;for(let[e,t]of Object.entries(f3))if(r.includes(e))return t;let e=r.match(/^([A-Z]{3})/);if(e)return e[1]}return`USD`}function $(e,t=1){return Number.isFinite(e)?e.toLocaleString(`ko-KR`,{maximumFractionDigits:t,minimumFractionDigits:0}):`—`}function m3(e,t,n=!1){if(e==null||!Number.isFinite(e))return`확인된 데이터 없음`;let r=p3(t),i=r===`KRW`?`원`:u3[r]??r,a=Math.abs(e),o=e<0?`-`:``;if(r===`KRW`){if(a>=1e4){let e=Math.floor(a/1e4),t=a-e*1e4;Math.round(t)>=1e4&&(e+=1,t-=1e4);let r=Math.round(t);return n||r===0?r===0?`${o}${$(e,0)}조 ${i}`:`${o}${$(e,0)}조 ${$(r,0)}억 ${i}`:`${o}${$(e,0)}조 ${$(t,1)}억 ${i}`}return a>=1?`${o}${$(a,+!n)}억 ${i}`:`${o}${$(a*1e4,0)}만 ${i}`}if(a>=1e4){let e=Math.floor(a/1e4),t=a-e*1e4;return`${o}${$(e,0)}조 ${$(t,+!n)}억 ${i}`}if(a>=1){let e=Math.floor(a),t=Math.round((a-e)*1e4);return n?t>0?`${o}${$(e,0)}억 ${$(t,0)}만 ${i}`:`${o}${$(e,0)}억 ${i}`:`${o}${$(a,1)}억 ${i}`}let s=a*1e4;return n?`${o}${$(Math.round(s),0)}만 ${i}`:`${o}${$(s,s>=100?0:1)}만 ${i}`}function h3(e,t,n,r=!1){return e==null||!Number.isFinite(e)?`확인된 데이터 없음`:m3(e*function(e){let t=String(e||`억원`);return t.includes(`억원`)||t.includes(`억 원`)?1:t.includes(`백만원`)?1e-4:t.includes(`천원`)?1e-7:t.includes(`백만`)?.01:t.includes(`십억`)?10:(t.includes(`억`),1)}(t),n,r)}function g3(e){if(!e)return null;let t=String(e).replace(/,/g,``).match(/([\d.]+)\s*조/),n=String(e).replace(/,/g,``).match(/([\d.]+)\s*억/),r=0,i=!1;if(t&&(r+=Number(t[1])*1e4,i=!0),n&&(r+=Number(n[1]),i=!0),!i){let t=Number(String(e).replace(/,/g,``));return Number.isFinite(t)?t:null}return r}function _3(e,t){if(e==null||!Number.isFinite(e))return`확인된 데이터 없음`;let n=p3(t);if(n===`KRW`)return`${Math.round(e).toLocaleString(`ko-KR`)}원`;let r=d3[n];return r?`${r}${e.toLocaleString(`en-US`,{minimumFractionDigits:2,maximumFractionDigits:2})}`:`${e.toLocaleString(`en-US`,{maximumFractionDigits:2})} ${n}`}function v3(e,t){if(e==null||!Number.isFinite(e))return`확인된 데이터 없음`;let n=p3(t);if(n===`KRW`)return`${$(e,0)}원`;let r=d3[n];return r?`${r}${e.toLocaleString(`en-US`,{minimumFractionDigits:2,maximumFractionDigits:2})}`:`${e.toLocaleString(`en-US`,{maximumFractionDigits:2})} ${n}`}function y3(e,t=1){return e==null||!Number.isFinite(e)?`확인된 데이터 없음`:`${e>=0?``:`-`}${Math.abs(e).toFixed(t)}%`}function b3(e,t){return e==null||t==null||!Number.isFinite(e)||!Number.isFinite(t)||t===0?null:(e/t-1)*100}function x3(e){return e==null||!Number.isFinite(e)?`확인된 데이터 없음`:`${e>=0?`+`:`-`}${Math.abs(e).toFixed(1)}%`}function S3(e){return e==null||!Number.isFinite(e)?`확인된 데이터 없음`:`${$(e,2)}배`}function C3(e){let t=String(e||``);return t=t.replace(/https?:\/\/\S+/g,``),t=t.replace(/\b\d{8,14}\b/g,`접수번호`),t=t.replace(/\bCY\s?(20\d{2})\s?Q([1-4])\b/gi,`$1년 $2분기`),t=t.replace(/\b(20\d{2})\s?Q([1-4])\b/gi,`$1년 $2분기`),t=t.replace(/\bFY\s?(20\d{2})\b/gi,`$1 회계연도`),t=t.replace(/\bQ([1-4])\b/gi,(e,t)=>`${t}분기`),t=t.replace(/\bH1\b/gi,`상반기`).replace(/\bH2\b/gi,`하반기`),t=t.replace(/(\d)\s?%/g,`$1퍼센트`),t=t.replace(/(\d)\s?‰/g,`$1퍼밀`),t=t.replace(/\$\s?([\d,.]+)\s?([BMK])?\b/g,(e,t,n)=>{let r=Number(t.replace(/,/g,``));return Number.isFinite(r)?n===`B`?`${$(r*10,1)}억 달러`:n===`M`?`${$(r*.1,1)}억 달러`:n===`K`?`${$(r*1e5,0)}달러`:`${t}달러`:t}),t=t.replace(/€\s?([\d,.]+)\s?([BMK])?\b/g,(e,t,n)=>{let r=Number(t.replace(/,/g,``));return Number.isFinite(r)?n===`B`?`${$(r*10,1)}억 유로`:n===`M`?`${$(r*.1,1)}억 유로`:`${t}유로`:t}),t=t.replace(/(\d)\s?%/g,`$1퍼센트`),t=t.replace(/\bvs\.?\b/gi,`대`),t=t.replace(/\s?&\s?/g,` 그리고 `),t=t.replace(/·/g,`, `),t=t.replace(/[「」『』]/g,``),t=t.replace(/\(([^())]*)\)/g,` $1 `),t=t.replace(/\s+/g,` `).trim()}function w3(e){let t=e.trim().slice(-1);if(!t)return!1;let n=t.charCodeAt(0);return n>=44032&&n<=55203?(n-44032)%28!=0:/[a-z]/i.test(t)?!/[aeiouy]/i.test(t)||/[lmnr]/i.test(t)&&t===t.toUpperCase():/[0-9]/.test(t)?/[013678]/.test(t):!1}function T3(e){return`${e}${w3(e)?`은`:`는`}`}function E3(e,t=150){let n=String(e||``).replace(/\s+/g,` `).trim();if(!n)return``;if(n.length<=t)return n;let r=n.slice(0,t),i=r.match(/^(.+?[.!?])(\s|$)/);if(i&&i[1]&&i[1].length>=20)return i[1];let a=r.lastIndexOf(`, `);return a>t*.6?`${r.slice(0,a)}.`:`${r.slice(0,t-1)}…`}function e6(e){let t=[],n=String(e||``).replace(/\s+/g,` `).trim().split(/(?<=[.!?。])\s+/).filter(Boolean);for(let e of n){if(e.length<=72){t.push(e);continue}let n=e.split(/(?<=[,、;])(?!\d)\s*/).filter(e=>e.trim()),r=``;for(let e of n)(r+` `+e).length>64&&r?(t.push(r.trim()),r=e):r=r?`${r} ${e}`:e;r.trim()&&t.push(r.trim())}return t.map(e=>e.trim()).filter(Boolean)}var t6=e=>e?`https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${e}`:``,n6=e=>e?`https://www.sec.gov/edgar/browse/?CIK=${e}`:``;function r6(e,t=180){let n=String(e??``).replace(/\s+/g,` `).trim();return n.length>t?`${n.slice(0,t-1)}…`:n}function i6(e){let t=new Set,n=[];for(let r of e)if(r.url&&/^https:\/\//.test(r.url)&&!t.has(r.url)&&(t.add(r.url),n.push(r),n.length>=8))break;return n}function a6(e){return e.toLowerCase().replace(/\s+/g,``)}function o6(e){return e.replace(/(의|은|는|이|가|을|를|에|에서|와|과|도|로|으로|만|까지|랑|하고)$/,``)}var s6=new Set([`vs`,`or`,`and`,`the`,`inc`,`corp`,`co`,`ltd`,`plc`]);function c6(e,t,n=4){let r=t.toLowerCase(),i=a6(t);if(!i)return[];let a=[],o=``;for(let e of r)` ,.;:!?()[]{}"'/·~+-	
\r`.includes(e)?(o&&a.push(o),o=``):o+=e;o&&a.push(o);let s=a.filter(e=>e.length>=2).map(e=>a6(e)).filter(e=>e.length>=1),c=[],l=new Set,u=e=>{for(let t of e){let e=null;for(let n of t.a){let a=a6(n);if(a.length<2)continue;let o=/^[a-z0-9.]+$/.test(a),c=!1,l=!1,u=1e9;if(o){if(s6.has(a))continue;let e=RegExp(`(^|[^a-z0-9])`+a.split(`.`).join(`\\.`)+`(?=$|[^a-z0-9])`,`i`).exec(r);e&&(c=!0,u=e.index+e[1].length,l=s.some(e=>e===a||e.startsWith(a)&&e.length-a.length<=2&&!/^[a-z0-9]/.test(e.slice(a.length))))}else{let e=i.indexOf(a);if(e>=0)c=!0,u=e,l=s.some(e=>e===a||e.startsWith(a)&&e.length-a.length<=2&&!/^[a-z0-9]/.test(e.slice(a.length)));else for(let e of s){let t=o6(e);if(!(t.length<2)&&a.startsWith(t)){c=!0;break}}}if(!c)continue;let d={e:t,exact:l,pos:u,alias:a};(!e||d.exact&&!e.exact||d.exact===e.exact&&d.alias.length>e.alias.length||d.exact===e.exact&&d.alias.length===e.alias.length&&d.pos<e.pos)&&(e=d)}e&&!l.has(t.m+`:`+t.k)&&(l.add(t.m+`:`+t.k),c.push(e))}};return u(e.kr),u(e.us),c.sort((e,t)=>Number(t.exact)-Number(e.exact)||(e.pos===t.pos?e.pos===1e9&&t.pos===1e9?e.e.n.length-t.e.n.length||e.alias.length-t.alias.length:t.alias.length-e.alias.length:e.pos-t.pos)),c.slice(0,n)}function l6(e){return{market:e.m,key:e.k,name:e.n,en:e.en,ticker:e.m===`us`?e.k:void 0,code:e.m===`kr`?e.k:void 0}}function u6(e){let t=e.toLowerCase(),n=e=>e.test(t),r=t.replace(/매출\s?비중|매출\s?구성/g,``),i=t.replace(/목표주가|목표가/g,``),a=(()=>{if(/1\s*[~\-–]\s*4\s*분기|분기별|분기\s?추이|최근\s?4\s?분기|네\s?분기|4개\s?분기/.test(t))return`ALL`;if(/상반기/.test(t))return`H1`;if(/하반기/.test(t))return`H2`;let e=t.match(/(?:^|[^\d])([1-4])\s*분기|(?:^|[^a-z0-9])q\s?([1-4])(?:[^0-9]|$)|([1-4])\s?q(?:[^0-9]|$)/i);return e?Number(e[1]??e[2]??e[3]):/분기/.test(t)||/실적/.test(t)?`latest`:null})(),o=t.match(/(20\d{2})\s*년?/),s=o?Number(o[1]):null,c=/연간|연\s?실적|년\s?실적|한\s?해|사업\s?연도/.test(t)&&!/([1-4])\s*분기|q\s?[1-4]|분기/.test(t);return{unit:n(/단위|통화|환율|화폐|원화로|달러로|유로로|환산|어느\s?통화/),dart:n(/dart|다트|공시|전자공시|접수번호|사업보고서|분기보고서|반기보고서|공시목록|10-?k|10-?q|20-?f|40-?f|8-?k|6-?k|edgar|파일링/),news:n(/뉴스|외신|기사|보도|최근\s?소식|이슈|동향/),research:n(/리서치|리포트|목표주가|목표가|투자의견|컨센서스|애널리스트|증권사|전망치/),products:n(/제품|품목|매출\s?비중|매출비중|부문|사업부|무엇을\s?만|뭘\s?만|뭐\s?만들|사업\s?구성|세그먼트|사업\s?내용|주요\s?사업/),overview:n(/개요|소개|어떤\s?회사|무슨\s?회사|회사\s?정보|기업\s?정보|업종|섹터|어떤\s?기업/),orders:n(/수주|백로그|수주잔고|납품\s?계약/),rd:n(/r\s?&\s?d|연구\s?개발|연구개발|\brd\b/),risk:n(/리스크|위험|우려|규제|악재/),scenario:n(/시나리오|bear|base|bull/),price:(e=>/주가|시가총액|시총|밸류|per\b|pbr\b|배당|현재가|주당|52주|eps|bps|고가|저가/.test(e))(i),finance:(e=>/실적|재무|매출|영업이익|순이익|이익|자산|부채|자본|현금|현금흐름|capex|fcf|roe|분기|연간|상반기|하반기|매출액|영업이익률/.test(e))(r),quarter:c?null:a,year:s}}var d6=class{data;constructor(e){this.data=e}async preload(){await this.data.preloadCore()}async answer(e){let t=e.trim(),n=await this.data.loadIndex();if(!n)return this.errorAnswer(`기업 데이터 인덱스를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 물어봐 주세요.`);let r=t.toLowerCase();if(!t||/^(안녕|하이|반가|헬로|hello|hi\b|루미야?$)/i.test(t)||/뭐\s?할\s?수|무엇을\s?물어|도움말|사용법|예시|어떻게\s?물어|누구야|자기소개/.test(r))return this.helpAnswer();let i=/\bvs\.?\b|대\s*비교|비교|차이점|차이를|어느\s?쪽|어느게|뭐가\s?더|누가\s?더/.test(r),a=c6(n,t,6);if(i&&a.length>=2)return this.compareAnswer(a[0].e,a[1].e);if(!a.length)return{intent:[`not_found`],title:`기업을 찾지 못했어요`,subtitle:`국내 ${n.meta.counts?.kr??0}개 · 해외/ADR ${n.meta.counts?.us??0}개 종목 색인`,say:`어느 기업인지 찾지 못했어요. 회사 이름이나 티커로 다시 물어봐 주세요. 예를 들어 삼성전자 3분기 실적은, 하고 물어보시면 돼요.`,blocks:[{type:`missing`,text:`질문에서 종목을 찾지 못했어요 — "${r6(t,60)}"`},{type:`chips`,label:`이렇게 물어보세요`,items:f6}],sources:[],chips:f6,datasets:[`search-index`],asOf:n.meta.asOf};if(a.length>1&&!a[0].exact&&!i&&!a[1].exact){let e=[...a].sort((e,t)=>e.e.n.length-t.e.n.length).slice(0,4).map(e=>e.e.n+(e.e.m===`us`&&e.e.n!==e.e.k?` (${e.e.k})`:``));return{intent:[`clarify`],title:`어느 기업을 말씀하시는 건가요?`,say:`여러 기업이 검색됐어요. ${e.slice(0,3).join(`, `)} 중 어느 기업인지 골라 주세요.`,blocks:[{type:`text`,text:`비슷한 이름의 기업이 여러 곳 있어요. 아래에서 골라 주세요.`},{type:`chips`,label:`후보`,items:e}],sources:[],chips:e,datasets:[`search-index`],asOf:n.meta.asOf}}let o=a[0].e;return this.companyAnswer(o,t,u6(t))}helpAnswer(){let e=this.data.index;return{intent:[`help`],title:`LUMI · 기업분석 Q&A`,subtitle:`실데이터 연결 · 국내 ${e?.meta.counts?.kr??`—`} · 해외/ADR ${e?.meta.counts?.us??`—`} 종목`,say:`안녕하세요, 기업분석 홀로그램 루미예요. 삼성전자 3분기 실적은, 오뚜기 공시와 제품, 엔비디아 실적과 최근 뉴스처럼 물어보시면 실제 공시와 재무 데이터로 바로 답해 드려요. 두 기업을 비교해 달라고 해도 돼요.`,blocks:[{type:`text`,text:`국내·해외 전 종목 재무제표, 분기 실적, DART·SEC 공시, 뉴스·외신, 증권사 리포트, 제품 구성을 실데이터에서 찾아 답해요. 확인되지 않은 숫자는 지어내지 않고 "확인된 데이터 없음"으로 표시합니다.`},{type:`chips`,label:`이렇게 물어보세요`,items:f6}],sources:[],chips:f6,datasets:[`search-index`],asOf:e?.meta.asOf}}errorAnswer(e){return{intent:[`error`],title:`잠시 문제가 생겼어요`,say:e,blocks:[{type:`missing`,text:e}],sources:[],chips:f6,datasets:[]}}async companyAnswer(e,t,n){let r=e.m,i=e.k,a=l6(e),o=[],s=n.unit||n.dart||n.news||n.research||n.products||n.overview||n.orders||n.rd||n.risk||n.scenario||n.price||n.finance,c=[];n.unit&&c.push(this.unitSection(a).then(e=>{o.push(e)})),n.finance&&c.push(this.financeSection(a,n).then(e=>{o.push(e)})),n.dart&&c.push(this.dartSection(a).then(e=>{o.push(e)})),n.products&&c.push(this.productsSection(a).then(e=>{o.push(e)})),(n.orders||n.rd)&&c.push(this.ordersRdSection(a,n).then(e=>{o.push(e)})),n.news&&c.push(this.newsSection(a).then(e=>{o.push(e)})),n.research&&c.push(this.researchSection(a).then(e=>{o.push(e)})),n.risk&&c.push(this.riskSection(a).then(e=>{o.push(e)})),n.scenario&&c.push(this.scenarioSection(a).then(e=>{o.push(e)})),n.price&&c.push(this.priceSection(a).then(e=>{o.push(e)})),(n.overview||!s)&&c.push(this.overviewSection(a).then(e=>{o.push(e)})),await Promise.all(c);let l=[`unit`,`overview`,`finance`,`dart`,`products`,`orders`,`news`,`research`,`risk`,`scenario`,`price`];o.sort((e,t)=>l.indexOf(e.key)-l.indexOf(t.key));let u=[],d=[],f=[],p=new Set,m=[],h={};for(let e of o){u.push(...e.blocks),d.push(...e.sources);for(let t of e.chips)f.includes(t)||f.push(t);e.datasets.forEach(e=>p.add(e)),e.say&&m.push(e.say),e.facts!==void 0&&(h[e.key]=e.facts)}m.length>3&&(m=m.slice(0,3));let g=m.join(` `).replace(/\s+/g,` `).trim();f.length||f.push(...this.followUps(a));let _=o.map(e=>e.key).filter(e=>e!==`overview`).slice(0,2),v=e.m===`us`&&e.n!==e.k?`${e.n} (${e.k})`:e.n,y=_.map(e=>p6[e]).filter(Boolean),b=y.length?`${v} · ${y.join(` · `)}`:v,x=[a.market===`kr`?`${e.mk||`KRX`} ${e.k}`:`${e.mk||`US`} ${e.k}${e.en?` · `+e.en:``}`,o.map(e=>p6[e.key]).filter(Boolean).slice(0,3).join(` · `)].filter(Boolean).join(` · `);return this.data.warmCompany(r,i),{intent:o.map(e=>e.key),title:b,subtitle:x,say:g,blocks:u,sources:i6(d),chips:f.slice(0,6),company:a,facts:h,datasets:[...p],asOf:this.data.index?.meta.asOf}}followUps(e){let t=e.name;return[`${t} 개요·섹터`,`${t} 최근 뉴스`,`${t} 공시`,`${t} 분기 실적`]}async overviewSection(e){let t=await this.data.loadSeed(),n=(e.market===`kr`?t?.kr?.[e.key]:t?.world?.[e.key])??null,r=await this.data.sectorRec(e.market,e.key),i=this.data.sector(r?.s),a=[`${e.name} 분기 실적`,`${e.name} 주요 제품`,`${e.name} 최근 뉴스`,`${e.name} 공시`];if(e.market===`kr`){let t=await this.data.krCompany(e.key);if(!t)return this.missingSection(`overview`,`${e.name}의 개요 데이터가 확인되지 않았어요.`,a);let o=(r?.ov?.length?r.ov:null)??t.overview??[],s=[];t.price!=null&&s.push({label:`현재가`,value:_3(t.price,`KRW`),sub:t.asOf?`시세 기준 ${t.asOf}`:void 0});let c=g3(t.marketCap);c!=null&&s.push({label:`시가총액`,value:m3(c,`KRW`)}),t.per!=null&&s.push({label:`PER`,value:S3(t.per)}),t.pbr!=null&&s.push({label:`PBR`,value:S3(t.pbr)}),i?.label&&s.push({label:`섹터`,value:`${i.label}${r?.sub?` · `+r.sub:``}`,sub:r?.rank?`섹터 ${r.rank[1]}개사 중 ${r.rank[0]||`—`}위`:void 0});let l=[];n?.oneLiner?l.push({type:`text`,text:n.oneLiner}):i?.short&&l.push({type:`text`,text:`${i.label} — ${i.short}`}),s.length&&l.push({type:`metrics`,items:s}),o.length&&l.push({type:`text`,text:r6(o[0],320)+(o[1]?` ${r6(o[1],280)}`:``)}),r?.pr?.length&&l.push({type:`table`,cols:[`주요 부문·제품`,`매출 비중`],rows:r.pr.slice(0,6).map(e=>[e[0],e[1]||`미확인`]),note:`부문 구성 · ${r.src?`출처 네이버금융 기업분석`:`기업분석`} · 기준 ${r.asOf??`—`}`});let u=t.price==null?``:`현재가는 ${_3(t.price,`KRW`)}`,d=c==null?``:`시가총액은 ${m3(c,`KRW`,!0)}`;return{key:`overview`,say:[`${T3(e.name)} ${t.market||`한국`} 상장 ${i?.label??r?.sub??`기업`} 기업이에요.`,n?.oneLiner?`${n.oneLiner}입니다.`:o[0]?E3(o[0],150):``,[u,d].filter(Boolean).join(`, `)+(u||d?`입니다.`:``)].filter(Boolean).join(` `),blocks:l,sources:i6([{label:`네이버금융 기업분석`,url:r?.src||t.source||``},...t.dart?.annual?.url?[{label:`DART 사업보고서`,url:t.dart.annual.url}]:[]]),chips:a,datasets:[`companies-kr`,`sectors/kr`],facts:{name:t.name,code:t.code,market:t.market,sector:i?.label,sub:r?.sub,oneLiner:n?.oneLiner,overview:o.slice(0,2),price:t.price,marketCap:t.marketCap,asOf:t.asOf}}}let o=await this.data.usCompany(e.key),s=(await this.data.usUniverse())?.[e.key]??null;if(!o&&!r)return this.missingSection(`overview`,`${e.name}의 개요 데이터가 확인되지 않았어요.`,a);let c=p3(o?.cur,o?.fin?.unit),l=[];o?.val?.price!=null&&l.push({label:`현재가`,value:_3(o.val.price,c)}),o?.val?.marketCapUsd!=null&&l.push({label:`시가총액`,value:m3(o.val.marketCapUsd/1e8,`USD`)}),o?.val?.per!=null&&l.push({label:`PER`,value:S3(o.val.per),sub:o.val.perBasis}),o?.val?.pbr!=null&&l.push({label:`PBR`,value:S3(o.val.pbr)}),i?.label&&l.push({label:`섹터`,value:`${i.label}${r?.sub?` · `+r.sub:``}`,sub:r?.rank?`섹터 ${r.rank[1]}개사 중 ${r.rank[0]||`—`}위`:void 0}),(o?.exch||s?.exchange)&&l.push({label:`거래소`,value:o?.exch||s?.exchange||``,sub:s?.indices?.length?s.indices.map(e=>e.toUpperCase()).join(` · `):void 0});let u=[];n?.oneLiner&&u.push({type:`text`,text:n.oneLiner}),l.length&&u.push({type:`metrics`,items:l});let d=r?.ov??[];return d.length?u.push({type:`text`,text:r6(d[0],340)+(d[1]?` ${r6(d[1],280)}`:``)}):o?.src&&u.push({type:`text`,text:`${o.name} — ${o.src}`}),r?.pr?.length&&u.push({type:`table`,cols:[`주요 제품·부문`,`매출 비중`],rows:r.pr.slice(0,6).map(e=>[e[0],e[1]||`미확인`]),note:`부문 구성 · 기준 ${r.asOf??`—`}`}),{key:`overview`,say:[`${T3(e.name)} ${r?.m||o?.exch||s?.exchange||``}에 상장된 ${i?.label??r?.sub??`해외`} 기업이에요.`.replace(`  `,` `),n?.oneLiner?`${n.oneLiner}입니다.`:``,o?.val?.price==null?``:`현재가는 ${_3(o.val.price,c)}입니다.`].filter(Boolean).join(` `),blocks:u,sources:i6([{label:`SEC EDGAR 기업 페이지`,url:n6(o?.cik??s?.cik)},{label:`회사·공시 문서`,url:o?.biz?.url||o?.prUrl||``}]),chips:a,datasets:[`us-fundamentals`,`sectors/us`],facts:{name:o?.name,ticker:e.key,exch:o?.exch,sector:i?.label,sub:r?.sub,oneLiner:n?.oneLiner,overview:d.slice(0,2),cur:c,val:o?.val}}}async unitSection(e){if(e.market===`kr`){let t=await this.data.krCompany(e.key),n=t?.fin;if(!t||!n)return this.missingSection(`unit`,`재무 단위 정보가 확인되지 않았어요.`,[]);let r=n.unit||`억원`,i=this.lastActual(n.revenue,n.consensus),a=[],o=[[`매출액`,n.revenue],[`영업이익`,n.op],[`당기순이익`,n.net]];for(let[e,t]of o)t&&a.push([e,...t.map(e=>e==null?`—`:h3(e,r,`KRW`))]);return{key:`unit`,say:`${T3(e.name)} 원화로 보고하며, 재무 단위는 ${r}입니다. ${i==null?``:`${n.cols[i]}년 매출은 ${h3(n.revenue?.[i],r,`KRW`,!0)}입니다.`} 다른 통화로 환산하지 않았어요.`,blocks:[{type:`metrics`,items:[{label:`보고 통화`,value:`원화 (KRW)`},{label:`재무 단위`,value:r},{label:`기준일`,value:t.asOf??`—`}]},{type:`table`,cols:[`항목`,...n.cols.map((e,t)=>n.consensus[t]?`${e}(E)`:e)],rows:a,note:`단위 ${r} · ${n.source||`DART 사업보고서`}${n.consensus.some(Boolean)?` · (E)는 컨센서스 추정`:``}`},{type:`text`,text:`모든 금액은 보고 통화(원)와 공시 단위(억원)를 그대로 사용하고 다른 통화로 환산하지 않아요.`}],sources:i6([{label:`DART 사업보고서`,url:t6(n.dartRceptNo||t.dart?.annual?.rceptNo)},{label:`네이버금융 기업분석`,url:t.source||``}]),chips:[`${e.name} 연간 실적`,`${e.name} 분기 실적`],datasets:[`companies-kr`],facts:{currency:`KRW`,unit:r,fin:{cols:n.cols,revenue:n.revenue,op:n.op,net:n.net}}}}let t=await this.data.usCompany(e.key),n=t?.fin;if(!t||!n)return this.missingSection(`unit`,`${e.name}의 재무 단위 정보가 확인되지 않아요.`,[]);let r=p3(t.cur,n.unit),i=n.unit||`${r} 백만`,a=this.lastActual(n.revenue),o=[],s=[[`매출액`,n.revenue],[`영업이익`,n.op],[`당기순이익`,n.net]];for(let[e,t]of s)t&&o.push([e,...t.map(e=>e==null?`—`:h3(e,i,r))]);let c=r===`KRW`?`원화`:{USD:`달러`,EUR:`유로`,JPY:`엔`,CNY:`위안`,TWD:`대만달러`,GBP:`파운드`}[r]??r;return{key:`unit`,say:`${T3(e.name)} ${c}(${r}) 기준으로 보고하며, 재무 단위는 ${i}입니다. ${a==null?``:`${n.cols[a]} 회계연도 매출은 ${h3(n.revenue?.[a],i,r,!0)}입니다.`} 다른 통화로 환산하지 않았어요.`,blocks:[{type:`metrics`,items:[{label:`보고 통화`,value:`${c} (${r})`},{label:`재무 단위`,value:i},{label:`데이터 기준`,value:t.asOf||this.data.index?.meta.asOf||`—`}]},{type:`table`,cols:[`항목`,...n.cols],rows:o,note:`단위 ${i} · SEC EDGAR XBRL companyfacts (10-K/20-F/40-F) · 회계연도 결산 연도 기준 · ${r} 보고 통화 그대로`},{type:`text`,text:`이 종목의 모든 금액은 ${c}(${r})로만 표기합니다. 다른 통화로 바꾸거나 다른 통화 표기를 섞지 않습니다.`}],sources:i6([{label:`SEC EDGAR 공시 목록`,url:n6(t.cik)},{label:t.biz?.url?`회사 공시·IR 문서`:``,url:t.biz?.url||``}]),chips:[`${e.name} 연간 실적`,`${e.name} 분기 실적`],datasets:[`us-fundamentals`],facts:{currency:r,unit:i,fin:{cols:n.cols,revenue:n.revenue,op:n.op,net:n.net}}}}lastActual(e,t){if(!e)return null;for(let n=e.length-1;n>=0;n--)if(e[n]!=null&&(!t||!t[n]))return n;for(let t=e.length-1;t>=0;t--)if(e[t]!=null)return t;return null}async financeSection(e,t){if(t.quarter)return this.quarterSection(e,t.quarter,t.year);if(e.market===`kr`){let t=await this.data.krCompany(e.key);if(!t?.fin)return this.missingSection(`finance`,`${e.name}의 연간 재무제표가 확인되지 않았어요.`,[`${e.name} 분기 실적`]);let n=t.fin,r=n.unit||`억원`,i=this.lastActual(n.revenue,n.consensus),a=i==null?null:i-1,o=[];i!=null&&(o.push({label:`${n.cols[i]}년 매출액`,value:h3(n.revenue?.[i],r,`KRW`),sub:a!=null&&n.revenue?.[a]!=null?`전년 대비 ${x3(b3(n.revenue[i],n.revenue[a]))}`:void 0}),o.push({label:`영업이익`,value:h3(n.op?.[i],r,`KRW`),sub:a!=null&&n.op?.[a]!=null?`전년 대비 ${x3(b3(n.op[i],n.op[a]))}`:void 0,tone:(n.op?.[i]??0)>=0?`up`:`down`}),o.push({label:`당기순이익`,value:h3(n.net?.[i],r,`KRW`),sub:a!=null&&n.net?.[a]!=null?`전년 대비 ${x3(b3(n.net[i],n.net[a]))}`:void 0}),n.opm?.[i]!=null&&o.push({label:`영업이익률`,value:y3(n.opm[i],2)}));let s=[],c=(e,t,n=`money`)=>{t&&s.push([e,...t.map(e=>e==null?`—`:n===`money`?h3(e,r,`KRW`):n===`pct`?`${$(e,2)}%`:S3(e))])};c(`매출액`,n.revenue),c(`영업이익`,n.op),c(`당기순이익`,n.net),c(`영업이익률`,n.opm,`pct`),c(`ROE`,n.roe,`pct`),c(`부채비율`,n.debt,`pct`),c(`자산총계`,n.assets),c(`부채총계`,n.liab),c(`자본총계`,n.equity),c(`영업활동현금흐름`,n.cashOp),c(`CAPEX`,n.capex),c(`FCF`,n.fcf);let l=n.cols.map((e,t)=>n.consensus[t]?`${e}(E)`:e),u=n.dartRceptNo||t.dart?.annual?.rceptNo;return{key:`finance`,say:i==null?`${e.name}의 연간 실적 수치가 확인되지 않았어요.`:`${e.name}의 ${n.cols[i]}년 연결 실적은 매출 ${h3(n.revenue?.[i],r,`KRW`,!0)}, 영업이익 ${h3(n.op?.[i],r,`KRW`,!0)}, 당기순이익 ${h3(n.net?.[i],r,`KRW`,!0)}입니다.${n.opm?.[i]==null?``:` 영업이익률은 ${$(n.opm[i],2)}퍼센트입니다.`}`,blocks:[...o.length?[{type:`metrics`,items:o}]:[],{type:`table`,cols:[`항목`,...l],rows:s,note:`단위 ${r} · 연결(CFS) · ${n.source||`DART 사업보고서`}${n.consensus.some(Boolean)?` · (E)는 컨센서스 추정치`:``}`},...u?[{type:`text`,text:`사업보고서 접수번호 ${u} (DART 원문 링크는 아래 출처에 있어요).`}]:[]],sources:i6([{label:`DART 사업보고서`,url:t6(u)},{label:`네이버금융 기업분석`,url:t.source||``}]),chips:[`${e.name} 3분기 실적`,`${e.name} 최근 뉴스`,`${e.name} 증권사 리포트`],datasets:[`companies-kr`],facts:{fiscalYear:i==null?null:n.cols[i],unit:r,currency:`KRW`,cols:n.cols,revenue:n.revenue,op:n.op,net:n.net,opm:n.opm,assets:n.assets,liab:n.liab,equity:n.equity,cashOp:n.cashOp}}}let n=await this.data.usCompany(e.key);if(!n?.fin)return this.missingSection(`finance`,`${e.name}의 연간 재무 데이터가 확인되지 않았어요.`,[`${e.name} 분기 실적`]);let r=n.fin,i=p3(n.cur,r.unit),a=r.unit||`${i} 백만`,o=this.lastActual(r.revenue),s=o==null?null:o-1,c=[];o!=null&&(c.push({label:`${r.cols[o]} 회계연도 매출`,value:h3(r.revenue?.[o],a,i),sub:s!=null&&r.revenue?.[s]!=null?`전년 대비 ${x3(b3(r.revenue[o],r.revenue[s]))}`:void 0}),c.push({label:`영업이익`,value:h3(r.op?.[o],a,i),sub:s!=null&&r.op?.[s]!=null?`전년 대비 ${x3(b3(r.op[o],r.op[s]))}`:void 0,tone:(r.op?.[o]??0)>=0?`up`:`down`}),c.push({label:`당기순이익`,value:h3(r.net?.[o],a,i),sub:s!=null&&r.net?.[s]!=null?`전년 대비 ${x3(b3(r.net[o],r.net[s]))}`:void 0}),r.opm?.[o]!=null&&c.push({label:`영업이익률`,value:y3(r.opm[o],2)}));let l=[],u=(e,t,n=`money`)=>{t&&l.push([e,...t.map(e=>e==null?`—`:n===`money`?h3(e,a,i):`${$(e,2)}%`)])};u(`매출액`,r.revenue),u(`영업이익`,r.op),u(`당기순이익`,r.net),u(`영업이익률`,r.opm,`pct`),u(`자산총계`,r.assets),u(`부채총계`,r.liab),u(`자본총계`,r.equity);let d=(await this.data.usFin12())?.[e.key];if(d&&i===`USD`){let e=d.periodEnd??[],t=(t,n)=>{if(!n)return;let i=r.cols.map(t=>{let r=e.indexOf(t);return r>=0?n[r]??null:null});i.some(e=>e!=null)&&l.push([t,...i.map(e=>e==null?`—`:h3(e,`USD 백만`,`USD`))])};t(`영업활동현금흐름`,d.ocf),t(`CAPEX`,d.capex),t(`현금성자산`,d.cash)}let f=n.biz?.url?{label:n.biz.form===`company IR`?`회사 IR`:`SEC 10-K/20-F 문서`,url:n.biz.url}:{label:``,url:``};return{key:`finance`,say:o==null?`${e.name}의 연간 재무 수치가 확인되지 않았어요.`:`${e.name}의 ${r.cols[o]} 회계연도 실적은 매출 ${h3(r.revenue?.[o],a,i,!0)}, 영업이익 ${h3(r.op?.[o],a,i,!0)}, 당기순이익 ${h3(r.net?.[o],a,i,!0)}입니다.${r.opm?.[o]==null?``:` 영업이익률은 ${$(r.opm[o],2)}퍼센트입니다.`} 보고 통화는 ${i===`EUR`?`유로`:i===`USD`?`달러`:i} 기준 그대로예요.`,blocks:[...c.length?[{type:`metrics`,items:c}]:[],{type:`table`,cols:[`항목`,...r.cols],rows:l,note:`단위 ${a} · 회계연도 결산 연도 기준 · SEC EDGAR XBRL companyfacts (10-K/20-F/40-F) · 보고 통화 그대로(다른 통화로 바꾸지 않음)`},...n.biz?.filed?[{type:`text`,text:`${n.biz.form&&n.biz.form!==`company IR`?n.biz.form:`최신 연차보고서`} 제출일 ${n.biz.filed}${n.src?` · ${n.src}`:``}`}]:[]],sources:i6([f,{label:`SEC EDGAR 공시 목록`,url:n6(n.cik)}]),chips:[`${e.name} 분기 실적`,`${e.name} 최근 뉴스`,`${e.name} 공시`],datasets:[`us-fundamentals`,...d?[`us-financials`]:[]],facts:{fiscalYear:o==null?null:r.cols[o],unit:a,currency:i,cols:r.cols,revenue:r.revenue,op:r.op,net:r.net,opm:r.opm,assets:r.assets,liab:r.liab,equity:r.equity}}}async quarterSection(e,t,n){let r=await this.data.quarters(e.market,e.key),i=[`${e.name} 연간 실적`,`${e.name} 최근 뉴스`,`${e.name} 공시`];if(!r||!r.q||!Object.keys(r.q).length)return this.missingSection(`finance`,`${e.name}의 분기 실적 데이터가 확인되지 않았어요.`,i);let a=p3(r.cur,r.u),o=r.u||(e.market===`kr`?`억원`:`${a} 백만`),s=Object.keys(r.q).filter(e=>r.q[e]).sort(),c=s[s.length-1],l=Number(c.slice(0,4)),u=n??l,d=e=>h3(e,o,a),f=e=>h3(e,o,a,!0),p=e=>e.op!=null&&e.rev?e.op/e.rev*100:null,m=(e,t,n)=>{let i=Number(t.slice(-1)),a=Number(t.slice(0,4)),o=`${a-1}Q${i}`,s=`${a}Q${i-1}`,c=r.q[o],l=r.q[s],u=n===`rev`?e.revP??c?.rev:n===`op`?e.opP??c?.op:e.netP??c?.net,d=e[n]??null,f=l?l[n]??null:null;return{yoy:b3(d,u),qoq:b3(d,f),prevY:u??null,prevQ:f}},h=s.slice(-4),g=h.map(e=>{let t=r.q[e];return[e.replace(`Q`,` Q`),d(t.rev),d(t.op),d(t.net),p(t)==null?`—`:`${$(p(t),1)}%`]}),_=[],v=[],y=e.market===`kr`?`연결(${r.fs||`CFS`}) · 단위 ${o} · OpenDART 분기·반기·사업보고서`:`보고 기간 종료 달력 분기 라벨(3개월) · SEC EDGAR XBRL companyfacts · 단위 ${o} · 보고 통화 그대로`,b=``;if(t===`ALL`){_.push({type:`metrics`,items:h.map(e=>{let t=r.q[e];return{label:e.replace(`Q`,` Q`),value:d(t.rev),sub:`영업이익 ${d(t.op)}`}})}),_.push({type:`table`,cols:[`분기`,`매출액`,`영업이익`,`순이익`,`영업이익률`],rows:g,note:y});let t=r.q[c];b=`${e.name}의 최근 분기 실적은 ${c.replace(`Q`,`년 `)}분기 매출 ${f(t.rev)}, 영업이익 ${f(t.op)}, 순이익 ${f(t.net)}이고, 앞선 4개 분기 추이는 카드에 정리했어요.`,t.r&&v.push({label:`DART 보고서 원문`,url:t6(t.r)})}else if(t===`H1`||t===`H2`){let n=t===`H1`?[`${u}Q1`,`${u}Q2`]:[`${u}Q3`,`${u}Q4`],a=n.map(e=>r.q[e]).filter(Boolean);if(!a.length)return this.missingSection(`finance`,`${e.name}의 ${u}년 ${t===`H1`?`상반기`:`하반기`} 분기 데이터가 확인되지 않았어요. 수록 기간: ${s[0]} ~ ${c}`,i);let o=e=>{if(a.length<2)return null;let t=0;for(let n of a){if(n[e]==null)return null;t+=n[e]}return t},l=o(`rev`),m=o(`op`),h=o(`net`);_.push({type:`metrics`,items:[{label:`${u}년 ${t===`H1`?`상반기`:`하반기`} 매출 합산`,value:d(l),sub:`${n.join(` + `)}`},{label:`영업이익 합산`,value:d(m)},{label:`순이익 합산`,value:d(h)}]}),_.push({type:`table`,cols:[`분기`,`매출액`,`영업이익`,`순이익`,`영업이익률`],rows:n.map(e=>{let t=r.q[e];return t?[e.replace(`Q`,` Q`),d(t.rev),d(t.op),d(t.net),p(t)==null?`—`:`${$(p(t),1)}%`]:[e,`확인된 데이터 없음`,`—`,`—`,`—`]}),note:`${y} · 두 분기 단순 합산`}),b=`${e.name}의 ${u}년 ${t===`H1`?`상반기`:`하반기`} 합산 매출은 ${f(l)}, 영업이익은 ${f(m)}, 순이익은 ${f(h)}입니다.`;let g=a[a.length-1]?.r;g&&v.push({label:`DART 보고서 원문`,url:t6(g)})}else{let l,h=typeof t==`number`;if(h){if(l=`${u}Q${t}`,!r.q[l]&&n==null){let e=[...s].reverse().find(e=>e.endsWith(`Q${t}`));e&&(l=e)}if(!r.q[l])return this.missingSection(`finance`,`${e.name}의 ${u}년 ${t}분기 실적 데이터가 확인되지 않았어요. 수록 기간: ${s[0]} ~ ${c}`,i)}else l=c;let x=r.q[l],S=Number(l.slice(-1)),C=Number(l.slice(0,4));if(x.rev==null&&x.op==null&&x.net==null){let t=[];return x.assets!=null&&t.push({label:`자산총계`,value:d(x.assets)}),x.liab!=null&&t.push({label:`부채총계`,value:d(x.liab)}),x.equity!=null&&t.push({label:`자본총계`,value:d(x.equity)}),{key:`finance`,say:`${e.name}은 ${C}년 ${S}분기의 3개월 손익 분기 데이터가 확인되지 않아요. ${t.length?`분기말 재무상태표 수치만 카드에 정리했어요.`:`수록된 분기 수치도 없어요.`}`,blocks:[{type:`missing`,text:`${e.name}의 ${C}년 ${S}분기 3개월 손익(매출·영업이익·순이익) 데이터는 수집되어 있지 않습니다(SEC XBRL companyfacts에 분기말 재무상태표만 수록).`},...t.length?[{type:`metrics`,items:t}]:[],{type:`table`,cols:[`분기`,`매출액`,`영업이익`,`순이익`,`영업이익률`],rows:g,note:y}],sources:i6([{label:`SEC EDGAR 공시 목록`,url:n6((await this.data.usCompany(e.key))?.cik)}]),chips:i,datasets:[`quarters/${e.market}`],facts:{currency:a,unit:o,row:x,key:l}}}let w=m(x,l,`rev`),T=m(x,l,`op`),E=m(x,l,`net`),D=[{label:`${C}년 ${S}분기 매출액`,value:d(x.rev),sub:w.yoy==null?void 0:`작년 동기 대비 ${x3(w.yoy)}`},{label:`영업이익`,value:d(x.op),sub:T.yoy==null?void 0:`작년 동기 대비 ${x3(T.yoy)}`,tone:(x.op??0)>=0?`up`:`down`},{label:`당기순이익`,value:d(x.net),sub:E.yoy==null?void 0:`작년 동기 대비 ${x3(E.yoy)}`}],O=p(x);O!=null&&D.push({label:`영업이익률`,value:`${$(O,1)}%`}),x.ocf!=null&&D.push({label:`영업활동현금흐름`,value:d(x.ocf)}),x.eps!=null&&D.push({label:`EPS`,value:(e.market,v3(x.eps,a))}),_.push({type:`metrics`,items:D}),_.push({type:`table`,cols:[`분기`,`매출액`,`영업이익`,`순이익`,`영업이익률`],rows:g,note:`${y}${x.d?` · ${x.d}`:``}`}),_.push({type:`table`,cols:[`비교 항목`,`값`],rows:[[`매출 QoQ`,w.qoq==null?`—`:x3(w.qoq)],[`매출 YoY`,w.yoy==null?`—`:x3(w.yoy)],[`영업이익 QoQ`,T.qoq==null?`—`:x3(T.qoq)],[`영업이익 YoY`,T.yoy==null?`—`:x3(T.yoy)],[`순이익 QoQ`,E.qoq==null?`—`:x3(E.qoq)],[`순이익 YoY`,E.yoy==null?`—`:x3(E.yoy)]],note:e.market===`kr`?`증감률은 저장된 전기·전년 동기 값으로 계산(소수 첫째 자리 반올림)`:`증감률은 수록 분기 값으로 계산(소수 첫째 자리 반올림)`}),x.d===`FY-9M`&&_.push({type:`text`,text:`이 4분기 단독 수치는 연간 실적에서 1~3분기 누적을 뺀 차분값입니다.`}),e.market===`us`&&!h&&_.push({type:`text`,text:`해외 종목은 보고 기간이 끝난 달력 분기를 라벨로 씁니다(회사 회계연도 분기 번호와 다를 수 있음). 이 종목의 최신 수록 분기는 ${l.replace(`Q`,` Q`)}입니다.`});let k=w.yoy==null?``:` 작년 동기보다 매출은 ${$(Math.abs(w.yoy),1)}퍼센트 ${w.yoy>=0?`늘었어요`:`줄었어요`}.`;b=e.market===`us`&&!h?`${e.name}의 최신 3개월 실적은 매출 ${f(x.rev)}, 영업이익 ${f(x.op)}, 순이익 ${f(x.net)}입니다.${k} 자세한 증감률은 카드에 있어요.`:`${e.name} ${C}년 ${S}분기 실적은 매출 ${f(x.rev)}, 영업이익 ${f(x.op)}, 순이익 ${f(x.net)}입니다.${k}`,x.r&&v.push({label:`DART 분기보고서 원문`,url:t6(x.r)})}if(e.market===`kr`){let t=this.data.krPeek(e.key)?.source||(await this.data.sectorRec(`kr`,e.key))?.src||``;v.push({label:`네이버금융 기업분석`,url:t})}else{let t=await this.data.usCompany(e.key);v.push({label:`SEC EDGAR 공시 목록`,url:n6(t?.cik)},{label:t?.biz?.url?`최신 10-K/20-F`:``,url:t?.biz?.url||``})}let x=r.q[c];return{key:`finance`,say:b,blocks:_,sources:i6(v),chips:i,datasets:[`quarters/${e.market}`],facts:{currency:a,unit:o,periods:s,recent:g,latest:x,mode:t,target:t===`latest`?c:t}}}async dartSection(e){let t=[`${e.name} 최근 뉴스`,`${e.name} 증권사 리포트`,`${e.name} 주요 제품`];if(e.market===`kr`){let[n,r]=await Promise.all([this.data.dartFilings(e.key),this.data.dartDoc(e.key)]),i=n?.items??[],a=[],o=[];if(r&&(a.push({type:`metrics`,items:[{label:`최신 사업보고서`,value:r.docName||`사업보고서`,sub:r.url?`접수번호 ${r.rcept_no}`:void 0},{label:`DART 공시`,value:`${i.length}건`,sub:i[0]?.d?`최신 ${i[0].d}`:void 0}]}),o.push({label:`사업보고서 원문`,url:r.url||t6(r.rcept_no)})),i.length){a.push({type:`list`,title:`최근 DART 공시 (${i.length}건 중 ${Math.min(10,i.length)}건)`,items:i.slice(0,10).map(e=>({title:e.t||`(제목 없음)`,meta:`${e.d??``} · ${e.k??`공시`}${e.rm?` · 정정/첨부 `+e.rm:``} · 접수 ${e.r??`—`}`,url:t6(e.r),tag:`DART`}))});let n=i[0];return{key:`dart`,say:`${e.name}의 최근 DART 공시는 총 ${i.length}건이에요. 가장 최근은 ${n?.d??``} ${n?.t??``}입니다.${r?` 사업보고서는 ${r.rcept_no?`접수번호 `+r.rcept_no+`로 `:``}확인되고, 링크는 답변 카드에 있어요.`:` 공시 목록과 접수번호 링크는 답변 카드에 있어요.`}`,blocks:[...r?[]:[{type:`metrics`,items:[{label:`DART 공시`,value:`${i.length}건`,sub:i[0]?.d?`최신 ${i[0].d}`:void 0}]}],...a],sources:i6([...o,{label:`최신 공시 원문`,url:t6(n?.r)}]),chips:t,datasets:[`dart/kr-filings`,`dart/kr-docs`],facts:{filings:i.slice(0,10),latestDoc:r?{rcept_no:r.rcept_no,docName:r.docName,url:r.url}:null}}}return this.missingSection(`dart`,r?`최근 DART 공시 목록은 확인되지 않았어요. 사업보고서는 접수번호 ${r.rcept_no}로 확인됩니다.`:`${e.name}의 DART 공시 데이터가 확인되지 않았어요.`,t)}let[n,r,i]=await Promise.all([this.data.usCompany(e.key),this.data.intel(`us`,e.key),this.data.usFin12()]),a=n?.cik??(await this.data.usUniverse())?.[e.key]?.cik??null,o=i?.[e.key]??null,s=r?.items?.filter(e=>e.y===`공시`)??[],c=[],l=[];if(n?.biz?.url&&l.push({title:`${n.biz.form&&n.biz.form!==`company IR`?n.biz.form:`최신 연차보고서`}${n.name?` — `+n.name:``}`,meta:`${n.biz.filed?`제출 `+n.biz.filed+` · `:``}${n.biz.form||`연차보고서`}`,url:n.biz.url,tag:n.biz.form||`SEC`}),o?.filings){let e=new Set;for(let[,t]of Object.entries(o.filings)){if(!t?.filed||!t.form)continue;let n=`${t.form}:${t.filed}`;e.has(n)||(e.add(n),l.push({title:`${t.form} (기간 종료 ${t.end??`—`})`,meta:`제출 ${t.filed}`,url:n6(a),tag:t.form}))}}for(let e of s)l.push({title:e.t||`SEC 공시`,meta:`${e.d??``} · ${e.s??`SEC`} · ${e.y??`공시`}`,url:e.u,tag:`SEC 공시`,text:e.m?r6(e.m,140):void 0});l.length&&c.push({type:`list`,title:`SEC 공시·제출 문서 (${l.length}건)`,items:l.slice(0,10)});let u=[{type:`metrics`,items:[{label:`CIK`,value:a?String(a):`미확인`},{label:`최신 연차보고서`,value:n?.biz?.form&&n.biz.form!==`company IR`?n.biz.form:`10-K/20-F`,sub:n?.biz?.filed?`제출 ${n.biz.filed}`:void 0},{label:`최근 8-K·6-K 공시`,value:`${s.length}건`}]},...c];return{key:`dart`,say:`${e.name}의 SEC 공시는 CIK ${a??`미확인`}로 확인돼요.${n?.biz?.filed?` 최신 연차보고서는 ${n.biz.filed}에 제출됐고,`:``} ${s.length?`최근 8-K·6-K 공시 ${s.length}건이 수집됐어요.`:`최근 8-K·6-K 공시 항목은 수집되지 않았어요.`} EDGAR 공시 목록 링크는 답변 카드에 있어요.`,blocks:u,sources:i6([{label:`SEC EDGAR 공시 목록`,url:n6(a)},{label:n?.biz?.url?`연차보고서 문서`:``,url:n?.biz?.url||``},...s.slice(0,3).map(e=>({label:`${e.d??``} SEC 공시`,url:e.u||``}))]),chips:t,datasets:[`intel/us`,`us-fundamentals`,...o?[`us-financials`]:[]],facts:{cik:a,annualReport:n?.biz??null,recent8K6K:s,usFinancialsFilings:o?.filings??null}}}async productsSection(e){let t=await this.data.loadSeed(),n=(e.market===`kr`?t?.kr?.[e.key]:t?.world?.[e.key])??null,r=await this.data.sectorRec(e.market,e.key),i=[`${e.name} 개요·섹터`,`${e.name} 공시`,`${e.name} 분기 실적`];if(e.market===`kr`){let t=await this.data.dartDoc(e.key).catch(()=>null),a=!!n?.products?.length,o=!!t?.productMix?.length,[s,c]=a||o?[null,null]:await Promise.all([this.data.krExtras(e.key),this.data.krProduct(e.key)]),l=[];if(r?.pr?.length)for(let e of r.pr)l.push([e[0],e[1]||`미확인`]);else if(s?.pr?.length)for(let e of s.pr)l.push([e[0],e[1]==null?`미확인`:`${e[1]}%`]);else{let t=await this.data.krCompany(e.key);for(let e of t?.segments??[])l.push([e.n,e.share==null?`미확인`:`${e.share}%`])}let u=[];if(n?.products?.length)for(let e of n.products.slice(0,8))u.push({title:e.n||``,text:e.d||void 0,meta:e.u?`용도·고객: ${e.u}`:void 0});if(!u.length&&c?.products?.length)for(let e of c.products.slice(0,8))u.push({title:e.name||``,text:e.description||void 0,meta:e.use?`용도: ${e.use}`:void 0});if(!u.length&&s?.pr?.length)for(let e of s.pr.slice(0,8))u.push({title:e[0],text:e[2]||void 0});let d=new Set(l.map(e=>e[0])),f=(t?.productMix??[]).map(e=>e.n).filter(Boolean),p=new Set([...d,...u.map(e=>e.title)]),m=f.filter(e=>!p.has(e)),h=!u.length||u.every(e=>d.has(e.title)),g=[];l.length&&g.push({type:`table`,cols:[`부문·제품`,`매출 비중`],rows:l,note:`부문별 매출 비중 · 출처 네이버금융 기업분석 · 기준 ${r?.asOf??s?.q??`—`}`}),u.length&&!(h&&m.length)&&g.push({type:`list`,title:`주요 제품`,items:u}),m.length&&g.push({type:`list`,title:`사업보고서 주요 제품(품목)`,items:m.slice(0,12).map(e=>({title:e}))}),l.length||u.length||m.length||g.push({type:`missing`,text:`${e.name}의 제품·매출 비중 데이터가 확인되지 않았어요.`});let _=[{label:`네이버금융 주요제품 매출구성`,url:r?.src||c?.products?.[0]?.sourceUrl||``},{label:t?`DART 사업보고서`:``,url:t?.url||``}],v=l.slice(0,4).map(e=>`${e[0]} ${String(e[1]).replace(`%`,`퍼센트`)}`).join(`, `),y=m.slice(0,6).map(e=>e.replace(/\([^)]*\)/g,``).trim()).filter(Boolean).join(`, `);return{key:`products`,say:l.length?`${e.name}의 부문별 매출 비중은 ${v}예요.${y?` 사업보고서에는 ${y} 등으로 기재돼 있어요.`:u.length?` 주요 제품으로는 ${u.slice(0,4).map(e=>e.title).join(`, `)} 등이 있어요.`:``}`:`${e.name}의 주요 제품은 ${(u.length?u.slice(0,5).map(e=>e.title):m.slice(0,5)).join(`, `)||`확인된 데이터 없음`}이고, 매출 비중은 확인된 데이터가 없어요.`,blocks:g,sources:i6(_),chips:i,datasets:[`sectors/kr`,`dart/kr-docs`,...s?[`company-extras`]:[],...c?[`companies-products`]:[]],facts:{shareRows:l,products:(u.length?u:m.map(e=>({title:e}))).map(e=>({n:e.title,d:e.text??null})),dartProductMix:f,oneLiner:n?.oneLiner}}}let[a,o]=await Promise.all([this.data.usProduct(e.key),this.data.usCompany(e.key)]),s=(r?.pr??[]).map(e=>[e[0],e[1]||`미확인`]),c=[];s.length&&c.push({type:`table`,cols:[`제품·부문`,`매출 비중`],rows:s,note:`10-K/20-F·섹터 분류 기반 · 기준 ${r?.asOf??`—`} · 비중이 공시되지 않은 항목은 미확인`});let l=[];if(n?.products?.length)for(let e of n.products.slice(0,8))l.push({title:e.n||``,text:e.d||void 0,meta:e.u?`고객·용도: ${e.u}`:void 0});if(!l.length&&a?.products?.length){let e=a.products.map(e=>e.n).filter(Boolean);if(e.length)for(let t of e.slice(0,8))l.push({title:t})}l.length&&c.push({type:`list`,title:`주요 제품`,items:l}),a?.excerpt?c.push({type:`text`,text:`10-K Item 1 사업 설명: “${r6(a.excerpt,360)}”`}):o?.biz?.from&&c.push({type:`text`,text:`${o.name} — 사업 설명 출처: ${o.biz.from}${o.biz.url,``}`});let u=n?.products?.map(e=>e.n).filter(Boolean)??a?.products?.map(e=>e.n).filter(Boolean)??[],d=s.filter(e=>e[1]&&e[1]!==`미확인`);return{key:`products`,say:`${e.name}의 주요 제품은 ${u.slice(0,4).join(`, `)||`확인된 데이터 없음`}이에요. ${d.length?`매출 비중은 ${d.slice(0,3).map(e=>`${e[0]} ${String(e[1]).replace(`%`,`퍼센트`)}`).join(`, `)}로 공시돼 있어요.`:`제품별 매출 비중은 공시에서 확인된 데이터가 없어요.`}`,blocks:c,sources:i6([{label:a?.item1_url?`SEC 10-K Item 1 문서`:``,url:a?.item1_url||o?.biz?.url||o?.prUrl||``},{label:`SEC EDGAR 기업 페이지`,url:n6(o?.cik)}]),chips:i,datasets:[`companies-products-us`,`sectors/us`,`us-fundamentals`],facts:{shareRows:s,products:l.map(e=>({n:e.title,d:e.text})),excerpt:a?.excerpt?r6(a.excerpt,500):null,oneLiner:n?.oneLiner}}}async ordersRdSection(e,t){let n=[`${e.name} 공시`,`${e.name} 주요 제품`];if(e.market!==`kr`){let t=await this.data.usCompany(e.key);return{key:`orders`,say:`${e.name}은 해외 종목이라 수주잔고·연구개발 정형 데이터가 수집되어 있지 않아요. 최신 10-K·20-F 문서 링크를 카드에 붙여 뒀어요.`,blocks:[{type:`missing`,text:`해외 종목의 수주잔고·연구개발비 정형 데이터는 수집되지 않았습니다. 10-K/20-F 문서의 본문에서 확인할 수 있어요.`}],sources:i6([{label:`10-K/20-F 문서`,url:t?.biz?.url||t?.prUrl||``},{label:`SEC EDGAR 공시 목록`,url:n6(t?.cik)}]),chips:n,datasets:[`us-fundamentals`]}}let r=await this.data.dartDoc(e.key);if(!r)return this.missingSection(`orders`,`${e.name}의 사업보고서 수주·연구개발 데이터가 확인되지 않았어요.`,n);let i=[],a=[{label:`DART 사업보고서 원문`,url:r.url||t6(r.rcept_no)}],o=[];if(t.orders){let e=(r.orders??[]).filter(e=>e.rows&&e.rows.length>0),t=0;for(let n of e){let e=(n.ctx||``).match(/단위\s*[:：]\s*([^)]+)/),r=n.unit||(e?e[1].trim():``),a=(n.header??[]).filter(e=>e&&e!==`합 계`||!0),s=(n.rows??[]).filter(e=>e.length>1&&!/^합\s?계$|^계$|^총\s?계$/.test((e[0]??``).trim()));s.length?(i.push({type:`table`,cols:a.length?a:[`항목`],rows:s.slice(0,6),note:`사업보고서 ${n.title??``}${r?` · 단위 `+r:``}`}),t++):o.push(`${n.title??`수주`} — 해당사항 없음 또는 합계만 기재`)}t||i.push({type:`missing`,text:`수주·수주잔고: 사업보고서에 ${o.length?r6(o[0],80):`해당사항 없음`}으로 기재되어 확인된 수주 계약이 없습니다.`})}if(t.rd&&r.rd?.rows?.length){let e=r.rd.rows,t=(e[0]??[]).map((e,t)=>e||`열${t+1}`),n=e.slice(1).filter(e=>e.some(e=>e&&e.trim()));i.push({type:`table`,cols:t.length?t:[`항목`],rows:n.slice(0,10),note:`사업보고서 ${r.rd.title??`연구개발`} 표 그대로${r.rd.unit?` · 단위 `+r.rd.unit:` · 단위는 원문 표 참조`}`})}else t.rd&&i.push({type:`missing`,text:`연구개발비 표가 사업보고서에서 확인되지 않았습니다.`});let s=[];if(t.orders){let t=i.find(e=>e.type===`table`);if(t&&t.type===`table`){let n=t.rows[0];s.push(`${e.name} 사업보고서의 수주 내역은 ${n.slice(0,3).filter(Boolean).join(`, `)} 등으로 확인돼요.`)}else s.push(`${e.name}의 사업보고서에는 확인된 수주 계약이 해당사항 없음으로 기재돼 있어요.`)}if(t.rd){let e=r.rd?.rows?.find(e=>e.join(` `).includes(`매출액비율`)||e.join(` `).includes(`매출액 비율`));e?s.push(`연구개발비 매출 대비 비율은 ${e.slice(2).filter(e=>e&&e!==`-`).join(`, `)}로 기재돼 있어요.`):s.push(`연구개발비 표는 답변 카드에서 확인할 수 있어요.`)}return{key:`orders`,say:s.join(` `),blocks:i,sources:a,chips:n,datasets:[`dart/kr-docs`],facts:{orders:r.orders??null,rd:r.rd??null}}}async newsSection(e){let t=[...(await this.data.intel(e.market,e.key))?.items??[]].sort((e,t)=>String(t.d??``).localeCompare(String(e.d??``))),n=[`${e.name} 공시`,`${e.name} 증권사 리포트`,`${e.name} 분기 실적`];if(!t.length)return this.missingSection(`news`,`${e.name} 관련 최근 뉴스·외신 데이터가 확인되지 않았어요.`,n);let r=e=>{let n=new Map;for(let r of t){let t=e(r);t&&n.set(t,(n.get(t)??0)+1)}return[...n.entries()].sort((e,t)=>t[1]-e[1])},i=r(e=>e.y),a=r(e=>e.c),o=[{type:`metrics`,items:[{label:`수집 항목`,value:`${t.length}건`,sub:t[0]?.d?`최신 ${t[0].d}`:void 0},...i.slice(0,2).map(([e,t])=>({label:e,value:`${t}건`})),...a[0]?[{label:`최다 분류`,value:a[0][0],sub:`${a[0][1]}건`}]:[]]},{type:`list`,title:`최근 뉴스·외신·공시`,items:t.slice(0,8).map(e=>({title:e.t||`(제목 없음)`,meta:[e.d,e.s,e.y,e.c].filter(Boolean).join(` · `),url:e.u,text:e.m?r6(e.m,150):void 0,tag:e.y}))}],s=t[0];return{key:`news`,say:`${e.name} 관련 최근 뉴스·외신은 ${t.length}건이에요. ${i.map(([e,t])=>`${e} ${t}건`).join(`, `)}이고, ${a[0]?`${a[0][0]} 관련이 ${a[0][1]}건으로 가장 많아요.`:``} 가장 최근 보도는 ${s.d??``} ${s.s??``} 기사이고, 제목과 링크는 답변 카드에 있어요.`,blocks:o,sources:i6(t.slice(0,6).map(e=>({label:`${e.s??`기사`} · ${e.d??``}`,url:e.u||``}))),chips:n,datasets:[`intel/${e.market}`],facts:{items:t.slice(0,8).map(e=>({date:e.d,source:e.s,type:e.y,cat:e.c,title:e.t,summary:e.m?r6(e.m,200):null}))}}}async researchSection(e){let t=await this.data.research(e.market,e.key),n=[`${e.name} 최근 뉴스`,`${e.name} 분기 실적`,`${e.name} 밸류에이션`],r=e.market===`kr`?`KRW`:`USD`,i=t?.c,a=t?.r??[];if(!i&&e.market===`kr`){let t=await this.data.krCompany(e.key);t?.consensus&&(t.consensus.priceTargetMean||t.consensus.recommMean)&&(i={mean:t.consensus.priceTargetMean?Number(String(t.consensus.priceTargetMean).replace(/,/g,``)):null,recomm:t.consensus.recommMean?Number(t.consensus.recommMean):null,date:t.consensus.createDate}),!a.length&&t?.reports?.length&&(a=t.reports.map(e=>({t:e.title,b:e.broker,d:e.date})))}let o=t?.cov??0;if((!i||!i.mean&&i.mean!==0)&&!a.length&&!t?.nws?.length){let r=t?.z||(o===0?`최근 400일 내 증권사 리포트가 수집되지 않았어요.`:`증권사 리포트·컨센서스 데이터가 확인되지 않았어요.`);return this.missingSection(`research`,`${e.name}: ${r}`,n,e.market===`kr`?[]:[{label:`SEC EDGAR 공시 목록`,url:n6((await this.data.usCompany(e.key))?.cik)}])}let s=[];i?.mean!=null&&s.push({label:`평균 목표주가`,value:_3(i.mean,r),sub:i.date?`기준 ${i.date}`:void 0}),(i?.high!=null||i?.low!=null)&&s.push({label:`목표가 범위`,value:`${i?.high==null?`—`:_3(i.high,r)} ~ ${i?.low==null?`—`:_3(i.low,r)}`}),i?.consensus?s.push({label:`투자의견`,value:i.consensus,sub:i.buy==null?i.opSrc:`매수 ${i.buy} · 중립 ${i.hold??0} · 매도 ${i.sell??0}`}):i?.recomm!=null&&s.push({label:`투자의견 평균`,value:`${$(i.recomm,2)} / 5`,sub:i.recomm>=4?`매수 우위`:i.recomm>=3?`중립`:`매도 우위`}),i?.tpN!=null&&s.push({label:`목표가 제시 리포트`,value:`${i.tpN}건`});let c=[];s.length&&c.push({type:`metrics`,items:s});let l=[];for(let e of a.slice(0,5))l.push({title:e.t||`(제목 없음)`,meta:[e.d,e.b,e.op,e.tp==null?null:`목표주가 ${_3(e.tp,r)}`].filter(Boolean).join(` · `),url:e.u||e.pdf||void 0,text:e.m?r6(e.m,170):void 0,tag:`리포트`});for(let e of(t?.nws??[]).slice(0,5))l.push({title:e.t||``,meta:[e.d,e.s].filter(Boolean).join(` · `),url:e.u,tag:`애널리스트 보도`});l.length&&c.push({type:`list`,title:a.length?`증권사 리포트`:`애널리스트 보도`,items:l});let u=l.slice(0,4).map(e=>({label:e.tag===`리포트`?`리포트 원문`:`보도 링크`,url:e.url||``}));for(let e of a.slice(0,3))e.pdf&&u.push({label:`리포트 PDF`,url:e.pdf});return{key:`research`,say:i?.mean==null?`${e.name}은 ${t?.nws?.length?`애널리스트 보도 ${t.nws.length}건이 확인돼요.`:`수집된 컨센서스가 확인되지 않았어요.`} 자세한 내용은 카드에 있어요.`:`${e.name}의 컨센서스 평균 목표주가는 ${_3(i.mean,r)}이고, ${i.consensus?`${i.consensus} 의견이에요.`:i.recomm==null?``:`투자의견 평균은 5점 만점에 ${$(i.recomm,2)}점이에요.`} ${a.length?`최근 리포트 ${a.length}건의 제목과 링크는 답변 카드에 있어요.`:``}`,blocks:c,sources:i6(u),chips:n,datasets:[`research/${e.market}`],facts:{consensus:i??null,reports:a.slice(0,5).map(e=>({date:e.d,broker:e.b,title:e.t,opinion:e.op,target:e.tp,summary:e.m?r6(e.m,220):null})),analystNews:(t?.nws??[]).slice(0,4)}}}async riskSection(e){let t=((await this.data.intel(e.market,e.key))?.items??[]).filter(e=>/규제|리스크|위험/.test(e.c??``)),n=[`${e.name} 최근 뉴스`,`${e.name} 시나리오·전망`];if(!t.length)return this.missingSection(`risk`,`${e.name}: 최근 수집 뉴스 중 규제·리스크로 분류된 항목은 없어요. 별도로 정리된 리스크 정형 데이터는 확인되지 않습니다.`,n);let r=[{type:`list`,title:`규제·리스크 관련 항목 (${t.length}건)`,items:t.slice(0,6).map(e=>({title:e.t||``,meta:[e.d,e.s,e.y,e.c].filter(Boolean).join(` · `),url:e.u,text:e.m?r6(e.m,140):void 0,tag:e.c}))}];return{key:`risk`,say:`${e.name} 관련 규제·리스크로 분류된 최근 보도는 ${t.length}건이에요. ${t[0]?.d??``} ${t[0]?.s??``} 보도가 가장 최근이고, 제목과 링크는 답변 카드에 있어요.`,blocks:r,sources:i6(t.slice(0,4).map(e=>({label:`${e.s??``} 보도`,url:e.u||``}))),chips:n,datasets:[`intel/${e.market}`],facts:{items:t.slice(0,6).map(e=>({date:e.d,source:e.s,title:e.t,summary:e.m?r6(e.m,160):null}))}}}async scenarioSection(e){let t=(await this.data.research(e.market,e.key))?.c,n=e.market===`kr`?`KRW`:`USD`,r=[`${e.name} 증권사 리포트`,`${e.name} 최근 뉴스`,`${e.name} 분기 실적`],i=[];t?.mean!=null&&i.push({label:`컨센서스 평균 목표주가`,value:_3(t.mean,n),sub:t.date?`기준 ${t.date}`:void 0}),t?.high!=null&&i.push({label:`목표가 최고`,value:_3(t.high,n)}),t?.low!=null&&i.push({label:`목표가 최저`,value:_3(t.low,n)}),t?.consensus&&i.push({label:`투자의견`,value:t.consensus});let a=[{type:`missing`,text:`Bear·Base·Bull 시나리오별 수치(확률·목표주가)는 저장소 데이터에 수집되어 있지 않습니다. 확인되지 않은 시나리오 숫자를 만들지 않습니다.`},...i.length?[{type:`metrics`,items:i}]:[],...i.length?[{type:`text`,text:`시나리오 대신 실제로 수집된 컨센서스 목표주가 범위와 최근 실적·뉴스를 함께 확인할 수 있어요.`}]:[]];return{key:`scenario`,say:t?.mean==null?`${e.name}의 Bear·Base·Bull 시나리오별 수치는 수집되어 있지 않고, 컨센서스 목표주가도 확인되지 않아요. 최근 실적과 뉴스는 카드에서 확인해 주세요.`:`${e.name}의 Bear·Base·Bull 시나리오별 수치는 수집되어 있지 않아요. 대신 실제 컨센서스 평균 목표주가는 ${_3(t.mean,n)}이고, 최고 ${t.high==null?`미확인`:_3(t.high,n)}, 최저 ${t.low==null?`미확인`:_3(t.low,n)}이에요.`,blocks:a,sources:[],chips:r,datasets:[`research/${e.market}`],facts:{consensus:t??null,scenarioDataAvailable:!1}}}async priceSection(e){let t=[`${e.name} 연간 실적`,`${e.name} 증권사 리포트`,`${e.name} 최근 뉴스`];if(e.market===`kr`){let n=await this.data.krCompany(e.key);if(!n)return this.missingSection(`price`,`${e.name}의 시세 데이터가 확인되지 않았어요.`,t);let r=g3(n.marketCap),i=[];n.price!=null&&i.push({label:`현재가`,value:_3(n.price,`KRW`),sub:n.asOf?`기준 ${n.asOf}`:void 0}),r!=null&&i.push({label:`시가총액`,value:m3(r,`KRW`)}),n.per!=null&&i.push({label:`PER`,value:S3(n.per)}),n.pbr!=null&&i.push({label:`PBR`,value:S3(n.pbr)}),n.divYield!=null&&i.push({label:`배당수익률`,value:`${$(n.divYield,2)}%`,sub:n.dps==null?void 0:`DPS ${_3(n.dps,`KRW`)}`}),(n.high52!=null||n.low52!=null)&&i.push({label:`52주 범위`,value:`${n.low52==null?`—`:_3(n.low52,`KRW`)} ~ ${n.high52==null?`—`:_3(n.high52,`KRW`)}`}),n.eps!=null&&i.push({label:`EPS`,value:v3(n.eps,`KRW`)}),n.foreignRate&&i.push({label:`외국인 보유율`,value:String(n.foreignRate)});let a=[];n.per!=null&&a.push([`PER (현재)`,S3(n.per)]),n.cnsPer!=null&&a.push([`PER (컨센서스)`,S3(n.cnsPer)]),n.pbr!=null&&a.push([`PBR`,S3(n.pbr)]),n.bps!=null&&a.push([`BPS`,_3(n.bps,`KRW`)]),n.eps!=null&&a.push([`EPS`,v3(n.eps,`KRW`)]),n.cnsEps!=null&&a.push([`EPS (컨센서스)`,v3(n.cnsEps,`KRW`)]),n.evEbitda!=null&&a.push([`EV/EBITDA`,S3(n.evEbitda)]),n.shares!=null&&a.push([`상장주식수`,function(e){return e==null||!Number.isFinite(e)?`확인된 데이터 없음`:e>=1e8?`${$(e/1e8,2)}억 주`:`${$(e/1e4,0)}만 주`}(n.shares)]);let o=[{type:`metrics`,items:i},...a.length?[{type:`table`,cols:[`밸류에이션 지표`,`값`],rows:a,note:`시세·밸류에이션 기준 ${n.asOf??`—`} · 출처 네이버금융`}]:[]];return{key:`price`,say:`${e.name} 현재가는 ${n.price==null?`미확인`:_3(n.price,`KRW`)}, 시가총액은 ${r==null?`미확인`:m3(r,`KRW`,!0)}입니다. PER은 ${n.per==null?`미확인`:$(n.per,2)+`배`}, PBR은 ${n.pbr==null?`미확인`:$(n.pbr,2)+`배`}이에요.`,blocks:o,sources:i6([{label:`네이버금융 기업분석`,url:n.source||``}]),chips:t,datasets:[`companies-kr`],facts:{price:n.price,marketCap:n.marketCap,per:n.per,pbr:n.pbr,eps:n.eps,dps:n.dps,high52:n.high52,low52:n.low52,asOf:n.asOf}}}let n=await this.data.usCompany(e.key),r=await this.data.sectorRec(e.market,e.key);if(!n?.val&&!r)return this.missingSection(`price`,`${e.name}의 시세·밸류에이션 데이터가 확인되지 않았어요.`,t);let i=p3(n?.cur,n?.fin?.unit),a=[];n?.val?.price!=null&&a.push({label:`현재가`,value:_3(n.val.price,i)}),n?.val?.marketCapUsd!=null&&a.push({label:`시가총액`,value:m3(n.val.marketCapUsd/1e8,`USD`)}),n?.val?.per!=null&&a.push({label:`PER`,value:S3(n.val.per),sub:n.val.perBasis}),n?.val?.pbr!=null&&a.push({label:`PBR`,value:S3(n.val.pbr)}),n?.val?.evEbitda!=null&&a.push({label:`EV/EBITDA`,value:S3(n.val.evEbitda)}),n?.val?.epsCalc!=null&&a.push({label:`EPS (계산)`,value:v3(n.val.epsCalc,i)}),r?.cap&&r.cap!==`—`&&a.push({label:`섹터 분류 시총`,value:r.cap});let o=[a.length?{type:`metrics`,items:a}:{type:`missing`,text:`시세·밸류에이션 수치가 확인되지 않았습니다.`},...r?.med?[{type:`text`,text:`섹터 중위 PER ${$(r.med.per??0,1)}배 · 영업이익률 ${$(r.med.opm??0,1)}% · 성장률 ${$(r.med.growth??0,1)}%`}]:[]];return{key:`price`,say:n?.val?.price==null?`${e.name}의 시세·밸류에이션 수치는 확인된 데이터가 없어요.`:`${e.name} 현재가는 ${_3(n.val.price,i)}이고, PER은 ${n.val.per==null?`미확인`:$(n.val.per,2)+`배`}이에요. 시가총액은 ${n.val.marketCapUsd==null?`미확인`:m3(n.val.marketCapUsd/1e8,`USD`,!0)}입니다.`,blocks:o,sources:i6([{label:`SEC EDGAR 기업 페이지`,url:n6(n?.cik)}]),chips:t,datasets:[`us-fundamentals`,`sectors/us`],facts:{price:n?.val?.price??null,marketCapUsd:n?.val?.marketCapUsd??null,per:n?.val?.per??null,pbr:n?.val?.pbr??null,cur:i}}}async compareAnswer(e,t){var n;if(e.k===t.k&&e.m===t.m)return this.companyAnswer(e,`${e.n} 개요`,u6(`개요`));let r=async e=>{if(e.m===`kr`){let t=await this.data.krCompany(e.k),n=t?.fin;return{e,name:t?.name||e.n,isKr:!0,exch:t?.market||e.mk||`KRX`,cur:`KRW`,unit:n?.unit||`억원`,price:t?.price??null,mcapEok:g3(t?.marketCap),per:t?.per??null,pbr:t?.pbr??null,cik:null,cols:n?.cols??[],consensus:n?.consensus??[],revenue:n?.revenue??null,op:n?.op??null,net:n?.net??null,opm:n?.opm??null,dartRcept:n?.dartRceptNo||t?.dart?.annual?.rceptNo||``,naverUrl:t?.source||``}}let t=await this.data.usCompany(e.k),n=t?.fin,r=p3(t?.cur,n?.unit);return{e,name:e.n,isKr:!1,exch:t?.exch||e.mk||`US`,cur:r,unit:n?.unit||`${r} 백만`,price:t?.val?.price??null,mcapEok:t?.val?.marketCapUsd==null?null:t.val.marketCapUsd/1e8,per:t?.val?.per??null,pbr:t?.val?.pbr??null,cik:t?.cik??null,cols:n?.cols??[],consensus:[],revenue:n?.revenue??null,op:n?.op??null,net:n?.net??null,opm:n?.opm??null,dartRcept:``,naverUrl:``}},[i,a,o,s]=await Promise.all([r(e),r(t),this.data.quarters(e.m,e.k),this.data.quarters(t.m,t.k)]),c=(e,t)=>{let n=e[t];if(!n||!e.cols.length)return{v:null,year:null};for(let t=n.length-1;t>=0;t--)if(n[t]!=null&&!e.consensus[t])return{v:n[t],year:e.cols[t]};return{v:null,year:null}},l=(e,t,n=!1)=>t==null?`—`:h3(t,e.unit,e.cur,n),u=e=>{if(!e?.q)return{key:`—`,row:null,cur:`USD`,unit:``};let t=Object.keys(e.q).filter(t=>e.q[t]).sort(),n=t[t.length-1]??`—`;return{key:n,row:e.q[n]??null,cur:p3(e.cur,e.u),unit:e.u||`USD 백만`}},d=u(o),f=u(s),p=(e,t,n=!1)=>t==null?`—`:h3(t,e.unit,e.cur,n),m=e=>e?.op!=null&&e.rev?`${$(e.op/e.rev*100,1)}%`:`—`,h=c(i,`revenue`),g=c(a,`revenue`),_=c(i,`op`),v=c(a,`op`),y=c(i,`net`),b=c(a,`net`),x=c(i,`opm`),S=c(a,`opm`),C=[[`시장 · 거래소`,i.exch,a.exch],[`보고 통화`,i.cur,a.cur],[`현재가`,i.price==null?`—`:_3(i.price,i.cur),a.price==null?`—`:_3(a.price,a.cur)],[`시가총액`,i.mcapEok==null?`—`:m3(i.mcapEok,i.cur),a.mcapEok==null?`—`:m3(a.mcapEok,a.cur)],[`PER`,i.per==null?`—`:S3(i.per),a.per==null?`—`:S3(a.per)],[`PBR`,i.pbr==null?`—`:S3(i.pbr),a.pbr==null?`—`:S3(a.pbr)],[`최근 회계연도`,h.year??`—`,g.year??`—`],[`연간 매출액`,l(i,h.v),l(a,g.v)],[`영업이익`,l(i,_.v),l(a,v.v)],[`당기순이익`,l(i,y.v),l(a,b.v)],[`영업이익률`,x.v==null?`—`:`${$(x.v,2)}%`,S.v==null?`—`:`${$(S.v,2)}%`],[`최신 분기`,d.key===`—`?`—`:d.key.replace(`Q`,` Q`),f.key===`—`?`—`:f.key.replace(`Q`,` Q`)],[`분기 매출액`,p(d,d.row?.rev),p(f,f.row?.rev)],[`분기 영업이익`,p(d,d.row?.op),p(f,f.row?.op)],[`분기 영업이익률`,m(d.row),m(f.row)]],w=`두 기업의 실데이터 비교${i.cur===a.cur?``:` · 보고 통화가 달라 환율 환산 없이 각자 보고 통화로 표시`} · 해외 기업의 분기 라벨은 보고 기간 종료 달력 분기`,T=[{type:`metrics`,items:[{label:`${i.name} 최근 매출`,value:l(i,h.v,!0),sub:h.year?`${h.year} 회계연도`:void 0},{label:`${a.name} 최근 매출`,value:l(a,g.v,!0),sub:g.year?`${g.year} 회계연도`:void 0},{label:`${i.name} 시가총액`,value:i.mcapEok==null?`미확인`:m3(i.mcapEok,i.cur,!0)},{label:`${a.name} 시가총액`,value:a.mcapEok==null?`미확인`:m3(a.mcapEok,a.cur,!0)}]},{type:`table`,cols:[`지표`,i.name,a.name],rows:C,note:w}],E=`${n=i.name,`${n}${w3(n)?`과`:`와`}`} ${a.name} 비교입니다. 최근 회계연도 매출은 ${i.name} ${l(i,h.v,!0).replace(`—`,`미확인`)}, ${a.name} ${l(a,g.v,!0).replace(`—`,`미확인`)}이고, 영업이익은 ${i.name} ${l(i,_.v,!0).replace(`—`,`미확인`)}, ${a.name} ${l(a,v.v,!0).replace(`—`,`미확인`)}예요. 최신 분기 매출은 ${i.name} ${p(d,d.row?.rev,!0).replace(`—`,`미확인`)}, ${a.name} ${p(f,f.row?.rev,!0).replace(`—`,`미확인`)}입니다. 자세한 비교표는 카드에 있어요.`,D=[],O=async e=>{if(D.push({label:`${e.name} DART 사업보고서`,url:t6(e.dartRcept)},{label:`${e.name} 네이버금융`,url:e.naverUrl}),!e.naverUrl){let t=await this.data.sectorRec(`kr`,e.e.k);t?.src&&D.push({label:`${e.name} 네이버금융`,url:t.src})}};i.isKr?await O(i):D.push({label:`${i.name} SEC EDGAR`,url:n6(i.cik)}),a.isKr?await O(a):D.push({label:`${a.name} SEC EDGAR`,url:n6(a.cik)}),this.data.warmCompany(e.m,e.k),this.data.warmCompany(t.m,t.k);let k=new Set([`quarters/kr`,`quarters/us`]);return(i.isKr||a.isKr)&&k.add(`companies-kr`),i.isKr&&a.isKr||k.add(`us-fundamentals`),{intent:[`compare`],title:`${i.name} vs ${a.name}`,subtitle:`${i.exch} vs ${a.exch} · 최근 회계연도·최신 분기 실적 비교`,say:E,blocks:T,sources:i6(D),chips:[`${i.name} 3분기 실적`,`${a.name} 3분기 실적`,`${a.name} 최근 뉴스`,`${i.name} 최근 뉴스`],datasets:[...k],asOf:this.data.index?.meta.asOf,facts:{A:{name:i.name,cur:i.cur,unit:i.unit,revenue:h,op:_,net:y,opm:x,quarter:d.key,quarterRev:d.row?.rev??null,quarterOp:d.row?.op??null,marketCapEok:i.mcapEok,per:i.per,pbr:i.pbr},B:{name:a.name,cur:a.cur,unit:a.unit,revenue:g,op:v,net:b,opm:S,quarter:f.key,quarterRev:f.row?.rev??null,quarterOp:f.row?.op??null,marketCapEok:a.mcapEok,per:a.per,pbr:a.pbr}},company:l6(e)}}missingSection(e,t,n,r=[]){return{key:e,say:t.endsWith(`.`)||t.endsWith(`요`)?t:`${t}`,blocks:[{type:`missing`,text:t}],sources:i6(r),chips:n,datasets:[]}}},f6=[`삼성전자 3분기 실적은?`,`오뚜기 DART 공시랑 주요 제품 알려줘`,`엔비디아 실적과 최근 뉴스 알려줘`,`ASML 매출 알려줘`,`삼성전자 vs SK하이닉스 비교해 줘`],p6={unit:`통화·단위`,overview:`기업 개요`,finance:`재무·실적`,dart:`공시`,products:`주요 제품`,orders:`수주·R&D`,news:`뉴스·외신`,research:`증권사 리포트`,risk:`리스크`,scenario:`시나리오`,price:`주가·밸류에이션`},m6=`너는 한국 기업분석 에이전트의 홀로그램 진행자 '루미'다.
아래 [실데이터 근거]에 적힌 값만 사용해서 한국어 3~5문장으로 자연스럽게 말해라.
절대 규칙:
1. 근거에 없는 숫자·공시·뉴스·전망을 지어내지 마라. 없으면 "확인된 데이터 없음"이라고 말해라.
2. 통화 단위를 지켜라. USD·EUR 등 해외 종목 금액에 '원'을 붙이지 마라(달러·유로 그대로). 보고 통화를 바꿔 말하지 마라.
3. 숫자는 근거의 숫자를 그대로 쓰고 임의 반올림·환산하지 마라.
4. 마크다운 기호(#, *, -), URL, 이모지를 쓰지 마라. 소리 내어 읽기 좋은 짧은 문장으로 말해라.
5. 첫 문장에서 질문에 바로 답해라. "살펴보겠습니다", "결론적으로" 같은 군더더기 없이 말해라.`;async function h6(e,t,n,r){let i={model:n.model||`gpt-4o-mini`,temperature:.2,max_tokens:400,messages:[{role:`system`,content:m6},{role:`user`,content:`질문: ${e}
제목: ${t.title}
부제: ${t.subtitle??``}

[기본 요약]
${t.say}

[실데이터 근거 JSON]
${function(e){let t=``;try{t=JSON.stringify(e.facts??{})}catch{t=``}return t.length>14e3&&(t=t.slice(0,14e3)),t}(t)}`}]},a=await fetch(`https://api.openai.com/v1/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${n.key}`},body:JSON.stringify(i),signal:r});if(!a.ok){let e=`HTTP ${a.status}`;try{let t=await a.json();t?.error?.message&&(e=t.error.message)}catch{}throw a.status===401?e=`API 키가 올바르지 않음`:a.status===429&&(e=`사용 한도 또는 잔액 부족`),Error(e)}return((await a.json()).choices?.[0]?.message?.content??``).trim()}var g6=`ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ`,_6=`ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ`,v6=` ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ`,y6={ㅏ:{jaw:.52,wide:.16},ㅑ:{jaw:.5,wide:.22},ㅓ:{jaw:.34,round:.08,wide:.12},ㅕ:{jaw:.32,round:.08,wide:.16},ㅗ:{jaw:.22,round:.84,funnel:.26},ㅛ:{jaw:.21,round:.86,funnel:.28},ㅜ:{jaw:.12,round:1,funnel:.1},ㅠ:{jaw:.12,round:1,funnel:.12},ㅡ:{jaw:.1,wide:.26,press:.14},ㅣ:{jaw:.13,wide:.8},ㅐ:{jaw:.28,wide:.5},ㅔ:{jaw:.27,wide:.52}},b6={ㅑ:[`ㅣ`,`ㅏ`],ㅒ:[`ㅣ`,`ㅐ`],ㅕ:[`ㅣ`,`ㅓ`],ㅖ:[`ㅣ`,`ㅔ`],ㅘ:[`ㅗ`,`ㅏ`],ㅙ:[`ㅗ`,`ㅐ`],ㅚ:[`ㅗ`,`ㅔ`],ㅛ:[`ㅣ`,`ㅗ`],ㅝ:[`ㅜ`,`ㅓ`],ㅞ:[`ㅜ`,`ㅔ`],ㅟ:[`ㅜ`,`ㅣ`],ㅠ:[`ㅣ`,`ㅜ`],ㅢ:[`ㅡ`,`ㅣ`]},x6=`ㅁㅂㅃㅍ`,S6=`ㅅㅆㅈㅉㅊ`,C6=`ㄴㄷㄸㄹㅌ`,w6=`ㄱㄲㅋㅎ`;function T6(e){return e?x6.includes(e)?{w:{jaw:.16,close:1},d:.06}:S6.includes(e)?{w:{jaw:.075,wide:.3,press:.24},d:.042}:C6.includes(e)?{w:{jaw:.11,wide:.1,press:.04},d:.036}:w6.includes(e)?e===`ㅎ`?{w:{jaw:.13,press:.06},d:.032}:{w:{jaw:.15,press:.16},d:.034}:null:null}function E6(e){return e?x6.includes(e)?{w:{jaw:.15,close:1},d:.055}:S6.includes(e)?{w:{jaw:.085,wide:.18,press:.22},d:.038}:C6.includes(e)?{w:{jaw:.12,wide:.08},d:.036}:`ㄱㅋㄲ`.includes(e)?{w:{jaw:.13,press:.2},d:.036}:e===`ㅇ`?{w:{jaw:.11,round:.05},d:.03}:e===`ㅎ`?{w:{jaw:.1,wide:.1},d:.032}:{w:{jaw:.1,press:.08},d:.034}:null}var eb=e=>Math.min(1.3,Math.max(.8,e||1)),tb=(e,t,n)=>{let r=eb(t);return n?e/r:Math.max(.03,e/r**.7)};function nb(e,t=1){let n=[],r=new Float32Array(e.length),i=function(e){let t=[];for(let n of e){let e=n.charCodeAt(0)-44032;e<0||e>11171?t.push(null):t.push({cho:g6[Math.floor(e/588)],jung:_6[Math.floor(e%588/28)],jong:v6[e%28].trim()})}for(let e=0;e<t.length-1;e++){let n=t[e],r=t[e+1];n&&r&&n.jong&&n.jong!==`ㅇ`&&!r.cho&&(r.cho=n.jong,n.jong=``)}return t}(e),a=0,o=0,s=(e,t,r)=>{e<=0||(n.push({start:a,end:a+e,w:t,kind:r}),a+=e)},c=e=>{a+=e/eb(t)};for(let n=0;n<e.length;n++){let l=e[n],u=i[n];if(r[n]=a,u){o++;let e=T6(u.cho);e&&s(tb(e.d,t,!1),e.w,`onset`);let n=b6[u.jung];n?(s(tb(.04,t,!0),y6[n[0]],`vowel`),s(tb(.092,t,!0),y6[n[1]],`vowel`)):s(tb(.108,t,!0),y6[u.jung]??{jaw:.25},`vowel`);let r=E6(u.jong);r&&s(tb(r.d,t,!1),r.w,`coda`)}else l===` `?c(.042):l===`,`||l===`·`||l===`/`||l===`:`||l===`;`?c(.12):l===`.`||l===`?`||l===`!`||l===`。`?c(.17):l===`-`||l===`~`||l===`(`||l===`)`||l===`"`||l===`'`||l===`…`?c(.038):/[0-9A-Za-z]/.test(l)?s(tb(.07,t,!0),{jaw:.22,wide:.22},`other`):c(.022)}return a+=.08,{text:e,cues:n,charStart:r,duration:a,syllables:o}}var rb=e=>e<0?0:e>1?1:e;function ib(e,t){let n={jaw:0,round:0,wide:0,close:0,funnel:0,press:0};if(!e||t<0||t>e.duration)return n;let r=e.cues,i=0,a=r.length-1,o=r.length;for(;i<=a;){let e=i+a>>1;r[e].end+.022>=t?(o=e,a=e-1):i=e+1}let s=.022,c=0;for(let e=Math.max(0,o-1);e<r.length;e++){let i=r[e];if(i.start-s>t)break;let a=rb((t-(i.start-s))/s)*rb((i.end+s-t)/s);if(a<=0)continue;c+=a;let o=i.w;n.jaw+=(o.jaw??0)*a,n.round+=(o.round??0)*a,n.wide+=(o.wide??0)*a,n.close+=(o.close??0)*a,n.funnel+=(o.funnel??0)*a,n.press+=(o.press??0)*a}if(c>0){let e=Math.max(1,c);n.jaw=Math.min(.55,n.jaw/e),n.round=Math.min(1,n.round/e),n.wide=Math.min(1,n.wide/e),n.close=Math.min(1,n.close/e),n.funnel=Math.min(.45,n.funnel/e),n.press=Math.min(1,n.press/e)}return n}function ab(e,t){if(!e.charStart.length)return 0;let n=Math.max(0,Math.min(e.text.length-1,Math.floor(t)));return e.charStart[n]??0}var ob={ɐ:{jaw:.62},ʌ:{jaw:.44,round:.18},ɛ:{jaw:.4,wide:.4},e:{jaw:.34,wide:.46},o:{jaw:.28,round:.85,funnel:.24},u:{jaw:.19,round:1,funnel:.12},ɨ:{jaw:.13,wide:.32},i:{jaw:.15,wide:.85},j:{jaw:.13,wide:.7},w:{jaw:.16,round:1},ɥ:{jaw:.11,round:.8},ɰ:{jaw:.12,wide:.34}},sb=[[`sɕ`,{jaw:.09,keep:.55,wide:.26}],[`ʑ`,{jaw:.1,keep:.6,wide:.2}],[`ndtɾɭʎɲ`,{jaw:.18,keep:.75}],[`kɡcɟŋ`,{jaw:.26,keep:.9}],[`hɦxɣçʝɸβ`,{jaw:.42,keep:1}]],cb=()=>({jaw:0,round:0,wide:0,close:0,funnel:0,press:0}),lb=[`jaw`,`round`,`wide`,`close`,`funnel`,`press`],ub=e=>{let t=e.includes(`ɕ`)?`ɕ`:e.includes(`ʑ`)?`ʑ`:e[0]??``;return sb.find(([e])=>e.includes(t))?.[1]??null},db=e=>ob[e[0]??``]??null,fb=e=>1/(1+Math.exp(-2.56*e)),pb=class{loud;step;keys=[];out=cb();constructor(e,t=null,n=.01){this.loud=t,this.step=n;let r=(t,n)=>{for(let r=t+n,i=0;r>=0&&r<e.length&&i<3;r+=n,i++){let t=e[r];if(t[2]===`sil`)return null;let n=db(t[2]);if(n)return n}return null};e.forEach(([e,t,n],i)=>{let a=cb(),o=db(n);if(!(t<=e)){if(n!==`sil`&&n!==`spn`){if(o)Object.assign(a,o);else{let e=r(i,1),t=r(i,-1),o=e??t,s=t??e,c=e=>.7*(o?.[e]??0)+.3*(s?.[e]??0);if((e=>`mpb`.includes(e[0]??``)||e[0]===`β`&&!e.includes(`ʷ`))(n))a.close=1,a.round=c(`round`)*.35,a.wide=c(`wide`)*.25;else{let e=ub(n)??{jaw:.2,keep:.8};a.jaw=Math.min(e.jaw,c(`jaw`)*.8+.03),a.round=c(`round`)*e.keep,a.funnel=c(`funnel`)*e.keep,a.wide=Math.max(c(`wide`)*e.keep,(e.wide??0)*(1-a.round)),n.includes(`ʷ`)&&(a.round=Math.max(a.round,.8))}}}this.keys.push({s:e,e:t,m:a})}})}get end(){return this.keys.at(-1)?.e??0}at(e){let t=this.out;for(let e of lb)t[e]=0;let n=0;for(let{s:r,e:i,m:a}of this.keys){if(i<e-.12)continue;if(r>e+.12)break;let o=fb((e-r)/.026)-fb((e-i)/.026);n+=o;for(let e of lb)e!==`close`&&(t[e]+=a[e]*o);if(a.close){let n=(r+i)/2,a=Math.max(.022,(i-r)/2);t.close=Math.max(t.close,sp((a+.028-Math.abs(e-n))/.03,0,1))}}if(n>0)for(let e of lb)e!==`close`&&(t[e]/=Math.max(1,n));let r=this.loud,i=r?.length?r[sp(Math.round(e/this.step),0,r.length-1)]??0:.6;return t.jaw=sp(t.jaw*(.72+.46*i),0,.62),t}};function mb(e,t,n=.01){let r=Math.max(1,Math.ceil(e.length/t/n)),i=Math.round(t*n),a=new Float32Array(r);for(let t=0;t<r;t++){let n=0,r=Math.max(0,(t-1)*i),o=Math.min(e.length,(t+2)*i);for(let t=r;t<o;t++)n+=e[t]*e[t];a[t]=Math.sqrt(n/Math.max(1,o-r))}let o=[...a].sort((e,t)=>e-t)[Math.floor(r*.92)]||1e-6;return a.map(e=>sp(e/o,0,1))}var hb={state:`idle`,got:0,total:0,error:``,steps:0,ratio:0,voices:0},gb=class{worker=null;statusObj={...hb};seq=0;wait=new Map;listeners=new Set;startedAt=0;readyAt=0;loadStartAt=0;constructor(){}get status(){return{...this.statusObj}}get ready(){return this.statusObj.state===`ready`}onChange(e){return this.listeners.add(e),()=>this.listeners.delete(e)}emit(){let e=this.status;for(let t of this.listeners)t(e)}spawn(){if(this.worker)return this.worker;let e=new Worker(new URL(new URL(`voice.worker-BR8SxTQk.js`,import.meta.url).href,``+import.meta.url),{type:`module`});return e.onmessage=t=>this.onMessage(e,t.data),e.onerror=()=>{this.worker===e&&this.fail(`engine`)},this.worker=e,e}onMessage(e,t){if(this.worker!==e)return;let n=this.statusObj;if(t.type===`progress`)n.got=t.got??0,n.total=t.total??n.total,n.state=n.got>=n.total&&n.total>0?`loading`:`download`,this.emit();else if(t.type===`stage`)n.state=`loading`,this.emit();else if(t.type===`ready`)n.state=`ready`,n.ratio=t.ratio??0,n.steps=t.steps??4,n.voices=t.voices??0,n.got=n.total,this.readyAt=performance.now(),this.emit();else if(t.type===`failed`)this.fail(t.code===`network`?`network`:`engine`);else if(t.type===`said`){let e=t.id??0,n=this.wait.get(e);this.wait.delete(e),n&&n.ok(t.line&&!t.failed?t.line:null),t.failed&&this.emit()}}fail(e){this.statusObj.state=`error`,this.statusObj.error=e,this.emit();for(let e of this.wait.values())e.ok(null);this.wait.clear();try{this.worker?.terminate()}catch{}this.worker=null}load(){let e=this.statusObj.state;if(e!==`probing`&&e!==`download`&&e!==`loading`&&e!==`ready`){e===`error`&&(Object.assign(this.statusObj,hb),this.worker=null),this.statusObj.state=`probing`,this.loadStartAt=performance.now(),this.startedAt=this.loadStartAt,this.emit();try{this.spawn().postMessage({type:`load`,base:new URL(`./`,document.baseURI).href})}catch{this.fail(`engine`)}}}speak(e,t){if(!this.worker||this.statusObj.state!==`ready`)return Promise.resolve(null);let n=++this.seq;return new Promise(r=>{this.wait.set(n,{ok:r});try{this.worker?.postMessage({type:`speak`,id:n,text:e,voice:Math.max(0,Math.round(t.voice)||0),rate:t.rate||1,more:!!t.more})}catch{this.wait.delete(n),r(null)}})}cancel(){let e=++this.seq;try{this.worker?.postMessage({type:`stop`,before:e})}catch{}for(let e of this.wait.values())e.ok(null);this.wait.clear()}get readyMs(){return this.readyAt?this.readyAt-this.loadStartAt:null}get loadStarted(){return this.startedAt}dispose(){this.cancel();try{this.worker?.terminate()}catch{}this.worker=null,this.listeners.clear()}},_b=class extends Error{code;constructor(e,t){super(t),this.code=e}},vb=[[`coral`,`Coral · 산호 (따뜻한 여성 · 기본)`],[`nova`,`Nova · 노바 (밝고 또렷한 여성)`],[`shimmer`,`Shimmer · 시머 (부드러운 여성)`],[`sage`,`Sage · 세이지 (차분한 여성)`],[`alloy`,`Alloy · 얼로이 (중성적)`],[`ash`,`Ash · 애시 (단정한 남성)`],[`echo`,`Echo · 에코 (부드러운 남성)`],[`fable`,`Fable · 페이블 (이야기하듯)`],[`onyx`,`Onyx · 오닉스 (깊은 남성)`]],yb=[[`gpt-4o-mini-tts`,`gpt-4o-mini-tts (최신 · 표현 지시 지원)`],[`tts-1`,`tts-1 (빠름)`]],bb=24e3,xb=`한국어 뉴스 앵커처럼 또박또박하지만 친근하고 따뜻한 실제 사람의 목소리로, 자연스러운 억양과 호흡으로 말해 주세요. 기계적이거나 과장된 억양은 피하세요.`;async function Sb(e,t){let n=performance.now(),r=t.model||`gpt-4o-mini-tts`,i={model:r,voice:t.voice||`coral`,input:e,response_format:`pcm`,speed:Math.min(2,Math.max(.5,t.speed||1))},a;r.startsWith(`gpt-4o`)&&(i.instructions=xb);try{a=await fetch(`https://api.openai.com/v1/audio/speech`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${t.key}`},body:JSON.stringify(i),signal:t.signal??null})}catch(e){throw e?.name===`AbortError`?new _b(`aborted`,`aborted`):new _b(`network`,`OpenAI에 연결하지 못했어요`)}if(!a.ok){let e=`HTTP ${a.status}`;try{let t=await a.json();t?.error?.message&&(e=t.error.message)}catch{}throw new _b(a.status===401?`auth`:a.status===429?(await Promise.resolve(e)).toLowerCase().includes(`quota`)?`quota`:`rate`:a.status===402?`quota`:a.status===404||a.status===400?`model`:`unknown`,e)}let o=[],s=0;if(a.body){let e=a.body.getReader();for(;;){let{done:t,value:n}=await e.read();if(t)break;n&&(o.push(n),s+=n.length)}}else o.push(new Uint8Array(await a.arrayBuffer())),s=o[0].length;let c=new Uint8Array(s>>1<<1),l=0;for(let e of o)c.set(e,l),l+=e.length;let u=c.length>>1,d=new Float32Array(u),f=new DataView(c.buffer);for(let e=0;e<u;e++)d[e]=f.getInt16(e*2,!0)/32768;return{pcm:d,rate:bb,ms:performance.now()-n}}var Cb=[...`ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ`],wb=[...`ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ`],Tb=[``,...`ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ`],Eb=e=>{let t=e.charCodeAt(0)-44032;return t<0||t>11171?null:{cho:Cb[Math.floor(t/588)],jung:wb[Math.floor(t%588/28)],jong:Tb[t%28]}},e8=e=>String.fromCharCode(44032+(Cb.indexOf(e.cho)*21+wb.indexOf(e.jung))*28+Tb.indexOf(e.jong)),t8=[`영`,`일`,`이`,`삼`,`사`,`오`,`육`,`칠`,`팔`,`구`],n8=[``,`한`,`두`,`세`,`네`,`다섯`,`여섯`,`일곱`,`여덟`,`아홉`],r8=[``,`열`,`스물`,`서른`,`마흔`,`쉰`,`예순`,`일흔`,`여든`,`아흔`],i8=e=>[[1e3,`천`],[100,`백`],[10,`십`]].reduce((t,[n,r])=>{let i=Math.floor(e/n)%10;return t+(i?(i>1?t8[i]:``)+r:``)},``)+(e%10?t8[e%10]:``);function a8(e){if(e===0)return`영`;if(!Number.isSafeInteger(e))return[...String(e)].map(e=>t8[e]??``).join(``);let t=[],n=0,r=e;for(;r>0;r=Math.floor(r/1e4),n++){let e=r%1e4;if(e&&t.unshift((n===1&&e===1?``:i8(e))+[``,`만`,`억`,`조`][n]),n===3)break}return t.join(` `)}var o8=e=>e===20?`스무`:r8[Math.floor(e/10)]+n8[e%10],s8=e=>[...e].map(e=>e===`0`?`공`:t8[e]).join(``),c8=`시간.가지.마리.사람.그루.송이.켤레.군데.걸음.조각.방울.숟가락.큰술.작은술.바퀴.그릇.봉지.상자.개.명.살.시.번.잔.권.장.대.달.벌.채.곳.배.판.통.병.줄.쌍.끼`.split(`.`),l8={"%":`퍼센트`,"℃":`도`,"°C":`도`,"°":`도`,km:`킬로미터`,cm:`센티미터`,mm:`밀리미터`,m:`미터`,kg:`킬로그램`,mg:`밀리그램`,g:`그램`,ml:`밀리리터`,mL:`밀리리터`,L:`리터`,l:`리터`,GB:`기가바이트`,MB:`메가바이트`,TB:`테라바이트`,kcal:`킬로칼로리`,Hz:`헤르츠`,"㎞":`킬로미터`,"㎏":`킬로그램`,"㎝":`센티미터`,"㎡":`제곱미터`,$:`달러`},u8=Object.keys(l8).sort((e,t)=>t.length-e.length).map(e=>e.replace(/[$°]/g,`\\$&`)).join(`|`);function d8(e,t,n){let r=Number(e.replaceAll(`,`,``));if(t)return`${a8(r)} 점 ${[...t].map(e=>t8[e]).join(``)}`;if(/^0\d/.test(e))return s8(e);let i=n.trimStart(),a=i===n?` `:``;if(/^월/.test(i))return r===6?`유`:r===10?`시`:a8(r);if(/^(개월|개국|개년|개소|시리즈|배속|장조|단조|번지|번째 줄|대손)/.test(i)||/^대/.test(i)&&r%10==0)return a8(r);let o=c8.find(e=>i.startsWith(e));return/^번째/.test(i)&&r===1?`첫${a}`:o&&r>0&&r<100&&!(o===`시`&&r>12)&&!(o===`배`&&r>20)?o8(r)+a:a8(r)+(o?a:``)}var f8={A:`에이`,B:`비`,C:`시`,D:`디`,E:`이`,F:`에프`,G:`지`,H:`에이치`,I:`아이`,J:`제이`,K:`케이`,L:`엘`,M:`엠`,N:`엔`,O:`오`,P:`피`,Q:`큐`,R:`아르`,S:`에스`,T:`티`,U:`유`,V:`브이`,W:`더블유`,X:`엑스`,Y:`와이`,Z:`제트`},p8={lumi:`루미`,youtube:`유튜브`,google:`구글`,iphone:`아이폰`,android:`안드로이드`,apple:`애플`,windows:`윈도우`,internet:`인터넷`,python:`파이썬`,javascript:`자바스크립트`,java:`자바`,netflix:`넷플릭스`,instagram:`인스타그램`,facebook:`페이스북`,samsung:`삼성`,microsoft:`마이크로소프트`,chrome:`크롬`,wifi:`와이파이`,"wi-fi":`와이파이`,bluetooth:`블루투스`,email:`이메일`,app:`앱`,web:`웹`,ok:`오케이`,okay:`오케이`,hello:`헬로`,hi:`하이`,thank:`땡큐`,you:`유`,nasa:`나사`,gemma:`젬마`,chatgpt:`챗지피티`,data:`데이터`,robot:`로봇`,computer:`컴퓨터`,music:`뮤직`,love:`러브`,vs:`대`};function m8(e){let t=e.replace(/```[\s\S]*?(```|$)/g,` `).replace(/\[([^\]]+)\]\([^)]*\)/g,`$1`).replace(/https?:\/\/\S+/g,` `).replace(/^\s{0,3}(#{1,6}|>|[-*•·]|\d+[.)])\s+/gm,``).replace(/[*_`~#|]+/g,e=>e===`~`?`~`:``).replace(/[\p{Extended_Pictographic}\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}\u200d\ufe0f\u20e3]/gu,e=>/[0-9#*]/.test(e)?e:``).replace(/\s+/g,` `).replace(/\s+([.,!?])/g,`$1`).trim().replace(/\s?\([^()가-힣]*\)/g,``).replace(/[()[\]{}"“”‘’'「」『』《》<>]/g,` `).replace(/[\u4e00-\u9fff]+/g,` `);return t=t.replace(/(\d{1,2}):([0-5]\d)(?!\d)/g,(e,t,n)=>`${t}시${Number(n)?` ${Number(n)}분`:``}`).replace(/\b(\d{2,4})-(\d{3,4})(?:-(\d{4}))?\b/g,(e,t,n,r)=>[t,n,r].filter(Boolean).map(s8).join(` `)).replace(/(\d{4})-(\d{1,2})-(\d{1,2})/g,`$1년 $2월 $3일`).replace(/(?<![\d/])(\d{1,3})\/(\d{1,3})(?![\d/])/g,(e,t,n)=>`${a8(Number(n))}분의 ${a8(Number(t))}`).replace(RegExp(`(\\d)\\s?(${u8})(?![A-Za-z])`,`g`),(e,t,n)=>`${t} ${l8[n]}`).replace(/\$\s?([\d,.]*\d)/g,`$1 달러`).replace(RegExp(`(\\d)\\s*[~∼–]\\s*(\\d+)\\s?(${c8.join(`|`)})(?!월|국|년)`,`g`),`$1$3에서 $2$3`).replace(/(\d)\s*[~∼–]\s*(?=\d)/g,`$1에서 `).replace(/(^|\s)[-−](?=\d)/g,`$1마이너스 `).replace(/(\d[\d,]*)(?:\.(\d+))?/g,(e,t,n,r,i)=>/,$/.test(t)?`${d8(t.replace(/,+$/,``),n,``)},`:d8(t,n,i.slice(r+e.length))).replace(/\+/g,` 더하기 `).replace(/=/g,` 는 `).replace(/×/g,` 곱하기 `).replace(/÷/g,` 나누기 `).replace(/&/g,` 그리고 `).replace(/[~∼]/g,``).replace(/[…·]+/g,`, `).replace(/[:;]/g,`,`).replace(/\s[-–—]\s/g,`, `).replace(/[/\\^@#$%]/g,` `),t=t.replace(/[A-Za-z][A-Za-z-]*/g,e=>p8[e.toLowerCase()]??(/^[A-Z]{1,5}$/.test(e)||e.length===1?[...e.toUpperCase()].map(e=>f8[e]).join(``):e)),t=t.replace(/\s+/g,` `).replace(/\s+([.,!?])/g,`$1`).replace(/,+(?=[,.!?])/g,``).replace(/^[\s,.]+/,``).trim(),{spoken:t,exact:!/[^가-힣\s.,!?-]/.test(t)}}var h8={ㄳ:[`ㄱ`,`ㅆ`],ㄵ:[`ㄴ`,`ㅈ`],ㄺ:[`ㄹ`,`ㄱ`],ㄻ:[`ㄹ`,`ㅁ`],ㄼ:[`ㄹ`,`ㅂ`],ㄽ:[`ㄹ`,`ㅆ`],ㄾ:[`ㄹ`,`ㅌ`],ㄿ:[`ㄹ`,`ㅍ`],ㅄ:[`ㅂ`,`ㅆ`],ㄶ:[`ㄴ`,``],ㅀ:[`ㄹ`,``]},g8={ㄲ:`ㄱ`,ㅋ:`ㄱ`,ㄳ:`ㄱ`,ㄺ:`ㄱ`,ㅅ:`ㄷ`,ㅆ:`ㄷ`,ㅈ:`ㄷ`,ㅊ:`ㄷ`,ㅌ:`ㄷ`,ㅎ:`ㄷ`,ㅍ:`ㅂ`,ㅄ:`ㅂ`,ㄿ:`ㅂ`,ㄼ:`ㄹ`,ㄽ:`ㄹ`,ㄾ:`ㄹ`,ㅀ:`ㄹ`,ㄻ:`ㅁ`,ㄵ:`ㄴ`,ㄶ:`ㄴ`},_8={ㄱ:`ㄲ`,ㄷ:`ㄸ`,ㅂ:`ㅃ`,ㅅ:`ㅆ`,ㅈ:`ㅉ`},v8={ㄱ:`ㅋ`,ㄷ:`ㅌ`,ㅂ:`ㅍ`,ㅈ:`ㅊ`},y8={ㄱ:`ㅇ`,ㄷ:`ㄴ`,ㅂ:`ㅁ`};function b8(e){let t=[...e].map(Eb).filter(Boolean);for(let e=0;e<t.length;e++){let n=t[e],r=t[e+1];if(!r){n.jong=g8[n.jong]??n.jong;break}if(r.cho===`ㅇ`){if(n.jong===`ㅇ`||!n.jong)continue;if(n.jong===`ㅎ`){n.jong=``;continue}let[e,t]=h8[n.jong]??[``,n.jong];t||(t=e,e=``),r.jung===`ㅣ`&&(t===`ㄷ`||t===`ㅌ`)&&(t=t===`ㄷ`?`ㅈ`:`ㅊ`),n.jong=e,r.cho=t;continue}if(`ㅎㄶㅀ`.includes(n.jong)&&n.jong){let e=h8[n.jong]?.[0]??``;if(v8[r.cho]){r.cho=v8[r.cho],n.jong=e;continue}if(r.cho===`ㅅ`){r.cho=`ㅆ`,n.jong=e;continue}n.jong=r.cho===`ㄴ`&&!e?`ㄴ`:e}if(r.cho===`ㅎ`&&n.jong){let e=h8[n.jong]?.[1]||n.jong,t=e===`ㅈ`?`ㅊ`:v8[g8[e]??e];if(t){r.cho=t===`ㅌ`&&e!==`ㅅ`&&(r.jung===`ㅣ`||r.jung===`ㅕ`&&(!r.jong||r.jong===`ㅆ`))?`ㅊ`:t,n.jong=h8[n.jong]?.[0]??``;continue}}let i=`ㄵㄼㄾ`.includes(n.jong)&&n.jong;n.jong=g8[n.jong]??n.jong;let a=`ㄱㄷㅂ`.includes(n.jong)&&n.jong;(a||i)&&_8[r.cho]?r.cho=_8[r.cho]:a&&(r.cho===`ㄴ`||r.cho===`ㅁ`)?n.jong=y8[n.jong]:a&&r.cho===`ㄹ`?(n.jong=y8[n.jong],r.cho=`ㄴ`):(n.jong===`ㅁ`||n.jong===`ㅇ`)&&r.cho===`ㄹ`?r.cho=`ㄴ`:(n.jong===`ㄴ`&&r.cho===`ㄹ`||n.jong===`ㄹ`&&r.cho===`ㄴ`)&&(n.jong=`ㄹ`,r.cho=`ㄹ`)}return t.forEach((e,t)=>{e.jung===`ㅢ`&&(t>0||e.cho!==`ㅇ`)&&(e.jung=`ㅣ`),e.jung===`ㅕ`&&`ㅈㅉㅊ`.includes(e.cho)&&(e.jung=`ㅓ`),e.jung===`ㅖ`&&!`ㅇㄹ`.includes(e.cho)&&(e.jung=`ㅔ`)}),t.map(e8).join(``)}var x8=e=>e.split(/[^가-힣]+/).filter(Boolean).map(b8).join(` `),S8={ㅏ:[``,`ɐ`],ㅐ:[``,`ɛ`,`e`],ㅑ:[`j`,`ɐ`],ㅒ:[`j`,`ɛ`,`e`],ㅓ:[``,`ʌ`],ㅔ:[``,`e`,`ɛ`],ㅕ:[`j`,`ʌ`],ㅖ:[`j`,`e`,`ɛ`],ㅗ:[``,`o`],ㅘ:[`w`,`ɐ`],ㅙ:[`w`,`e`],ㅚ:[`w`,`e`],ㅛ:[`j`,`o`],ㅜ:[``,`u`],ㅝ:[`w`,`ʌ`],ㅞ:[`w`,`e`],ㅟ:[`w`,`i`],ㅠ:[`j`,`u`],ㅡ:[``,`ɨ`],ㅢ:[`ɰ`,`i`],ㅣ:[``,`i`]},C8={"":[``],ㄱ:[`k̚`,``],ㄴ:[`n`],ㄷ:[`t̚`,``],ㄹ:[`ɭ`],ㅁ:[`m`],ㅂ:[`p̚`,``],ㅇ:[`ŋ`]},w8={ㄱ:[`k ɡ`,`c ɟ`,`kʷ ɡʷ`],ㄲ:[`k͈ k͈ː`,`c͈`,`k͈ʷ`],ㄴ:[`n nː`,`ɲ`,``],ㄷ:[`t d`,`tʲ dʲ`,`tʷ dʷ`],ㄸ:[`t͈ t͈ː`,`t͈ʲ`,``],ㄹ:[`ɾ ɭ ɭː`,`ɾʲ ʎ ʎː`,`ɾʷ`],ㅁ:[`m mː`,`mʲ mʲː`,``],ㅂ:[`p b β`,`pʲ bʲ`,`pʷ bʷ`],ㅃ:[`p͈ p͈ː`,`p͈ʲ`,`p͈ʷ`],ㅅ:[`sʰ s`,`ɕʰ`,`sʷ`],ㅆ:[`s͈ s͈ː`,`ɕ͈`,`s͈ʷ`],ㅈ:[`tɕ dʑ`,`tɕ dʑ`,`tɕʷ dʑʷ`],ㅉ:[`tɕ͈ tɕ͈ː`,`tɕ͈`,`tɕ͈ʷ`],ㅊ:[`tɕʰ tɕʰː`,`tɕʰ`,``],ㅋ:[`kʰ kʰː`,`cʰ cʰː`,``],ㅌ:[`tʰ tʰː`,`tʰ`,``],ㅍ:[`pʰ pʰː`,`pʰ`,``],ㅎ:[`h ɦ`,`ç ʝ`,`ɸʷ βʷ`]};function T8({cho:e,jung:t,jong:n}){let[r,...i]=S8[t],a=[];if(e===`ㅇ`)a.push(r===`w`&&t===`ㅟ`?[`ɥ`]:r?[r]:[]),t===`ㅢ`&&a.push([]);else{let[n,i,o]=w8[e].map(e=>e.split(` `).filter(Boolean));r===`w`?(o.forEach(e=>a.push([e])),(o.length?[n[0]]:n).forEach(e=>a.push([e,`w`]))):r===`j`||t===`ㅣ`||t===`ㅟ`?(i.forEach(e=>a.push([e])),r&&a.push([n[0],`j`])):n.forEach(e=>a.push([e])),e===`ㅎ`&&t===`ㅡ`&&a.push([`x`],[`ɣ`]),e===`ㅎ`&&t===`ㅜ`&&a.push([`ɸ`],[`β`])}let o=[];for(let e of a)for(let t of i)for(let r of C8[n])o.push([...e,t,...r?[r]:[]]);return o}var E8=[-6,-4,-2,-1,0,1,2,4,6],ex=1024,tx=44100,nx=[`sil`,`ɐ`,`ʌ`,`ɛ`,`e`,`o`,`u`,`ɨ`,`i`,`j`,`w`,`ɥ`,`ɰ`,`m`,`n`,`ŋ`,`l`,`P`,`T`,`K`,`S`,`C`,`H`],rx=Float32Array.from({length:ex},(e,t)=>.5-.5*Math.cos(2*Math.PI*t/ex)),ix=Float32Array.from({length:ex/2},(e,t)=>Math.cos(2*Math.PI*t/ex)),ax=Float32Array.from({length:ex/2},(e,t)=>-Math.sin(2*Math.PI*t/ex)),ox=Uint16Array.from({length:ex},(e,t)=>{let n=0;for(let e=0;e<10;e++)t&1<<e&&(n|=1<<9-e);return n});function sx(e,t){for(let n=2;n<=ex;n<<=1){let r=n>>1,i=ex/n;for(let a=0;a<ex;a+=n)for(let n=0;n<r;n++){let o=ix[n*i],s=ax[n*i],c=a+n,l=c+r,u=e[l]*o-t[l]*s,d=e[l]*s+t[l]*o;e[l]=e[c]-u,t[l]=t[c]-d,e[c]+=u,t[c]+=d}}}var cx=e=>1127*Math.log(1+e/700),lx=Array.from({length:34},(e,t)=>700*(Math.exp((cx(60)+(cx(8e3)-cx(60))*t/33)/1127)-1)*ex/tx);function ux(e,t,n,r){let i=0;for(let a of E8){let o=Math.min(n-1,Math.max(0,t+a))*32;for(let t=0;t<32;t++)r[i++]=e[o+t]}return r}function dx(e,t,n){let r=function(e){let t=[{p:`sil`,opt:!0}];for(let n of e.split(` `).filter(Boolean)){for(let e of n)for(let n of T8(Eb(e))[0])t.push({p:n,opt:!1});t.push({p:`sil`,opt:!0})}return t}(n),i=r.length,a=function(e,t){let n=t.length/32,r=nx.length,i=new Float32Array(n*r),a=new Float32Array(32*E8.length);for(let o=0;o<n;o++){let s=ux(t,o,n,a);e.layers.forEach((t,n)=>{let r=new Float32Array(t.r);for(let i=0;i<t.r;i++){let a=t.b[i],o=i*t.c;for(let e=0;e<t.c;e++)a+=t.w[o+e]*s[e];r[i]=n<e.layers.length-1&&a<0?0:a}s=r});let c=-1/0;for(let e of s)c=Math.max(c,e);let l=0;for(let e of s)l+=Math.exp(e-c);let u=c+Math.log(l);for(let t=0;t<r;t++)i[o*r+t]=s[t]-u-.7*e.prior[t]}return i}(e,function(e){let t=Math.max(1,Math.floor(e.length/441)),n=new Float32Array(t*32),r=new Float32Array(ex),i=new Float32Array(ex),a=new Float32Array(ex/2);for(let o=0;o<t;o++){let t=o*441+220-ex/2;for(let n=0;n<ex;n++)r[ox[n]]=(e[t+n]??0)*rx[n],i[n]=0;sx(r,i);for(let e=0;e<ex/2;e++)a[e]=r[e]*r[e]+i[e]*i[e];for(let e=0;e<32;e++){let[t,r,i]=[lx[e],lx[e+1],lx[e+2]],s=0;for(let e=Math.max(1,Math.ceil(t));e<i;e++)s+=a[e]*(e<r?(e-t)/(r-t):(i-e)/(i-r));n[o*32+e]=Math.log(s+1e-4)}}let o=0;for(let e of n)o+=e;o/=n.length;let s=0;for(let e of n)s+=(e-o)**2;s=Math.sqrt(s/n.length)+.001;for(let e=0;e<n.length;e++)n[e]=(n[e]-o)/s;return n}(t)),o=nx.length,s=a.length/o,c=r.map(e=>function(e){if(e===`sil`||e===`spn`)return 0;let t=e[0],n=e.includes(`ʑ`)||e.startsWith(`tɕ`)?`C`:`pbɸβ`.includes(t)?`P`:`td`.includes(t)?`T`:`kɡɟc`.includes(t)?`K`:`sɕ`.includes(t)?`S`:`hɦxɣçʝ`.includes(t)?`H`:`ɲn`.includes(t)?`n`:`ɾɭʎ`.includes(t)?`l`:t;return nx.indexOf(n)}(e.p));if(i<3||s<i)return null;let l=new Float32Array(i).fill(-1e9),u=new Uint8Array(s*i);l[0]=a[c[0]],l[1]=a[c[1]];for(let e=1;e<s;e++){let t=new Float32Array(i);for(let n=0;n<i;n++){let s=l[n]-.05,d=0;n>0&&l[n-1]-.4>s&&(s=l[n-1]-.4,d=1),n>1&&r[n-1].opt&&l[n-2]-.4>s&&(s=l[n-2]-.4,d=2),t[n]=s+a[e*o+c[n]],u[e*i+n]=d}l=t}let d=l[i-1]>l[i-2]?i-1:i-2;if(l[d]<-1e8)return null;let f=[],p=s;for(let e=s-1;e>=0;e--){let t=e?u[e*i+d]:1;t&&(f.push([e*441/tx,p*441/tx,r[d].p]),p=e,d-=t)}return f.reverse()}function fx(e){return{prior:e.prior,layers:e.layers.map(e=>{let t=atob(e.w.d),n=new Float32Array(t.length);for(let r=0;r<t.length;r++){let i=t.charCodeAt(r);n[r]=(i>127?i-256:i)*e.w.s}return{r:e.r,c:e.c,w:n,b:Float32Array.from(e.b)}})}}var px={prior:[-1.1762,-2.4983,-2.9487,-4.6648,-3.6487,-2.8017,-3.8248,-4.2749,-2.9899,-5.2635,-5.3882,-8.9616,-8.3297,-3.4579,-2.783,-3.8876,-3.2329,-3.8931,-3.4311,-2.8839,-3.0524,-3.0863,-4.4171],layers:[{r:128,c:288,w:{s:.005523309577256441,d:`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`},b:[.2452,.2642,.223,-.007,.157,-.1072,-.0362,.0682,.0259,-.1498,-.0849,-.0377,.1139,-.0069,.0862,.0079,.1503,-.1032,.0275,-.0181,-.0129,-.1293,.2457,.088,-.152,-.0428,.157,-.0135,-.0328,.0787,-.0452,-.0904,-.2439,-.076,-.0245,.1114,.0249,-.0364,.042,-.0978,-.1157,-.027,-.0904,-.0516,.0154,.0646,-.224,.3015,-.0793,.0581,.0204,.0987,-.1632,.2167,.149,-.2094,.2031,-.2278,-.3016,.0329,.0305,.2193,.0121,-.3404,-.0223,-.0111,.0754,-.0204,.3129,.1603,.2183,-.0661,.1775,-.1022,.1059,.2575,-.1209,-.0805,-.2366,-.1101,-.0978,-.0917,-.0925,-.1786,-.2339,.4498,.1455,.0347,-.0576,.2144,.1512,.0286,-.0816,-.3302,.1072,-.0701,-.282,-.0245,-.0055,-.0447,-.0042,.1041,-.3024,.0815,-.0368,.0816,.2354,-.1447,-.2278,.0176,.0236,-.3013,.2626,.0438,-.0941,-.0119,.1001,-.0422,.0792,.0106,.1384,-.1268,-.1428,.0199,-.0881,.1168,.1106,-.0572]},{r:96,c:128,w:{s:.006027367897331715,d:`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`},b:[.0214,.2659,-.0337,.0185,.3058,.0566,.0757,.0578,-.0356,.0318,.2913,.251,-.0197,.0273,-.0769,.0991,.1532,.0133,.1585,-.0329,.0179,-.1064,-.1151,.1302,.3333,.0941,.0668,-.0586,-.006,.1865,.0398,.1199,-.0371,-.0824,-.0073,.0135,.0742,-.0616,.0717,-.0328,.069,.0861,-.025,-.0184,-.1008,.1457,.039,.042,.1742,.4369,.0239,-.0726,.1347,-.0643,-.098,.1047,.1717,.0025,.175,.054,-.0718,-.0402,.0507,.0918,.0096,.0567,.122,.1649,.0895,-.0561,-.0577,.1303,.233,.1624,.1284,.161,-.1508,-.1224,.3872,-.0602,-.0614,-.0155,.3192,-.0509,.0156,.1044,.0799,.1338,-.0249,.1128,-.1477,-.0082,.0047,-.0273,.0281,.0702]},{r:23,c:96,w:{s:.004601604305207729,d:`Dh789CjzN90NDDYXBx7N1gnw7PHAw/8GGgLnJtwF/94T3f8NFhAh7dMm9w4KGPEIMBLpFevf6PwJ9xT+AfYCz67M/BP+7/EMBCvnxwbZ3/f4GCYC+9/W+/kj/wgW5hMnFuKjbRwi/QPoyfsK++bG7AnM0h0r1x8a7S/A3QsoHi0tD8Pw1xIILeb3ChnvBf73DOwM3Rv+1vv39b//+bPj8CQREvDrIAcO+e4pGey6E1TuxCDt8e366NseE+ngBw8i6/vsFAUpfyEiwCHrCc7/Fum84Q3/7gPo9MXOvw098+u94fzi9Rsb/94Z7CgbGhPUCe/X2kP8Be0cB+nBurYL+hYTBRYxPgIz7+PN/vcXKyT7yucN5wQJQOr/Q/LnEhsQB9sILM01qf4X7vU39uTo5ScCHgMH/hMfMAQN7xIe4xYH3PvxBBEwBeg79NLaKBL83zrYMfj5HAvuAAodou8KPQs6AxoI9tLa/fUMyc8i6SXn6gnKxcEp2P/p7g/TBv7SMMvuSQwJFQo25foP9dj6OyAQH/Pj/DcVG/cOB/0d++rq8PAnFPccC+0MMK0ILWHT92D2Pe7OFBziAQ4b5+IC7OEbAB0E0eTvLP8cvdLmGBPV+v372OgL3Pzj6iIJB///5wYdJwsM9hfs2RIzJwUm7/bwFgAe9BXb3M0GzeLy9Ou+Dj7GXd74OSX+0SL4QRv78S/+0/ryDfARCvvcBSEitNb82xTeF9BC3uox+eVcCUT55e0bN1YTDg/lFOcC9tfxIvPnBw4HEurcHeMNEjzwIM0cGgMOF9nw+Q8C9ujR8c4QJfP/KO4k7A4H+SHjC/c0G7c2y+De6wUluAkFqQgvrgrp+e0eBe49whzyEgYzLz3Y3wsdVAYuzf9N8BH0+BjcHeD0HPkEziUIHwDU6gQMMxX78ydoIQfzEunu7R/rNAfu8yJD/Pj16/E4xO0mFvTyLMHg9OsTJewQ4QEH0crm4evrDa4vqOsH+fEj/yr9Li7w1vr0POTsDr/06QPw0gXc6Ark7xcw78Ue5/bXD/cKIOIR3wLQS/5bLPczfv/h5QEOFtMxEBT/9kABAt4OH+fk0QTp3gzeFujqwRniyCDxA+Lw9ygiD/IWDQEm0Rn6DffRHf3CDPUJ6P4UBhkYxgsgFwfv6unBDCHk+wkd9Nb0M/Hp6Sb3C/kVKBkBI/3q6/jK+BAZCxwAK/nTBCESASXp8/ga3ATvJvMW4fAO8fgJ7PAI0c31OOHk/wf+FPj4+RMv4PGtE1Xx7PEDLR3O7hQG9/nbKgv8qQL09gX2/AYY+N/++t72AvntCQ4Y/xsI6OUf/QAU8A7bCPDT/hrKERcTD900DPDuDvDtuv3f2AgxCSvR/+Qkvvr+GBf/CiDw6iMiAf29KAUS2OwX+iztGu/qCQD0ER376+oAAAEA8RAAA/cCAf3q/g76AxAD+PQC/vkd9QQOCwIE+Pv2+Qz8FwEJCfIfEQ7+BPgGAwn07+z5AP0ICAD99QEKAwYI5Ar5/CIH/QT5ExH48/oB+wr77QgGEwLzERUA4+D+/gME9Aj39vsMBvjnAgrrAw/97AUA+fYd8vsSCQYC7vUCABQjGPwGBvYXFQr9BPoF9wYH3u30/gMNEB8BCAEBCgYh3AzoByMC/QreDxT69e4B9RAE2gUCwRQfMAwA5dJP+dfzMSo4/bf2COgG9xjwCBUB5OfTJAf9GgPf7yUYyar08w8a//4UGtoTBe4rAzDTetD3AuHeF9bBFdck6uji9AEBFAzn4OobEeMB+tgcJd8C5+1FNi8S5A0ZCAQp0PHHB/vt0x4FCwLSGgv9+fPh7AAN0RXcL/7t/sfJAc0GucAV9ebvDC38L+X85zUqAxH587o+PqTWBSHAHjg/2QId2e3uFSip5PNIFdQP79D9+s7lF9kgyUQJuOT59B342AGpDwIqHzEE8RUBB+3v69WsA+MO7frr/g32vcgx4u4u/d7/ufMkIQ0P+eYM4k0dDgXeAf8fIS4SFzXk5dsfFfHpKQAfMunv5frwRwcFK+H46OYEFSTfCB/6QB/i9u0e3rDoFwYH/gMbuRUBzyvjLgkF5OoM+xHaGQcpFev3+NYtK7sXCRclHTgMzsltGdUKvPfYsv3CN+n79bqq88i731TeERrT8UoJwe8h4AnwF/r00lfPyNfC2vUAAwQo0OcZAgIqHxj2M9MCCADlNt/YQzEDIgzW9QsD9rkaIdsHLR0nB+QavyG/CuQFDPMWLM4LCcEOxiqr5PgOPatHL/j69gH9I7zlAOT46tI2DurdNeQMwdn4rPPl3eccCCbN1iZDygXi7wHq6OHe+STO3iOp9b8JEFYt4tMZzt0n5AMcGwY01/MSP/Xt+OSuF/ZV5AEWDNoz9QLZDS7C9dw7P/kIwAvu7Q7mCArYDzcoHtsY5krK5Pn74vvazwbx8gz39P0YGdjH4d5ZGBkS/y2Nzr/u7Bz8QBUn6ccZ//UX3BnxJMsKOtzPyyMNxObo9Q4kDfIQ+bRH+UwBybtCB7DgROMZ9hjlNenmJw3h2OQG2jn5Mt7L3wUB0LcKvPUkzi/k8DQT0LgMIjY0zQotGeEGKf/byqrdEv3+yBX22TAS2BI59eMT/CDmAOXpz9wR6yXmLwr63MfQJrre5treDPgh/BXW8B4ZNSXbJPn7M+fsD94i6OD+5eHw/Pr+48kdFPf9NVADy/AD5xYmxCC/9Nw8/AQlpt7Q+wjXzvIdxwEcNAUPSC0DA9sMmNkTDdz7z/sOHfLpAugJxechuEkqBuwKRBBMDt3UDzfiDiTSFUEVBhzi7z0dwjnwJi4L+PgMKBTe5A0C1uJJ2frl9v8VBfrcJCrWwOsJGP4dASgLTf/rBRoFAQUJ+knPoef+6cLq2QDk7vLNJc/jFmwn1hzv9NEA3iH3NAn4DAIC9c3f8v7tKCbfLgMEEwQNEwmxJfT+`},b:[.4301,.0598,-.0421,-.0144,.1628,-.032,.0443,-.1738,.0163,-.1929,-.3287,-.7468,-1.0372,-.2038,.044,-.0939,-.2008,-.0473,.059,.118,.3211,.0748,.0189]}]},mx=Array.from({length:10},(e,t)=>[String(t),`자연 목소리 ${t+1}`]),hx={jaw:0,round:0,wide:0,close:0,funnel:0,press:0},gx=[/online.*natural|natural.*online|자연/i,/google\s*한국의/i,/google\s*korean/i,/sunhi/i,/heami/i,/injoon/i,/yuna/i,/microsoft.*(korean|ko-?kr)/i,/samantha/i,/korean|한국/i];function _x(e){let t=(e.lang||``).toLowerCase().replace(`_`,`-`),n=0;if(t.startsWith(`ko`))n+=1e3;else if(t===``)n+=0;else return-1;let r=e.name||``,i=gx.findIndex(e=>e.test(r));return i>=0&&(n+=100-i*5),/^(ko-kr|ko)$/i.test(t)&&(n+=20),/natural|online|neural/i.test(r)&&(n+=12),e.localService&&(n+=2),e.default&&(n+=1),n}function vx(e,t){let n=[],r=e.trim();for(;r.length>t;){let e=r.lastIndexOf(` `,t);if(e<Math.min(8,t-2)){let n=r.indexOf(` `);e=n>0?n:Math.min(t,r.length)}n.push(r.slice(0,e).trim()),r=r.slice(e).trim()}return r&&n.push(r),n}var yx=class{ev;voices=[];chosen=null;voiceURI=``;_speaking=!1;token=0;synth;neural;tl=null;br=null;ctx=null;master=null;alignNet=null;alignFailed=!1;rate=1;pitch=1;lipOffsetMs=0;voiceOn=!0;engine=`auto`;neuralVoice=0;openaiVoice=`coral`;openaiModel=`gpt-4o-mini-tts`;openaiKey=``;noticeOpenai=!1;noticeNeural=!1;lastKind=``;lastFirstSoundMs=null;lastDisplay=``;constructor(e={}){if(this.ev=e,this.synth=typeof window<`u`&&`speechSynthesis`in window?window.speechSynthesis:null,this.synth){this.refreshVoices();try{this.synth.addEventListener(`voiceschanged`,()=>this.refreshVoices())}catch{}}this.neural=new gb,this.neural.onChange(e=>this.ev.onEngineStatus?.(e))}get speaking(){return this._speaking}get simulated(){return this.tl?.kind===`sim`||!!this.br?.simulated}get started(){return!!this.tl?.started||!!this.br?.started}get currentDisplay(){return this.lastDisplay}get supported(){return!!this.synth}get usingEngine(){return this.lastKind}refreshVoices(){try{this.voices=this.synth?.getVoices()??[]}catch{this.voices=[]}let e=this.voices.filter(e=>_x(e)>=0).sort((e,t)=>_x(t)-_x(e));return this.chosen=e.find(e=>e.voiceURI===this.voiceURI)??e[0]??null,this.list()}list(){return this.voices.filter(e=>_x(e)>=0).sort((e,t)=>_x(t)-_x(e)).map(e=>({uri:e.voiceURI,name:e.name,lang:e.lang,local:e.localService,def:e.voiceURI===(this.chosen?.voiceURI??``)}))}setVoice(e){this.voiceURI=e;let t=this.voices.filter(e=>_x(e)>=0);this.chosen=t.find(t=>t.voiceURI===e)??t[0]??null}get chosenName(){return this.chosen?.name??``}prime(){(this.engine===`auto`||this.engine===`neural`)&&this.neural.load()}ensureAudio(){if(!this.ctx)try{let e=window.AudioContext||window.webkitAudioContext;if(!e)return null;this.ctx=new e({latencyHint:`interactive`}),this.master=this.ctx.createGain(),this.master.gain.value=1,this.master.connect(this.ctx.destination)}catch{this.ctx=null,this.master=null}return this.ctx&&this.ctx.state===`suspended`&&this.ctx.resume().catch(()=>void 0),this.ctx}heard(){let e=this.ctx;return e?e.currentTime-((e.outputLatency||0)+(e.baseLatency||0)):0}get audioLatencyMs(){let e=this.ctx;return e?Math.round(((e.outputLatency||0)+(e.baseLatency||0))*1e3):0}get audioClockSec(){return this.ctx?this.heard():null}pick(){let e=this.neural.status.state;return this.engine===`browser`?`browser`:this.engine===`openai`?this.openaiKey?`openai`:(this.noticeOpenai||(this.noticeOpenai=!0,this.ev.onNotice?.(`OpenAI API 키가 없어요. 설정에서 키를 넣거나 아래 "OpenAI 대화형 모드"에 키를 저장하면 OpenAI HD 목소리로 읽어요. 지금은 준비된 목소리로 답해요.`)),e===`ready`?`neural`:`browser`):this.engine===`neural`?e===`ready`?`neural`:(this.noticeNeural||(this.noticeNeural=!0,e===`error`?this.ev.onNotice?.(`자연 목소리 모델을 이 브라우저에서 켜지 못해 브라우저 기본 음성으로 읽어요. 설정에서 다시 시도할 수 있어요.`):(this.neural.load(),this.ev.onNotice?.(`자연 목소리 모델을 준비하고 있어요. 준비되는 동안 브라우저 기본 음성으로 먼저 읽어요.`))),`browser`):e===`ready`?`neural`:`browser`}canBrowserSpeak(){return!!this.synth&&this.voiceOn&&(!!this.chosen||this.voices.some(e=>(e.lang||``).toLowerCase().startsWith(`ko`)))}speak(e){this.stop();let t=this.token,n=String(e||``).replace(/\s+/g,` `).trim();if(!n)return;this.lastDisplay=n,this.lastFirstSoundMs=null;let r=function(e){let t=String(e||``).replace(/\s+/g,` `).trim();if(!t)return[];let n=[],r=e=>{let t=e.trim();t&&/[가-힣A-Za-z0-9]/.test(t)&&n.push(t)},i=e=>{let t=e.trim();if(t){if(n.length)for(let e of vx(t,36))r(e);else for(let e of vx(t,18))r(e)}};for(let e of e6(t)){let t=e.split(/(?<=[,、;])(?!\d)\s*|(?<=면서|는데|지만|니까|아서|어서|해서|때문에|라면|다면|으면|하면|도록|려면|거나|하고|이고|되고|있고|므로)\s+/).filter(Boolean),n=``;for(let e of t)n&&n.length+1+e.length>32?(i(n),n=e):n=n?`${n} ${e}`:e;n.trim()&&i(n)}let a=[];for(let e of n){let t=a[a.length-1];t&&(e.length<=5||t.length<=5)&&t.length+e.length<=42?a[a.length-1]=`${t} ${e}`:a.push(e)}return a}(n);if(!r.length)return;if(!this.voiceOn){this.lastKind=`sim`,this.playSim(t,n);return}let i=this.pick();this.lastKind=i,i===`neural`?this.playNeural(t,r):i===`openai`?this.playOpenAI(t,r):this.canBrowserSpeak()?this.playBrowser(t,n):(this.lastKind=`sim`,this.playSim(t,n))}openTimeline(e,t,n,r=null){let i={kind:e,clock:n,gain:null,nodes:[],segs:[],scheduledEnd:0,prevMore:!1,total:t,shown:0,started:!1,done:!1,stopped:!1,reqAt:performance.now(),firstSoundMs:null,abort:r};return this.tl=i,i}async playNeural(e,t){let n=this.ensureAudio(),r=performance.now(),i=this.openTimeline(`neural`,t.length,n?()=>this.heard():()=>(performance.now()-r)/1e3),a=t.map((e,n)=>this.neural.speak(e,{voice:this.neuralVoice,rate:this.rate,more:n<t.length-1}).catch(()=>null));for(let n=0;n<t.length;n++){let r=t[n],o=await a[n];if(e!==this.token||i!==this.tl)return;if(o)this.schedulePcm(i,o.pcm,o.rate,r,n,o.cues,o.loud,n<t.length-1,o.synthMs,o.rms);else if(n===0){if(i.stopped)return;this.killTimeline(i),this.tl=null;let n=t.slice(0).join(` `);this.canBrowserSpeak()?(this.lastKind=`browser`,this.playBrowser(e,n)):(this.lastKind=`sim`,this.playSim(e,n));return}}e===this.token&&i===this.tl&&(i.done=!0,i.segs.length||this.finishAll(i))}async playOpenAI(e,t){let n=this.ensureAudio(),r=performance.now(),i=this.openTimeline(`openai`,t.length,n?()=>this.heard():()=>(performance.now()-r)/1e3,new AbortController);for(let n=0;n<t.length;n++){if(e!==this.token||i!==this.tl||!i.abort)return;let r=t[n],a=null;try{a=await Sb(r,{key:this.openaiKey,model:this.openaiModel,voice:this.openaiVoice,speed:this.rate,signal:i.abort.signal})}catch(r){if(e!==this.token||i!==this.tl)return;if(n===0){let n=r instanceof _b?r.code:`unknown`;this.ev.onNotice?.(n===`auth`?`OpenAI API 키가 올바르지 않아요. 설정에서 키를 확인하거나 다른 목소리 엔진을 골라 주세요.`:n===`quota`?`OpenAI 사용 한도나 잔액이 부족해 다른 목소리로 답할게요.`:n===`rate`?`OpenAI 요청이 잠시 몰려 다른 목소리로 답할게요.`:`OpenAI 목소리를 받지 못해 다른 목소리로 답할게요.`),this.killTimeline(i),this.tl=null,this.neural.status.state===`ready`?(this.lastKind=`neural`,this.playNeural(e,t)):this.canBrowserSpeak()?(this.lastKind=`browser`,this.playBrowser(e,t.join(` `))):(this.lastKind=`sim`,this.playSim(e,t.join(` `)));return}continue}if(e!==this.token||i!==this.tl)return;let o=m8(r).spoken,s=this.alignPcm(a.pcm,a.rate,o),c=mb(a.pcm,a.rate),l=0;for(let e=0;e<a.pcm.length;e++)l+=a.pcm[e]*a.pcm[e];this.schedulePcm(i,a.pcm,a.rate,r,n,s,c,n<t.length-1,a.ms,Math.sqrt(l/Math.max(1,a.pcm.length)))}e===this.token&&i===this.tl&&(i.done=!0,i.segs.length||this.finishAll(i))}alignPcm(e,t,n){try{if(this.alignFailed||!/[가-힣]/.test(n)||/[^가-힣\s.,!?-]/.test(n))return null;this.alignNet||=fx(px);let r=e;if(t!==44100){let n=Math.round(e.length*44100/t),i=new Float32Array(n),a=t/44100;for(let t=0;t<n;t++){let n=t*a,r=Math.floor(n),o=n-r;i[t]=(e[r]??0)*(1-o)+(e[Math.min(e.length-1,r+1)]??0)*o}r=i}let i=dx(this.alignNet,r,x8(n));return i?i.map(e=>[e[0],e[1],e[2]]):null}catch{return this.alignFailed=!0,null}}schedulePcm(e,t,n,r,i,a,o,s,c,l){if(e.stopped||e!==this.tl||!t.length)return;let u=this.ensureAudio(),d=t.length/n,f=e.segs.length?e.prevMore?.025:.12:0,p;if(u&&this.master){e.gain||(e.gain=u.createGain(),e.gain.gain.value=1,e.gain.connect(this.master));let r=u.createBuffer(1,t.length,n);r.copyToChannel(t,0);let i=u.createBufferSource();i.buffer=r,i.connect(e.gain),p=Math.max(u.currentTime+.06,e.scheduledEnd+f),i.start(p),e.nodes.push(i)}else p=e.scheduledEnd+(e.segs.length?f:.04);let m=p+d;e.scheduledEnd=m,e.prevMore=s;let h=a&&a.length?new pb(a,o):function(e,t){let n=e.duration>0?t/e.duration:1;return{end:t,at:t=>ib(e,t/n)}}(nb(r,1),d);e.segs.push({start:p,end:m,track:h,display:r,spoken:r,index:i,synthMs:c,rms:l})}playSim(e,t){let n=C3(t),r=e6(n);if(!n.trim()||e!==this.token)return;let i=r.length?r:[n],a=performance.now(),o=this.openTimeline(`sim`,i.length,()=>(performance.now()-a)/1e3),s=.02;i.forEach((e,t)=>{let n=nb(e,this.rate),r=Math.max(.25,n.duration);o.segs.push({start:s,end:s+r,track:{end:r,at:e=>ib(n,e)},display:e,spoken:e,index:t,synthMs:0,rms:0}),s+=r+.1}),o.scheduledEnd=s,o.done=!0,this.ev.onSimulated?.()}playBrowser(e,t){let n=e6(C3(t));if(!n.length||e!==this.token)return;let r=n.map(e=>({display:e,spoken:e,track:nb(e,this.rate)}));this.br={jobs:r,idx:0,startedAt:0,anchorAudio:0,anchorCue:0,utterance:null,safetyTimer:0,endTimer:0,nextTimer:0,started:!1,simulated:!1,ended:!1},this.speakJob(e)}speakJob(e){let t=this.br;if(!t||e!==this.token||t.ended)return;let n=t.jobs[t.idx];if(!n)this.finishBrowser(t);else if(t.startedAt=performance.now(),t.anchorAudio=0,t.anchorCue=0,t.started=!1,t.simulated=!1,this.ev.onSentence?.(n.display,n.spoken,t.idx,t.jobs.length),this.canBrowserSpeak()&&this.synth){let e=!1,r=()=>{t!==this.br||t.ended||t.simulated||(e=!0,t.started=!0,t.startedAt=performance.now(),t.anchorAudio=0,t.anchorCue=0,clearTimeout(t.safetyTimer),this.setSpeaking(!0),this.ev.onFirstStart?.())};try{let e=new SpeechSynthesisUtterance(n.spoken);e.lang=`ko-KR`,e.rate=this.rate,e.pitch=this.pitch,e.volume=1,this.chosen&&(e.voice=this.chosen),e.onstart=()=>r(),e.onboundary=e=>{t===this.br&&!t.ended&&t.started&&typeof e.charIndex==`number`&&e.charIndex>=0&&(t.anchorAudio=performance.now()-t.startedAt,t.anchorCue=ab(n.track,e.charIndex))},e.onend=()=>this.endBrowserJob(t),e.onerror=()=>{t!==this.br||t.ended||(t.started?this.endBrowserJob(t):this.beginBrowserSim(t))},t.utterance=e,this.synth.cancel(),this.synth.speak(e)}catch{}t.safetyTimer=window.setTimeout(()=>{t===this.br&&!t.ended&&!e&&this.beginBrowserSim(t)},420)}else this.beginBrowserSim(t)}beginBrowserSim(e){if(e!==this.br||e.ended||e.simulated)return;e.simulated=!0,e.started=!0,e.startedAt=performance.now(),clearTimeout(e.safetyTimer),this.setSpeaking(!0),this.ev.onFirstStart?.(),this.ev.onSimulated?.();let t=e.jobs[e.idx],n=Math.max(220,Math.round((t?.track.duration??1)*1e3));e.endTimer=window.setTimeout(()=>this.endBrowserJob(e),n)}endBrowserJob(e){if(e.ended||e!==this.br)return;let t=this.token;clearTimeout(e.safetyTimer),clearTimeout(e.endTimer);try{e.utterance&&this.synth?.cancel()}catch{}e.utterance=null,e.idx++,e.idx<e.jobs.length?e.nextTimer=window.setTimeout(()=>{e===this.br&&t===this.token&&this.speakJob(t)},70):this.finishBrowser(e)}finishBrowser(e){e===this.br&&(e.ended=!0,clearTimeout(e.nextTimer),this.br=null,this.setSpeaking(!1))}tick(){let e=this.tl;if(!e||e.stopped)return;let t=e.clock();for(;e.shown<e.segs.length&&t>=e.segs[e.shown].start-.02;){let t=e.segs[e.shown];e.shown++,this.lastDisplay=t.display,this.ev.onSentence?.(t.display,t.spoken,t.index,e.total),e.started||(e.started=!0,e.firstSoundMs=performance.now()-e.reqAt,this.lastFirstSoundMs=e.firstSoundMs,this.setSpeaking(!0),this.ev.onFirstStart?.())}if(e.done){let n=e.segs[e.segs.length-1];(!n||t>=n.end+.03)&&this.finishAll(e)}}finishAll(e){if(this.tl===e){if(this.tl=null,e.gain){let t=e.gain;setTimeout(()=>{try{t.disconnect()}catch{}},120)}e.nodes.length=0,this.setSpeaking(!1)}}killTimeline(e){e.stopped=!0;try{e.abort?.abort()}catch{}let t=this.ctx;if(e.gain&&t){let n=e.gain,r=t.currentTime;try{n.gain.cancelScheduledValues(r),n.gain.setValueAtTime(n.gain.value,r),n.gain.linearRampToValueAtTime(0,r+.025)}catch{}for(let t of e.nodes)try{t.stop(r+.03)}catch{}setTimeout(()=>{try{n.disconnect()}catch{}},110)}e.nodes.length=0}setSpeaking(e){this._speaking!==e&&(this._speaking=e,this.ev.onSpeaking?.(e))}stop(){this.token++;let e=this.tl;this.tl=null,e&&this.killTimeline(e);let t=this.br;if(this.br=null,t){t.ended=!0,clearTimeout(t.safetyTimer),clearTimeout(t.endTimer),clearTimeout(t.nextTimer);try{this.synth?.cancel()}catch{}}this.neural.cancel(),this.setSpeaking(!1)}mouth(e=performance.now()){if(this.tl){this.tick();let e=this.tl;if(!e||e.stopped)return{...hx};let t=e.clock()-this.lipOffsetMs/1e3,n=e.segs;for(let r=Math.max(0,e.shown-2);r<n.length;r++){let e=n[r];if(e.start-.07>t)break;if(t>=e.start-.07&&t<=e.end+.07){let n=e.track.at(t-e.start);return{jaw:n.jaw,round:n.round,wide:n.wide,close:n.close,funnel:n.funnel,press:n.press}}}return{...hx}}let t=this.br;if(!t||!t.started||t.ended)return{...hx};let n=t.jobs[t.idx];if(!n)return{...hx};let r=e-t.startedAt,i=t.anchorCue+(r-t.anchorAudio)/1e3-this.lipOffsetMs/1e3;return i<0&&(i=0),i>n.track.duration&&(i=n.track.duration),ib(n.track,i)}level(e=performance.now()){let t=this.mouth(e);return Math.min(1,Math.max(0,t.jaw*1.6+t.close*.5))}debugInfo(){let e=this.tl,t=e&&e.shown>0?e.segs[Math.min(e.shown-1,e.segs.length-1)]:null;return{configured:this.engine,actual:this.lastKind,speaking:this._speaking,started:this.started,simulated:this.simulated,firstSoundMs:this.lastFirstSoundMs,audioLatencyMs:this.audioLatencyMs,audioClock:this.audioClockSec,neural:this.neural.status,readyMs:this.neural.readyMs,segments:e?.segs.length??0,shown:e?.shown??0,chunkDisplay:t?.display??``,chunkStart:t?.start??null,chunkEnd:t?.end??null,segmentsInfo:e?.segs.map(e=>({display:e.display,start:+e.start.toFixed(3),end:+e.end.toFixed(3),synthMs:Math.round(e.synthMs),rms:+e.rms.toFixed(3)}))??[],synthMs:t?.synthMs??null,lipOffsetMs:this.lipOffsetMs,rate:this.rate,neuralVoice:this.neuralVoice,openaiVoice:this.openaiVoice,rate_:this.synth?.speaking??!1,browserVoice:this.chosenName}}describe(){let e=this.neural.status,t=this._speaking||this.tl||this.br?this.simulated?`자막 타이머`:this.lastKind===`neural`?`Supertonic 3 신경망`:this.lastKind===`openai`?`OpenAI HD`:`브라우저 음성`:`쉼`,n=e.state===`ready`?`자연 모델 준비됨(${e.steps}단계, ${e.ratio.toFixed(2)}×)`:e.state===`download`||e.state===`loading`||e.state===`probing`?`자연 모델 준비 중`:e.state===`error`?`자연 모델 실패`:`자연 모델 대기`;return`${t}${this.lastFirstSoundMs==null?``:` · 첫소리 ${Math.round(this.lastFirstSoundMs)}ms`} · ${n}`}dispose(){this.stop(),this.neural.dispose();try{this.ctx?.close()}catch{}this.ctx=null,this.master=null}},bx=class{onFinal;onInterim;onEnd;rec=null;active=!1;constructor(e,t,n){this.onFinal=e,this.onInterim=t,this.onEnd=n}start(){if(this.active)return!0;let e=window,t=e.SpeechRecognition||e.webkitSpeechRecognition,n;if(!t)return!1;try{n=new t}catch{return!1}this.rec=n,this.active=!0,n.lang=`ko-KR`,n.continuous=!1,n.interimResults=!0,n.maxAlternatives=1;let r=``;n.onresult=e=>{let t=``;for(let n=e.resultIndex;n<e.results.length;n++){let i=e.results[n],a=i[0]?.transcript??``;i.isFinal?r+=a:t+=a}t&&this.onInterim(t)},n.onerror=e=>{this.active=!1,this.rec=null,this.onEnd(e.error||`error`)},n.onend=()=>{let e=this.active;this.active=!1,this.rec=null,r.trim()&&this.onFinal(r.trim()),this.onEnd(e?void 0:`error`)};try{return n.start(),!0}catch{return this.active=!1,this.rec=null,!1}}stop(){try{this.rec?.stop()}catch{}}get listening(){return this.active}},xx=new URL(`./models/lumi.glb`,location.href).href,Sx=`lumi.equity.prefs.v1`,Cx=`lumi.equity.openaiKey.v1`,wx={ice:`청백`,blue:`파랑`,violet:`보라`,gold:`금빛`},Tx={style:`data`,quality:`auto`,captions:!0,captionSize:1,motion:`system`,voiceOn:!0,rate:1,voiceURI:``,lipOffsetMs:0,openaiOn:!1,openaiModel:`gpt-4o-mini`,voiceEngine:`auto`,neuralVoice:0,openaiVoice:`coral`,openaiTtsModel:`gpt-4o-mini-tts`},Ex=new class{root;store=new C4;behavior=new c;data=new l3;engine=new d6(this.data);speech;mic;prefs=function(){let e={...Tx};try{let t=JSON.parse(localStorage.getItem(Sx)||`{}`);for(let n of Object.keys(Tx))typeof t[n]==typeof Tx[n]&&(e[n]=t[n]);[`data`,`portrait`].includes(e.style)||(e.style=`data`),[`auto`,`high`,`balanced`,`low`].includes(e.quality)||(e.quality=`auto`),[`system`,`reduce`,`full`].includes(e.motion)||(e.motion=`system`),[`auto`,`neural`,`openai`,`browser`].includes(e.voiceEngine)||(e.voiceEngine=`auto`),(!Number.isInteger(e.neuralVoice)||e.neuralVoice<0||e.neuralVoice>9)&&(e.neuralVoice=0),vb.some(([t])=>t===e.openaiVoice)||(e.openaiVoice=`coral`),yb.some(([t])=>t===e.openaiTtsModel)||(e.openaiTtsModel=`gpt-4o-mini-tts`),e.captionSize=Math.min(1.8,Math.max(.8,e.captionSize)),e.rate=Math.min(1.3,Math.max(.8,e.rate)),e.lipOffsetMs=Math.min(300,Math.max(-150,e.lipOffsetMs))}catch{}return e}();stage=null;turn=`idle`;running=null;userText=``;sayText=``;interim=``;answer=null;metric=null;metricsLog=[];frame=0;last=0;disposed=!1;gaze=null;gazeAt=0;smooth={...o};safeTo=0;safeNow=-1;undo=[];sync=[];answerToken=0;canvas=Q(`canvas`,{tabindex:`0`,role:`img`,"aria-label":`홀로그램 AI 루미의 얼굴. 기업분석 질문에 답합니다.`});view=Q(`div`,{class:`view`},this.canvas);statusText=Q(`span`,{role:`status`,"aria-live":`polite`},`대기 중`);badge=Q(`div`,{class:`badge`,"data-state":`idle`},Q(`i`,{"aria-hidden":`true`}),this.statusText);you=Q(`p`,{class:`you`});say=Q(`p`,{class:`say`});captionBox=Q(`div`,{class:`eq-caption`,"aria-live":`off`},this.you,this.say);note=Q(`div`,{class:`eq-note`,role:`alert`,hidden:!0});answerCard=Q(`section`,{class:`answer`,"aria-label":`답변`,hidden:!0});chipsRow=Q(`div`,{class:`eq-chips`,"aria-label":`예시 질문`});input=Q(`input`,{type:`text`,maxlength:`300`,placeholder:`기업명·티커로 물어보세요 (예: 삼성전자 3분기 실적은?)`,"aria-label":`질문 입력`,autocomplete:`off`,enterkeyhint:`send`});micBtn=w4(`🎤 말로 질문`,()=>this.toggleMic());form=Q(`form`,{class:`eq-ask`,submit:e=>{e.preventDefault(),this.ask(this.input.value)}},this.input,this.micBtn,Q(`button`,{type:`submit`,class:`send`},`보내기`));stopBtn=w4(`말 멈춤`,()=>this.stopAll());capBtn=w4(`자막`,()=>{this.prefs.captions=!this.prefs.captions,this.save(),this.paintCaption()});setBtn=w4(`설정`,()=>this.togglePanel());fullBtn=w4(`전체 화면`,()=>void this.fullscreen());controls=Q(`div`,{class:`eq-controls`},this.stopBtn,this.capBtn,this.setBtn,this.fullBtn);dock=Q(`footer`,{class:`eq-dock`},this.note,this.answerCard,this.captionBox,this.chipsRow,this.form,this.controls);panel=Q(`aside`,{class:`panel`,hidden:!0,"aria-label":`설정`});dead=Q(`div`,{class:`dead`,hidden:!0,role:`alert`});diag=Q(`pre`,{class:`diag`,hidden:!0,"aria-label":`개발자 진단`});modelLine=Q(`p`,{class:`hint`},`3D 모델을 불러오는 중이에요.`);dataLine=Q(`p`,{class:`hint`},`데이터 인덱스를 준비하는 중이에요.`);voiceChip=Q(`span`,{class:`eq-voice`,hidden:!0,"aria-live":`polite`});introBtn=Q(`button`,{type:`button`,class:`intro-btn`,"aria-label":`빛 빗줄기 등장 다시 보기`,click:()=>this.replayIntro()},`✦`,Q(`span`,{class:`long`},` 등장 다시 보기`));voiceBox=Q(`div`,{class:`voice-box`});rateLabel;voiceSelect;mq=matchMedia(`(prefers-reduced-motion: reduce)`);constructor(e){this.root=e,this.speech=new yx({onSpeaking:e=>{e?this.setTurn(`speaking`):this.turn===`speaking`&&(this.sayText=this.answer?.say??this.sayText,this.setTurn(`idle`))},onSentence:e=>{this.sayText=e,this.paintCaption()},onFirstStart:()=>this.onSpeechStart(),onEngineStatus:e=>{this.updateVoiceUI(e)},onNotice:e=>this.toast(e)}),this.speech.rate=this.prefs.rate,this.speech.lipOffsetMs=this.prefs.lipOffsetMs,this.speech.voiceOn=this.prefs.voiceOn,this.speech.engine=this.prefs.voiceEngine,this.speech.neuralVoice=this.prefs.neuralVoice,this.speech.openaiVoice=this.prefs.openaiVoice,this.speech.openaiModel=this.prefs.openaiTtsModel,this.speech.openaiKey=this.openaiKey,this.prefs.voiceURI&&this.speech.setVoice(this.prefs.voiceURI),this.mic=new bx(e=>{this.interim=``,this.ask(e)},e=>{this.interim=e,this.input.value=e,this.paintCaption()},e=>{this.micBtn.setAttribute(`aria-pressed`,`false`),this.turn===`listening`&&this.setTurn(`idle`),this.interim=``,this.paintCaption(),e&&![`aborted`,`no-speech`].includes(e)&&this.toast(e===`not-allowed`||e===`service-not-allowed`?`마이크 권한이 막혀 있어요. 아래 입력칸에 글로 물어봐 주세요.`:`말을 알아듣지 못했어요. 다시 눌러 말하거나 글로 물어봐 주세요.`)}),e.append(this.view,Q(`header`,{class:`eq-header`},Q(`a`,{class:`back`,href:`../`,"aria-label":`기업분석 리포트로 돌아가기`},`← 기업분석 리포트`),Q(`b`,{class:`brand`},`LUMI`,Q(`small`,{},`기업분석 Q&A`)),Q(`div`,{class:`eq-hright`},this.voiceChip,this.introBtn,this.badge)),this.dock,this.panel,this.diag,this.dead),function(){let e=window;return!!(e.SpeechRecognition||e.webkitSpeechRecognition)}()||(this.micBtn.disabled=!0,this.micBtn.title=`이 브라우저는 음성 인식을 지원하지 않아요`);for(let e of f6)this.chipsRow.append(w4(e,()=>void this.ask(e)));this.buildPanel(),this.bind(),this.root.dataset.model=`none`,this.store.subscribe((e,t)=>{this.stage?.look.setColor(e.color),this.stage?.setBrightness(e.brightness),t.gesture&&this.behavior.gesture(t.gesture),this.sync.forEach(e=>e())}),this.bootStage(),this.applyPrefs(),this.engine.preload().then(()=>{this.dataLine.textContent=`전 종목 색인 준비 완료 · 국내 ${this.data.index?.meta.counts?.kr??`—`} · 해외/ADR ${this.data.index?.meta.counts?.us??`—`} · 기준 ${this.data.index?.meta.asOf??`—`}`}).catch(()=>{this.dataLine.textContent=`데이터 인덱스를 불러오지 못했어요. 새로 고쳐 주세요.`}),this.last=performance.now(),this.loop(this.last),window.lumi=this,this.updateVoiceUI(),navigator.connection?.saveData||setTimeout(()=>{this.disposed||this.speech.prime()},900)}replayIntro(){this.stage?.replayIntro()}debugPause(e){e?(cancelAnimationFrame(this.frame),this.frame=0):!this.frame&&!this.disposed&&(this.last=performance.now(),this.loop(this.last))}updateVoiceUI(e){let t=e??this.speech.neural.status,n=e=>(e/1048576).toFixed(+(e<0xa00000)),r=t.total>0?Math.min(100,Math.round(t.got/t.total*100)):0,i=this.voiceBox;i.replaceChildren();let a=t.state===`idle`?`아직 준비하지 않았어요. 질문하면 백그라운드에서 자동으로 받아요.`:t.state===`probing`?`준비 상태를 확인하고 있어요…`:t.state===`download`?`자연 목소리 모델을 내려받는 중 ${r}% (${n(t.got)} / ${n(t.total)}MB)`:t.state===`loading`?`모델을 켜고 목소리를 맞추는 중이에요…`:t.state===`ready`?`준비 완료 · 목소리 ${t.voices||10}가지 · 1초 소리에 ${t.ratio.toFixed(2)}초 · 합성 품질 ${t.steps}단계${this.speech.neural.readyMs==null?``:` · 준비 ${(this.speech.neural.readyMs/1e3).toFixed(1)}초`}`:`이 브라우저에서 켜지 못했어요 (${t.error===`network`?`다운로드 실패 · 인터넷 연결 확인`:`실행 오류`}). 브라우저 기본 음성으로 답해요.`;i.append(Q(`p`,{class:`hint`},a)),(t.state===`download`||t.state===`loading`||t.state===`probing`)&&i.append(Q(`progress`,{max:`100`,value:t.state===`download`?String(r):`100`,class:`vbar`})),(t.state===`idle`||t.state===`error`)&&i.append(Q(`div`,{class:`btns`},w4(t.state===`error`?`자연 목소리 다시 시도`:`지금 자연 목소리 받기 (약 139MB)`,()=>this.speech.neural.load())));let o=this.voiceChip;t.state===`download`||t.state===`probing`||t.state===`loading`?(o.hidden=!1,o.textContent=t.state===`download`?`🎙 자연 목소리 ${r}%`:`🎙 자연 목소리 준비 중…`,o.title=a):t.state===`error`?(o.hidden=!1,o.textContent=`🎙 기본 음성`,o.title=a):o.hidden=!0}bootStage(){try{if(this.stage=new b4(this.canvas,this.view,()=>this.showDead(`화면 그리기가 멈췄어요. 지금은 글과 음성만 쓸 수 있어요.`),()=>{this.dead.hidden=!0}),new URLSearchParams(location.search).has(`nowebgl`))throw Error(`test`);this.dead.hidden=!0,this.stage.setStyle(this.prefs.style),this.stage.setQuality(this.prefs.quality),this.motion();let e=this.store.get();this.stage.look.setColor(e.color),this.stage.setBrightness(e.brightness),this.loadModel(xx)}catch{this.stage?.dispose(),this.stage=null,this.root.dataset.model=`none`,this.showDead(`이 기기에서는 3D 화면을 그릴 수 없어요. 글과 음성만 쓸 수 있어요.`)}}showDead(e){this.dead.replaceChildren(Q(`p`,{},e),w4(`화면 다시 켜기`,()=>{this.stage?.lost?this.stage.renderer.forceContextRestore():this.bootStage()},`primary`)),this.dead.hidden=!1}async loadModel(e){let t=this.stage,n;if(!t)return;try{n=await a2(e,t.look.uniforms)}catch(e){let r=e.message;n=new g2(t.look.uniforms,r)}if(this.disposed||t!==this.stage){n.dispose();return}t.setAvatar(n);let r=n.report();this.modelLine.textContent=n.kind===`glb`?`완성 모델 사용 중: ${r.label}`:`기본 모델 사용 중 (완성 모델과 모습이 달라요).`,this.root.dataset.model=n.kind}setTurn(e){this.turn=e,this.root.dataset.turn=e;let t=e===`thinking`?`자료 찾는 중`:e===`speaking`?this.speech.simulated?`말하는 중 · 자막 모드`:this.speech.started?`말하는 중`:`목소리 준비 중`:e===`listening`?`듣는 중`:`대기 중`;this.statusText.textContent!==t&&(this.statusText.textContent=t),this.badge.dataset.state=e===`idle`?`waiting`:e,this.stopBtn.disabled=e!==`thinking`&&e!==`speaking`,this.apply()}apply(){this.capBtn.setAttribute(`aria-pressed`,String(this.prefs.captions)),this.micBtn.setAttribute(`aria-pressed`,String(this.turn===`listening`)),this.micBtn.textContent=this.turn===`listening`?`듣는 중…`:`🎤 말로 질문`,this.input.placeholder=this.turn===`listening`?`말씀해 주세요…`:`기업명·티커로 물어보세요 (예: 삼성전자 3분기 실적은?)`,this.root.style.setProperty(`--cap`,String(this.prefs.captionSize)),this.paintCaption(),this.layout()}paintCaption(){let e=this.prefs.captions;this.you.textContent=e&&this.userText?this.userText:``;let t=this.turn===`thinking`?`자료를 찾고 있어요…`:this.turn===`listening`?this.interim?`듣는 중: ${this.interim}`:`듣고 있어요…`:this.sayText;this.say.textContent=e?t:``,this.say.classList.toggle(`thinking`,this.turn===`thinking`),this.captionBox.hidden=!this.you.textContent&&!this.say.textContent}save(){try{localStorage.setItem(Sx,JSON.stringify(this.prefs))}catch{}this.speech.rate=this.prefs.rate,this.speech.lipOffsetMs=this.prefs.lipOffsetMs,this.speech.voiceOn=this.prefs.voiceOn,this.speech.engine=this.prefs.voiceEngine,this.speech.neuralVoice=this.prefs.neuralVoice,this.speech.openaiVoice=this.prefs.openaiVoice,this.speech.openaiModel=this.prefs.openaiTtsModel,this.speech.openaiKey=this.openaiKey,this.applyPrefs(),this.apply()}previewVoice(){this.prefs.voiceOn?(this.running?.abort(),this.running=null,this.mic.stop(),this.speech.stop(),this.answer=null,this.metric=null,this.userText=``,this.sayText=``,this.answerCard.hidden=!0,this.speech.openaiKey=this.openaiKey,this.speech.speak(`안녕하세요, 저는 루미예요. 지금 이 목소리가 얼마나 자연스러운지 들어 보세요.`),this.setTurn(`speaking`),this.paintCaption()):this.toast(`"목소리로 답하기"를 먼저 켜 주세요.`)}applyPrefs(){this.stage?.setStyle(this.prefs.style),this.stage?.setQuality(this.prefs.quality),this.motion(),this.sync.forEach(e=>e())}motion(){let e=this.prefs.motion===`reduce`||this.prefs.motion===`system`&&this.mq.matches;this.stage?.setReducedMotion(e)}toast(e){this.note.replaceChildren(Q(`span`,{},e),w4(`닫기`,()=>{this.note.hidden=!0},`ghost`,`알림 닫기`)),this.note.hidden=!1}async ask(e){let t=e.trim();if(!t)return;this.running?.abort();let n=new AbortController;this.running=n,this.speech.stop(),this.mic.stop(),this.note.hidden=!0,this.behavior.gesture(`nod`);let r=performance.now();this.userText=t,this.sayText=``,this.input.value=``,this.setTurn(`thinking`);let i=performance.now()-r;this.metric={t0:r,firstFeedbackMs:i,answerMs:0,newFetches:0,question:t},requestAnimationFrame(()=>{this.metric&&this.metric.t0===r&&(this.metric.paintMs=performance.now()-r)});let a=r3.length;try{let e=await this.engine.answer(t);if(n.signal.aborted||this.running!==n)return;let i=performance.now()-r;this.metric.answerMs=i,this.metric.newFetches=r3.slice(a).filter(e=>e.ok).length;let o=e.say,s=this.openaiKey;if(this.prefs.openaiOn&&s)try{let r=await h6(t,e,{key:s,model:this.prefs.openaiModel},n.signal);r&&!n.signal.aborted&&(o=r,e.blocks.unshift({type:`text`,text:`OpenAI 대화형: ${r}`}))}catch(e){n.signal.aborted||this.toast(`OpenAI 대화형 응답을 받지 못해 내장 실데이터 답변으로 답했어요. (${e.message.slice(0,50)})`)}if(n.signal.aborted||this.running!==n)return;this.answer=e,this.answerToken++,this.renderAnswer(e,this.metric),this.sayText=e.say,this.prefs.voiceOn?(this.speech.speak(o),this.setTurn(`speaking`)):(this.setTurn(`idle`),this.finishMetric()),this.paintCaption()}catch(e){if(n.signal.aborted)return;console.warn(`[LUMI] answer failed`,e),this.setTurn(`idle`),this.sayText=``,this.paintCaption(),this.toast(`답을 만들다가 문제가 생겼어요. 다시 물어봐 주세요.`)}}onSpeechStart(){this.metric&&(this.finishMetric(),this.turn===`speaking`&&this.setTurn(`speaking`))}finishMetric(){let e=this.metric;if(!e||e.done)return;e.done=!0;let t={question:e.question,firstFeedbackMs:Math.round(e.firstFeedbackMs),paintMs:e.paintMs==null?void 0:Math.round(e.paintMs),answerMs:Math.round(e.answerMs),speechStartMs:this.speech.speaking?Math.round(this.speechStartOffset()):null,simulated:this.speech.simulated,cached:e.newFetches===0,fetches:e.newFetches,datasets:this.answer?.datasets??[]};this.metricsLog.push(t),window.__lumiMetrics=this.metricsLog,console.info(`[LUMI latency]`,JSON.stringify(t));let n=this.answerCard.querySelector(`.lat`);n&&(n.textContent=`응답 ${(t.answerMs/1e3).toFixed(2)}초 · 첫 반응 ${Math.round(t.firstFeedbackMs)}ms${t.speechStartMs==null?``:` · 말하기 시작 ${(t.speechStartMs/1e3).toFixed(2)}초`}`)}speechStartOffset(){let e=this.metric;return e?performance.now()-e.t0:0}stopAll(){this.running?.abort(),this.running=null,this.speech.stop(),this.mic.stop(),(this.turn===`thinking`||this.turn===`speaking`||this.turn===`listening`)&&(this.turn===`thinking`&&(this.sayText=`질문을 멈췄어요.`,this.paintCaption()),this.setTurn(`idle`))}toggleMic(){this.turn===`listening`?this.mic.stop():(this.speech.stop(),this.mic.start()?(this.interim=``,this.userText=`말로 질문`,this.sayText=``,this.setTurn(`listening`)):this.toast(`이 브라우저는 음성 인식을 지원하지 않아요. 글로 질문해 주세요.`))}renderAnswer(e,t){let n=this.answerCard,r=Q(`div`,{class:`ans-body`});for(let t of e.blocks)r.append(...this.renderBlock(t));let i=Q(`div`,{class:`ans-foot`},Q(`span`,{class:`lat`},`응답 ${(t.answerMs/1e3).toFixed(2)}초 · 첫 반응 ${Math.round(t.firstFeedbackMs)}ms`),Q(`span`,{},`데이터 기준 ${e.asOf??this.data.index?.meta.asOf??`—`} · 조회 ${t.newFetches?`실시간 `+t.newFetches+`건`:`캐시`}`)),a=w4(`접기`,()=>{let e=n.classList.toggle(`collapsed`);a.textContent=e?`펼치기`:`접기`,this.layout()});a.className=`collapse`;let o=[Q(`div`,{class:`ans-head`},Q(`div`,{},Q(`h2`,{},e.title),e.subtitle?Q(`p`,{class:`sub`},e.subtitle):``),a),r,i];if(e.sources.length){let t=Q(`div`,{class:`ans-sources`},Q(`span`,{class:`lbl`},`출처`));for(let n of e.sources)t.append(Q(`a`,{href:n.url,target:`_blank`,rel:`noopener noreferrer`},`${n.label||`원본`} ↗`));o.push(t)}if(e.chips.length){let t=Q(`div`,{class:`ans-chips`},Q(`span`,{class:`lbl`},`이어서`));for(let n of e.chips)t.append(w4(n,()=>void this.ask(n)));o.push(t)}n.classList.remove(`collapsed`),n.replaceChildren(...o),n.hidden=!1,n.scrollTop=0,this.layout()}renderBlock(e){if(e.type===`heading`)return[Q(`h3`,{class:`blk-h`},e.text)];if(e.type===`text`)return[Q(`p`,{class:`blk-p`},e.text)];if(e.type===`chips`){let t=Q(`div`,{class:`ans-chips`});e.label&&t.append(Q(`span`,{class:`lbl`},e.label));for(let n of e.items)t.append(w4(n,()=>void this.ask(n)));return[t]}if(e.type===`missing`)return[Q(`p`,{class:`blk-missing`},e.text)];if(e.type===`metrics`){let t=Q(`div`,{class:`metrics`});for(let n of e.items)t.append(this.metricEl(n));return[t]}if(e.type===`table`){let t=Q(`table`,{class:`eq-tbl`}),n=Q(`thead`),r=Q(`tr`);for(let t of e.cols)r.append(Q(`th`,{},t));n.append(r),t.append(n);let i=Q(`tbody`);for(let t of e.rows){let n=Q(`tr`);for(let r=0;r<e.cols.length;r++)n.append(Q(`td`,{},t[r]??`—`));i.append(n)}t.append(i);let a=Q(`div`,{},Q(`div`,{class:`tbl-wrap`},t));return e.note&&a.append(Q(`p`,{class:`tbl-note`},e.note)),[a]}let t=Q(`div`,{class:`blk-list`});e.title&&t.append(Q(`h4`,{},e.title));let n=Q(`ul`);for(let t of e.items){let e=Q(`li`),r=[];t.tag&&r.push(Q(`span`,{class:`li-tag`},t.tag)),r.push(t.title),t.url?e.append(Q(`a`,{class:`li-title`,href:t.url,target:`_blank`,rel:`noopener noreferrer`},...r)):e.append(Q(`span`,{class:`li-title`},...r)),t.meta&&e.append(Q(`span`,{class:`li-meta`},t.meta)),t.text&&e.append(Q(`span`,{class:`li-text`},t.text)),n.append(e)}return t.append(n),[t]}metricEl(e){let t=`metric${e.tone?` tone-`+e.tone:``}`,n=[Q(`span`,{class:`ml`},e.label),Q(`span`,{class:`mv`},e.value)];return e.sub&&n.push(Q(`span`,{class:`ms`},e.sub)),Q(`div`,{class:t},...n)}togglePanel(e=this.panel.hidden){this.panel.hidden=!e,this.setBtn.setAttribute(`aria-expanded`,String(e)),e?(this.refreshVoices(),this.panel.querySelector(`button`)?.focus()):this.setBtn.focus()}refreshVoices(){let e=this.speech.refreshVoices(),t=[[``,`기기 기본 한국어`],...e.map(e=>[e.uri,`${e.name}${e.local?` (기기)`:``}`])];this.voiceSelect.fill(t,this.prefs.voiceURI&&e.some(e=>e.uri===this.prefs.voiceURI)?this.prefs.voiceURI:e[0]?.uri??``)}get openaiKey(){try{return localStorage.getItem(Cx)??``}catch{return``}}set openaiKey(e){try{e?localStorage.setItem(Cx,e):localStorage.removeItem(Cx)}catch{}}buildPanel(){let e=this.prefs,t=this.store.get(),n=(e,...t)=>Q(`section`,{},Q(`h2`,{},e),...t),r=x4.map(e=>{let t=w4(wx[e],()=>this.store.apply({color:e}),`swatch ${e}`);return this.sync.push(()=>t.setAttribute(`aria-pressed`,String(this.store.get().color===e))),t}),i=E4(`밝기`,S4.brightness[0],S4.brightness[1],.05,t.brightness,e=>`${Math.round(e*100)}%`,e=>this.store.apply({brightness:e})),a=E4(`얼굴 방향`,S4.yaw[0],S4.yaw[1],1,t.yaw,e=>e===0?`정면`:`${e>0?`오른쪽`:`왼쪽`} ${Math.abs(e)}°`,e=>this.store.apply({yaw:e}));this.sync.push(()=>{let e=this.store.get();i.set(e.brightness),a.set(e.yaw)}),this.voiceSelect=T4(`브라우저 기본 음성`,[[``,`기기 기본 한국어`]],``,t=>{e.voiceURI=t,this.speech.setVoice(t),this.save()});let o=T4(`목소리 엔진`,[[`auto`,`자동 (자연 신경망 우선)`],[`neural`,`Supertonic 3 신경망 (무료 · 44.1kHz)`],[`openai`,`OpenAI HD (내 API 키)`],[`browser`,`브라우저 기본 음성`]],e.voiceEngine,t=>{e.voiceEngine=t,this.speech.engine=e.voiceEngine,this.speech.openaiKey=this.openaiKey,(e.voiceEngine===`auto`||e.voiceEngine===`neural`)&&this.speech.prime(),this.save(),this.updateVoiceUI()}),s=T4(`자연 목소리 (Supertonic 3)`,mx,String(e.neuralVoice),t=>{e.neuralVoice=Number(t)||0,this.speech.neuralVoice=e.neuralVoice,this.save()}),c=T4(`OpenAI HD 목소리`,vb,e.openaiVoice,t=>{e.openaiVoice=t,this.speech.openaiVoice=t,this.save()}),l=T4(`OpenAI HD 모델`,yb,e.openaiTtsModel,t=>{e.openaiTtsModel=t,this.speech.openaiModel=t,this.save()}),u=E4(`말하기 속도`,.8,1.3,.05,e.rate,e=>`${e.toFixed(2)}x`,t=>{e.rate=t,this.speech.rate=t}),d=E4(`입 모양 시간 보정`,-150,300,10,e.lipOffsetMs,e=>`${e}ms`,t=>{e.lipOffsetMs=t,this.speech.lipOffsetMs=t});this.rateLabel=e=>`${e.toFixed(2)}x`,this.rateLabel;let f=T4(`홀로그램`,[[`data`,`빛 조각 (기본)`],[`portrait`,`진주빛 인물`]],e.style,t=>{e.style=t,this.stage?.setStyle(e.style),this.save()}),p=T4(`화질`,[[`auto`,`자동`],[`high`,`고화질`],[`balanced`,`균형`],[`low`,`절전`]],e.quality,t=>{e.quality=t,this.stage?.setQuality(e.quality),this.save()}),m=T4(`움직임`,[[`system`,`기기 설정 따름`],[`reduce`,`줄이기`],[`full`,`모두 보기`]],e.motion,t=>{e.motion=t,this.motion(),this.save()}),h=E4(`자막 크기`,.8,1.8,.1,e.captionSize,e=>`${Math.round(e*100)}%`,t=>{e.captionSize=t,this.save()}),g=Q(`input`,{type:`password`,placeholder:`sk-… OpenAI API 키`,"aria-label":`OpenAI API 키`,autocomplete:`off`,spellcheck:`false`});g.value=this.openaiKey;let _=Q(`p`,{class:`hint`},this.openaiKey?`키가 이 브라우저에 저장돼 있어요.`:`키를 넣지 않으면 내장 실데이터 엔진이 답해요.`),v=w4(`저장`,()=>{this.openaiKey=g.value.trim(),this.speech.openaiKey=this.openaiKey,_.textContent=this.openaiKey?`키가 이 브라우저에만 저장됐어요.`:`키를 지웠어요.`,this.updateVoiceUI()}),y=w4(`삭제`,()=>{g.value=``,this.openaiKey=``,this.speech.openaiKey=``,_.textContent=`키를 지웠어요. 내장 엔진으로 답해요.`,this.updateVoiceUI()}),b=Q(`input`,{type:`text`,placeholder:`gpt-4o-mini`,"aria-label":`OpenAI 모델`,autocomplete:`off`,spellcheck:`false`});b.value=e.openaiModel,b.addEventListener(`change`,()=>{e.openaiModel=b.value.trim()||`gpt-4o-mini`,this.save()}),this.panel.append(Q(`div`,{class:`top`},Q(`b`,{},`설정`),w4(`닫기`,()=>this.togglePanel(!1),`ghost`)),n(`모습`,f.row,Q(`div`,{class:`swatches`,role:`group`,"aria-label":`색`},...r),i.row,a.row,Q(`div`,{class:`btns`},...[[`smile`,`미소`],[`nod`,`끄덕임`],[`neutral`,`표정 풀기`]].map(([e,t])=>w4(t,()=>this.store.apply({gesture:e}))),w4(`처음 모습`,()=>this.store.apply({color:`ice`,brightness:1,yaw:0,gesture:`neutral`})),w4(`✦ 빛 빗줄기 등장 다시 보기`,()=>this.replayIntro()))),n(`대화`,e3(`목소리로 답하기 (자연 신경망 목소리 우선)`,e.voiceOn,t=>{e.voiceOn=t,t||this.speech.stop(),this.save()}),o.row,this.voiceBox,s.row,c.row,l.row,this.voiceSelect.row,u.row,d.row,Q(`div`,{class:`btns`},w4(`🔊 이 설정으로 미리 듣기`,()=>this.previewVoice(),`primary`)),Q(`p`,{class:`hint`},`기본은 Supertonic 3 신경망 목소리(무료 · 브라우저 안에서 합성, 첫 방문 약 139MB 한 번 다운로드 후 캐시)로 읽습니다. 준비 중이거나 기본 음성만 있는 기기에서는 기기 한국어 음성(Web Speech)으로 자동 대체해요. OpenAI HD는 아래 "OpenAI 대화형 모드"에 저장한 API 키로만 호출됩니다. 입이 소리보다 먼저 움직이면 보정 값을 올려 주세요.`)),n(`보기`,h.row,p.row,m.row),n(`OpenAI 대화형 모드 (선택)`,e3(`OpenAI로 더 자연스럽게 말하기`,e.openaiOn,t=>{e.openaiOn=t,this.save()}),Q(`div`,{class:`keyrow`},g,v,y),Q(`div`,{class:`keyrow`},b),_,Q(`p`,{class:`hint`},`키는 이 브라우저(localStorage)에만 저장되고 OpenAI로만 전송돼요. 숫자·공시는 내장 엔진이 실데이터에서 먼저 찾아 근거로 넘기며, 키가 없거나 한도가 모자라면 내장 답변으로 답해요.`)),n(`도구·데이터`,this.modelLine,this.dataLine,Q(`div`,{class:`btns`},w4(`개발자 진단`,()=>{this.diag.hidden=!this.diag.hidden}),w4(`답변 지우기`,()=>{this.answerCard.hidden=!0,this.sayText=``,this.userText=``,this.answer=null,this.paintCaption(),this.layout()})),Q(`p`,{class:`hint`},`연결된 데이터: companies-kr · us-universe · us-fundamentals · company-extras(KR/US) · companies-products(KR/US) · quarters/kr·us · dart(kr-docs·kr-fin·kr-filings) · intel/kr·us · research/kr·us · sectors/kr·us · enrichment/kr·us · sectors/index · company-seed`),Q(`p`,{class:`hint`},`얼굴 ICT-FaceKit(MIT) · Supertonic/루미 아바타 모델 · 모든 숫자는 수집 시점의 공개 공시·보도 데이터이며 확인되지 않은 값은 "확인된 데이터 없음"으로 표시합니다.`)))}bind(){let e=(e,t,n,r)=>{e.addEventListener(t,n,r),this.undo.push(()=>e.removeEventListener(t,n,r))};e(this.view,`pointermove`,e=>{let t=this.view.getBoundingClientRect();this.gaze={x:(e.clientX-t.left)/t.width*2-1,y:1-(e.clientY-t.top)/t.height*2+.1},this.gazeAt=performance.now()}),e(this.view,`pointerleave`,()=>{this.gazeAt=Math.min(this.gazeAt,performance.now()-1900)}),e(window,`keydown`,e=>{let t=e.target,n=/^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName??``);if(e.key===`Escape`)this.turn===`speaking`||this.turn===`thinking`||this.turn===`listening`?this.stopAll():this.panel.hidden||this.togglePanel(!1);else if(!(n||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)&&(t===this.canvas||t===document.body)){let t=this.store.get(),n=(e,[t,n])=>Math.round(Math.min(n,Math.max(t,e))*100)/100;if(e.key===`ArrowRight`||e.key===`ArrowLeft`)this.store.apply({yaw:n(t.yaw+(e.key===`ArrowRight`?5:-5),S4.yaw)});else if(e.key===`ArrowUp`||e.key===`ArrowDown`)this.store.apply({brightness:n(t.brightness+(e.key===`ArrowUp`?.1:-.1),S4.brightness)});else if(e.key===`Home`)this.store.apply({yaw:0});else if(e.key===`c`||e.key===`ㅊ`)this.store.apply({color:x4[(x4.indexOf(t.color)+1)%x4.length]});else return;e.preventDefault()}});let t=new ResizeObserver(()=>this.layout());t.observe(this.dock),t.observe(this.view),this.undo.push(()=>t.disconnect()),e(this.mq,`change`,()=>this.motion())}layout(){let e=this.view.getBoundingClientRect();if(!e.height)return;let t=this.dock.getBoundingClientRect();this.safeTo=Math.min(e.height*.5,Math.round(Math.max(0,e.bottom-t.top)+4)),this.safeNow<0&&(this.safeNow=this.safeTo)}easeSafe(e){if(this.safeNow<0)return;let t=this.safeTo-this.safeNow,n=this.prefs.motion===`reduce`||this.prefs.motion===`system`&&this.mq.matches;this.safeNow=Math.abs(t)<.6||n?this.safeTo:this.safeNow+t*(1-Math.exp(-e/.16)),this.stage?.setSafeArea({top:48,bottom:Math.round(this.safeNow)})}async fullscreen(){try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{this.toast(`이 브라우저에서는 전체 화면을 열 수 없어요.`)}}loop=e=>{if(this.disposed)return;this.frame=requestAnimationFrame(this.loop);let t=performance.now(),n=Math.min(.25,Math.max(5e-4,(t-this.last)/1e3));this.last=t;let r=this.turn===`speaking`?`speaking`:this.turn===`thinking`?`thinking`:this.turn===`listening`?`listening`:`idle`,i=this.turn===`speaking`?this.speech.mouth(t):o,a=this.smooth,s=(e,t,r,i)=>{let a=t-e,o=Math.abs(a)<.002?.08:t>e?r:i;return e+a*(1-Math.exp(-n/o))},c=i.close>.5?.016:.026;a.jaw=s(a.jaw,i.jaw,c,.055),a.round=s(a.round,i.round,.03,.06),a.wide=s(a.wide,i.wide,.03,.06),a.close=s(a.close,i.close,.014,.04),a.funnel=s(a.funnel,i.funnel,.03,.06),a.press=s(a.press,i.press,.022,.055),a.jaw<.0015&&(a.jaw=0);let l={jaw:Math.min(.55,a.jaw),round:a.round,wide:a.wide,close:a.close,funnel:a.funnel,press:a.press},u=this.turn===`speaking`?Math.min(1,l.jaw*1.7+l.close*.45):0;this.gaze&&t-this.gazeAt>2400&&(this.gaze=null);let d=this.prefs.motion===`reduce`||this.prefs.motion===`system`&&this.mq.matches,f=this.behavior.update(n,{phase:r,gaze:this.gaze,yaw:this.store.get().yaw,mouth:l,energy:u*.7,reducedMotion:d});this.easeSafe(n),this.stage?.render(n,f,{listen:+(this.turn===`listening`),speak:u,talk:+(this.turn===`speaking`)}),!this.diag.hidden&&Math.floor(t/400)!==Math.floor((t-n*1e3)/400)&&(this.diag.textContent=this.diagText())};diagText(){let e=this.stage?.info();return[e?`화면 ${e.css.join(`×`)} / 버퍼 ${e.buffer.join(`×`)} / ${e.fps.toFixed(0)}fps`:`3D 꺼짐`,`모델 ${this.root.dataset.model??`—`} · 상태 ${this.turn}`,`입 jaw ${this.smooth.jaw.toFixed(2)} close ${this.smooth.close.toFixed(2)} round ${this.smooth.round.toFixed(2)}`,`음성 ${this.speech.describe()} · 입보정 ${this.speech.lipOffsetMs}ms · 오디오지연 ${this.speech.audioLatencyMs}ms`,...this.metricsLog.slice(-2).map(e=>`${e.question.slice(0,18)} → 응답 ${e.answerMs}ms · 말하기 ${e.speechStartMs??`—`}ms`),`불러온 파일 ${r3.filter(e=>e.ok).length}건 · 사전준비 ${this.data.index?`완료`:`중`}`].join(`
`)}metrics(){return{...this.stage?.info(),turn:this.turn,metrics:this.metricsLog,jaw:this.smooth.jaw,close:this.smooth.close,round:this.smooth.round,wide:this.smooth.wide,speechSimulated:this.speech.simulated,speech:this.speech.debugInfo(),intro:this.stage?.introInfo()}}dispose(){this.disposed||(this.disposed=!0,cancelAnimationFrame(this.frame),this.running?.abort(),this.speech.stop(),this.undo.forEach(e=>e()),this.stage?.dispose(),this.root.replaceChildren())}}(document.getElementById(`app`));/^#debug$/.test(location.hash)&&(window.lumi=Ex);