const T = THREE;
const stage = document.querySelector('main');


const scene = new T.Scene();
const camera = new T.PerspectiveCamera(54, 1, .035, 150);
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
stage.prepend(renderer.domElement);
const orbit = new T.Group();
scene.add(orbit);
const time = {value: 0};
const density = {value: 1};
let seed = 1312;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const tau = Math.PI * 2;
const clamp = T.MathUtils.clamp;
const compact = matchMedia('(max-width: 650px), (max-height: 500px)');
const boom=document.querySelector('#boom');
const flash=document.createElement('div');
flash.id='flash';
stage.append(flash);
const fx={};
for(const key of ['disk','spin','blast','form','gather','pointScale','pulse','intro'])
  fx[key]={value:key==='disk'?1:0};

// Sample the ink once. Each grain keeps its own destination through every cycle.
function letterPixels(){
  const canvas=document.createElement('canvas');
  canvas.width=1600;
  canvas.height=900;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.textAlign='center';
  for(const [word,size,y] of [['TE AMO',250,242],['MUCHOTE',243,512],['DANA',335,833]]){
    ctx.font='bold '+size+'px Georgia,serif';
    ctx.fillText(word,800,y,1390);
  }
  for(const x of [165,1435]){
    ctx.beginPath();
    ctx.moveTo(x,785);
    ctx.bezierCurveTo(x-190,650,x-48,580,x,658);
    ctx.bezierCurveTo(x+48,580,x+190,650,x,785);
    ctx.fill();
  }
  const ink=ctx.getImageData(0,0,1600,900).data, pixels=[];
  for(let i=3;i<ink.length;i+=4) if(ink[i]>120) pixels.push(i>>2);
  return pixels;
}
const pixels=letterPixels();
function particles(count, sky) {
  const geometry = new T.BufferGeometry();
  const positions = [], shades = [], sizes = [];
  for (let i = 0; i < count; i++) {
    const bright = random();
    if (sky) {
      const angle = tau * random();
      const y = random() * 2 - 1;
      const radius = 43 + 30 * random();
      const horizontal = radius * Math.sqrt(1 - y * y);
      positions.push(horizontal * Math.cos(angle), y * radius, horizontal * Math.sin(angle));
      shades.push(.58 + .42 * random(), .5 + .45 * random(), 1);
      sizes.push(.7 + bright ** 6 * 3.2);
      continue;
    }
    const r = 1.07 + 11.3 * random() ** 1.7;
    const diffuse = random() < .34;
    const angle = Math.floor(random() * 5) * tau / 5 + 2.85 * Math.log(r)
      + (random() + random() - 1) * (diffuse ? 3.6 : .54);
    const height = (random() + random() + random() - 1.5) * (.13 + r * (diffuse ? .39 : .066));
    positions.push(r, angle, height);
    const heat = Math.exp(-(r - 1) * .93);
    const purple = .5 + .5 * Math.sin(angle * 3 - 2 * r);
    const color = new T.Color().setRGB(.82 - purple * .45, .12 + .08 * purple, .32 + .6 * purple);
    color.lerp(new T.Color(1, .67, .32), heat);
    if (bright > .92) color.lerp(new T.Color(1, .94, .87), .69);
    color.multiplyScalar((.36 + .63 * random()) * (1 - .75 * r / 13));
    shades.push(color.r, color.g, color.b);
    sizes.push(.85 + 1.33 * random() + 2.6 * bright ** 24);
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('shade', new T.Float32BufferAttribute(shades, 3));
  geometry.setAttribute('size', new T.Float32BufferAttribute(sizes, 1));
  const targets=new Float32Array(count*4), rays=new Float32Array(count*3);
  const saved=seed;
  for(let i=0;i<count;i++){
    const pixel=pixels[Math.floor(random()*pixels.length)];
    const fuzz=random()**9;
    targets[4*i]=(pixel%1600-800)/100+(random()-.5)*fuzz*.48;
    targets[4*i+1]=(450-Math.floor(pixel/1600))/100+(random()-.5)*fuzz*.48;
    targets[4*i+2]=(random()-.5)*(.65+fuzz*2);
    targets[4*i+3]=random();
    const a=random()*tau, z=random()*2-1, len=2+random()**.7*13;
    const xy=Math.sqrt(1-z*z)*len;
    rays[3*i]=xy*Math.cos(a);
    rays[3*i+1]=xy*Math.sin(a);
    rays[3*i+2]=z*len;
  }
  seed=saved;
  geometry.setAttribute('dest',new T.BufferAttribute(targets,4));
  geometry.setAttribute('ray',new T.BufferAttribute(rays,3));
  const material = new T.ShaderMaterial({
    uniforms: {clock: time, density,...fx},
    defines:{SKY:sky?1:0},
    transparent: true, blending: T.CustomBlending, depthWrite: false,
    blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: `
      attribute vec3 shade;
      attribute float size;
      attribute vec4 dest;
      attribute vec3 ray;
      uniform float disk,spin,blast,form,gather,pointScale,pulse,intro;
      uniform float clock, density;
      varying vec3 tint;
      void main(){
        float r=position.x;
        float a=position.y+clock*(0.044+0.075/(r*r+0.45));
        vec3 p=${sky ? 'position' : 'vec3(r*cos(a),position.z,r*sin(a))'};
        float k=dest.w;
        float swirl=spin*(1.12-.24*k);
        float c=cos(swirl),s=sin(swirl);
        p.xz=mat2(c,s,-s,c)*p.xz;
        #if SKY
          p*=disk*disk;
        #else
          p*=disk*(1.+.42*(1.-disk)*(k-.5));
        #endif
        float settle=smoothstep(k*.32,.68+k*.32,form);
        vec3 goal=dest.xyz;
        if(intro>.5){
          float u=k*6.2831853;
          float v=sin(u);
          float h=13.*cos(u)-5.*cos(2.*u)-2.*cos(3.*u)-cos(4.*u)+2.;
          goal=vec3(16.*v*v*v,h,0.)*(.22+.012*sin(clock*5.))+ray*.065;
        }
        goal.z+=.09*sin(clock*1.3+goal.x+goal.y);
        goal.xy+=.016*vec2(sin(k*200.+clock),cos(clock+k*80.));
        #if SKY
          goal=position*.55;
        #endif
        float twist=gather*(2.+k*4.);
        goal.xy=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*goal.xy;
        goal*=1.-smoothstep(k*.22,.78+k*.22,gather);
        p+=mix(ray*blast,goal,settle);
        float flicker=.78+.22*sin(clock*1.5+position.y*231.0);
        vec4 view=modelViewMatrix*vec4(p,1.);
        float depth=max(.01,-view.z);
        float perspective=${sky ? '1.' : 'clamp(10./depth,.42,22.)'};
        tint=shade*mix(.38,.88,smoothstep(1.3,5.,length(p)))*flicker*smoothstep(.04,.44,depth);
        vec3 rose=mix(vec3(1.,.14,.35),vec3(1.,.69,.4),smoothstep(-3.,4.,dest.y));
        rose=mix(rose,vec3(1.,.91,.85),pow(k,5.));
        float luminosity=.36+.64*k;
        #if SKY
          rose=shade*.72;
        #else
          perspective=mix(perspective,pointScale*12./depth,settle);
        #endif
        tint=mix(tint,rose*luminosity*flicker*smoothstep(.08,.55,depth),max(settle,pulse));
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(size*density*perspective,1.,110.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(tint, .73*exp(-8.*d*d)+.26*(1.-smoothstep(.0,1.,d)));
      }`
  });
  const cloud = new T.Points(geometry, material);
  cloud.frustumCulled = false;
  (sky ? scene : orbit).add(cloud);
  return cloud;
}
particles(42000, true);
particles(compact.matches ? 61000 : 112000, false);

// The opaque sphere hides the far side of the luminous disk.
const core = new T.Mesh(new T.SphereGeometry(1.08, 80, 52), new T.MeshBasicMaterial({color: 0x030109}));
scene.add(core);
const halo = new T.Mesh(new T.PlaneGeometry(8, 8), new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.CustomBlending,
  blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor,
  blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
  uniforms: {clock: time},
  vertexShader: 'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `
    varying vec2 st;
    uniform float clock;
    void main(){
      vec2 p=(st-.5)*8.;
      float d=length(p)-1.09;
      float a=atan(p.y,p.x);
      float fire=.84+.16*sin(a*5.+clock*.8);
      vec3 glow=vec3(1.,.12,.32)*exp(-abs(d)*3.2)*.68;
      glow+=vec3(1.,.47,.19)*exp(-abs(d)*11.)*fire;
      glow+=vec3(1.,.87,.63)*exp(-abs(d)*65.)*1.65;
      gl_FragColor=vec4(glow,smoothstep(-.035,0.,d)*(1.-smoothstep(1.7,2.8,d)));
    }`
}));
scene.add(halo);
stage.style.background = 'radial-gradient(ellipse at 49% 52%,#4a103a 0%,#220a2b 28%,transparent 66%),radial-gradient(ellipse at 80% 24%,#160d32,transparent 52%),#04030f';

// Botanical illustrations used as camera-facing flower textures.
function tulip(light, mid, dark, lean) {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 360;
  const pen = canvas.getContext('2d');
  pen.translate(140, 180);
  pen.rotate(lean);
  pen.translate(-140, -180);
  function petal(path, x, y, endX, endY, colors) {
    const gradient = pen.createLinearGradient(x, y, endX, endY);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    pen.fillStyle = gradient;
    pen.fill(new Path2D(path));
  }
  pen.lineCap = 'round';
  pen.lineWidth = 7;
  pen.strokeStyle = '#83ae84';
  pen.beginPath();
  pen.moveTo(138, 138);
  pen.bezierCurveTo(126, 224, 166, 229, 135, 330);
  pen.stroke();
  petal('M140 326 Q146 255 73 213 Q46 195 35 158 Q33 264 140 326', 52, 177, 116, 300, ['#d8edab','#569875','#244948']);
  petal('M141 312 C181 270 233 264 239 150 C208 210 165 186 141 312', 150, 290, 223, 175, ['#275149','#7cae83','#ebefa7']);
  petal('M141 300 Q171 225 229 178 Q206 256 141 300', 140, 295, 223, 185, ['#244a48','#a8c998']);
  petal('M139 165 C70 134 89 74 127 24 Q176 53 190 121 Z', 132, 26, 125, 145, [light,mid,dark]);
  petal('M140 172 C93 165 65 116 76 43 C99 78 178 68 140 172', 72, 78, 152, 111, [light,mid,dark]);
  petal('M140 173 C200 172 216 98 195 42 C188 79 118 84 140 173', 207, 59, 129, 145, [light,mid,dark]);
  petal('M140 173 C99 157 96 93 150 53 C155 84 202 133 140 173', 119, 85, 164, 165, [light,mid,dark]);
  petal('M140 173 C80 162 69 100 79 62 C84 101 140 100 140 173', 80, 87, 129, 173, [light,mid,dark]);
  pen.strokeStyle = '#fff1e866';
  pen.lineWidth = 1.65;
  for (let i = 0; i < 5; i++) {
    pen.beginPath();
    pen.moveTo(144 + i, 163);
    pen.quadraticCurveTo(108 + i * 7, 116, 148, 64);
    pen.stroke();
  }
  return canvas;
}
const flowers = [
  tulip('#fff1d7','#ff759d','#a51c56', .27),
  tulip('#fff7df','#ffb89d','#c04669', -.32),
  tulip('#ffe1ff','#cf79ed','#712d9b', .18),
  tulip('#ffcec8','#fd486a','#871244', -.19)
];
const dedications = [
  'Amo tus mimos', 'Me encanta tu risa', 'Te elijo, Dana', 'Qué bonito coincidir',
  'Tu abrazo es mi casa', 'Me haces sentir querido', 'Mi lugar es contigo',
  'Amo cómo me cuidas', 'Un besito para ti', 'Tú, una y mil veces', 'Qué suerte tenerte',
  'Un tulipán por cada beso', 'Cada día te amo más'
];
const phrases = ['Mi niña bonita', 'Me encantas', 'Quédate cerquita', 'Tú y yo', 'Mi amor', 'Pienso en ti', 'Te amo demasiado', 'Mi cielo'];
const items = [];
let f = 0, p = 0;
for (const [r,count,offset] of [[3.35,5,.19],[5.95,7,.46],[8.8,9,.07]]) {
  for(let i=0;i<count;i++) {
    const flower = i%2===0 || (count===9 && i===3);
    const canvas=document.createElement('canvas');
    canvas.width=1024;
    canvas.height=flower?512:128;
    const ctx=canvas.getContext('2d');
    ctx.shadowBlur=22;
    ctx.shadowColor='#ff488777';
    if(flower) ctx.drawImage(flowers[f%4],357,0,310,398);
    ctx.font='italic 76px Georgia,serif';
    ctx.fillStyle=flower?'#fff4da':'#fff4fa';
    ctx.textAlign='center';
    ctx.shadowColor='#0c0216';
    ctx.shadowBlur=12;
    ctx.lineWidth=5;
    ctx.strokeStyle='#15031c88';
    const text=flower?dedications[f++]:phrases[p++];
    ctx.strokeText(text,512,canvas.height-42,980);
    ctx.fillText(text,512,canvas.height-42,980);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}));
    scene.add(sprite);
    const lift=(flower ? .62 : .32)+.28*(i%3)+.16*(count-5);
    items.push({sprite,r,angle:offset+i*tau/count,lift,ratio:canvas.height/canvas.width});
  }
}
let width,height,home,range,goal,yaw=0,pitch=0;
let message=false, sequence=null, galaxyHome, textHome, front=0;
const focus = new T.Vector3(), keys = new Set();
function resize() {
  width=stage.clientWidth;
  height=stage.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  renderer.setSize(width,height,false);
  density.value=2.2*renderer.getPixelRatio()*(width<600 ? 1.05 : 1.22);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  galaxyHome=clamp(16/camera.aspect,height<550 && width>height ? 14.6 : 16.5,27);
  textHome=Math.max(height<530?16:13.7,16.6/camera.aspect);
  fx.pointScale.value=clamp(height/900,.46,1.25);
  const framing=message?textHome:galaxyHome;
  if (!home || goal===home) range=goal=framing;
  home=framing;

}
new ResizeObserver(resize).observe(stage);
resize();
let running = !matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelector('#reset').onclick=()=>{
  clearSecret();
  focus.set(0,0,0);
  yaw=pitch=0;
  goal=home;
};
function travel(right,forward,vertical=0) {
  if(sequence)return;
  if(reveal && (right||forward||vertical))clearSecret();
  focus.y=clamp(focus.y+vertical,-5,5);
  focus.x+=right*Math.cos(yaw)-forward*Math.sin(yaw);
  focus.z-=right*Math.sin(yaw)+forward*Math.cos(yaw);
  focus.clampLength(0,12);
}
window.addEventListener('keydown',e=>{
  if(waitingForGift)return;
  if(e.code==='Space' && !e.repeat && !e.target.closest('button')){
    e.preventDefault();
    running=!running;
    sonidos.pause(!running);
  }
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey) keys.add(e.key.toLowerCase());
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());
// El agua se dibuja en la silueta proyectada del núcleo.
const water=document.createElement('canvas');
water.width=water.height=900;
water.style.cssText='pointer-events:none;display:none;position:absolute';
stage.append(water);
const ink=water.getContext('2d');
const letter=document.createElement('div');
letter.style.cssText='position:absolute;pointer-events:none;display:none;text-align:center;transform:translate(-50%,-50%);font-style:italic;line-height:1.32;text-shadow:0 0 14px #ec5986;color:#fff5ef';
letter.innerHTML='<span style="color:#ffaecb;font-size:1.42em">Dana,</span><br>si pudiera guardar<br>un instante para siempre,<br>sería ese en que me abrazas<br>y se me olvida el mundo.<br><span style="color:#ffc1d7">Te amo, mi niña. ♥</span>';
stage.append(letter);
const picker=new T.Raycaster(), center3D=new T.Vector3();
let tap=null, hits=0, reveal=null;
const rings=[];
function clearSecret(){
  document.querySelector('header').style.opacity='';
  water.dataset.still='no';
  hits=0;
  reveal=tap=null;
  rings.length=0;
  water.style.display=letter.style.display='none';
}
function touchCore(x,y){
  const dist=camera.position.length();
  if(sequence||message||dist>6.7||camera.position.y/dist<.49)return;
  picker.setFromCamera(new T.Vector2(2*x/width-1,1-2*y/height),camera);
  if(!picker.intersectObject(core,false).length)return;
  const now=performance.now();
  rings.push({x,y,at:now});
  if(++hits===10){
    document.querySelector('header').style.opacity='0';
    reveal={at:now,from:focus.clone(),pitch,range};
    keys.clear();
  }
}
function frameSecret(now){
  if(!reveal)return;
  const k=smooth(now-reveal.at,100,1500);
  focus.copy(reveal.from).multiplyScalar(1-k);
  pitch=T.MathUtils.lerp(reveal.pitch,1.28,k);
  const radius=Math.min(width*.46,height*.355);
  const dist=1.08*Math.hypot(1,height*camera.projectionMatrix.elements[5]/(2*radius));
  range=goal=T.MathUtils.lerp(reveal.range,dist,k);
}
function drawSecret(now){
  while(rings.length && now-rings[0].at>1950)rings.shift();
  if(!rings.length&&!reveal){water.style.display='none';return;}
  center3D.set(0,0,0).project(camera);
  const x=(1+center3D.x)*width/2,y=(1-center3D.y)*height/2;
  const r=height*camera.projectionMatrix.elements[5]*.54/Math.sqrt(camera.position.lengthSq()-1.08**2);
  const age=reveal?now-reveal.at:0;
  const fade=smooth(age,700,1950);
  Object.assign(water.style,{display:'block',left:x-r+'px',top:y-r+'px',width:2*r+'px',height:2*r+'px'});
  if(reveal){
    Object.assign(letter.style,{display:'block',left:x+'px',top:y+'px',width:1.67*r+'px',
      fontSize:Math.min(28,r*.112)+'px',opacity:fade,filter:'blur('+((1-fade)*14)+'px)'});
  }
  if(!rings.length && water.dataset.still==='yes')return;
  water.dataset.still=rings.length?'no':'yes';
  ink.clearRect(0,0,900,900);
  ink.save();
  ink.translate(450,450);
  ink.beginPath(); ink.arc(0,0,450,0,tau); ink.clip();
  const pool=ink.createRadialGradient(0,0,0,0,0,450);
  pool.addColorStop(0,'#200c28');pool.addColorStop(.74,'#090417');pool.addColorStop(1,'#681443');
  ink.globalAlpha=Math.max(fade*.97,rings.length ? .77*(1-smooth(now-rings[rings.length-1].at,750,1950)):0);
  ink.fillStyle=pool;ink.fillRect(-450,-450,900,900);
  ink.globalCompositeOperation='lighter';
  const shine=ink.createLinearGradient(-250,-270,270,260);
  ['#ff5ba1','#fff6ed','#9e61cf','#ff83b8','#ffeacc'].forEach((c,i)=>shine.addColorStop(i/4,c));
  ink.strokeStyle=shine;
  for(const ring of rings){
    const t=(now-ring.at)/1950;
    const strength=(1-t)**1.6*(1-fade*.8);
    for(let j=0;j<3;j++){
      const u=t-j*.082;
      if(u<0)continue;
      const size=24+650*(1-(1-u)**2);
      const dx=(ring.x-x)*450/r*(1-u)**4,dy=(ring.y-y)*450/r*(1-u)**4;
      ink.beginPath();
      for(let i=0;i<=120;i++){
        const a=i*tau/120;
        const v=size*(1+.016*Math.sin(7*a+u*18)+.009*Math.cos(11*a-u*25));
        ink.lineTo(dx+v*Math.sin(a)**3,dy-v*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2)/16);
      }
      ink.closePath();
      for(const [w,b] of [[46,.07],[19,.15],[5,.94]]){
        ink.globalAlpha=strength*b/(1+j);
        ink.lineWidth=w;
        ink.stroke();
      }
    }
  }
  ink.restore();
}
const pointers=new Map();
function separation() {
  const [a,b]=pointers.values();
  return Math.max(5,Math.hypot(a.x-b.x,a.y-b.y));
}
stage.oncontextmenu=e=>e.preventDefault();
function scenePoint(e){
  return document.body.classList.contains('turn') ? [e.clientY,stage.clientHeight-e.clientX] : [e.clientX,e.clientY];
}
stage.onpointerdown=e=>{
  const [px,py]=scenePoint(e);
  if(sequence||pointers.size>=2) return;
  tap=!pointers.size && e.button===0 && !e.shiftKey ? {id:e.pointerId,x:px,y:py} : null;
  stage.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:px,y:py});
};
stage.onpointermove=e=>{
  const [px,py]=scenePoint(e);
  const old=pointers.get(e.pointerId);
  if(!old) return;
  if(tap && Math.hypot(px-tap.x,py-tap.y)>8)tap=null;
  if(reveal && performance.now()-reveal.at<1900)return;
  if(reveal && (!tap || pointers.size>1))clearSecret();
  const previous=pointers.size===2 ? separation() : 0;
  const dx=px-old.x,dy=py-old.y;
  pointers.set(e.pointerId,{x:px,y:py});
  if(previous) goal=clamp(goal*previous/separation(),message ? .24 : 1.9,Math.max(home*1.2,34));
  if(previous || e.shiftKey || e.buttons===2) {
    const unit=range/height/(previous?2:1);
    if(message) travel(-dx*unit,0,dy*unit);
    else travel(-dx*unit,dy*unit);
  } else {
    yaw-=dx*.006;
    pitch=clamp(pitch+dy*.005,-1.45,1.4);
  }
};
stage.onlostpointercapture=stage.onpointercancel=e=>{
  pointers.delete(e.pointerId);
  if(tap?.id===e.pointerId)tap=null;
};
stage.onpointerup=e=>{
  const [px,py]=scenePoint(e);
  if(tap?.id===e.pointerId && pointers.size===1 && Math.hypot(px-tap.x,py-tap.y)<=8)
    touchCore(px,py);
  tap=null;
  pointers.delete(e.pointerId);
};
stage.onwheel=e=>{
  e.preventDefault();
  if(reveal)clearSecret();
  if(!sequence) goal=clamp(goal*Math.exp(e.deltaY*(e.deltaMode ? .045 : .00145)),message ? .24 : 1.9,Math.max(home*1.2,34));
};
const viewPos=new T.Vector3();
function moveNotes(t) {
  for(const {sprite,r,angle,lift,ratio} of items) {
    const d=fx.disk.value;
    sprite.visible=d>.003;
    if(!sprite.visible)continue;
    const a=angle+t*(.044+.075/(r*r+.45))+fx.spin.value*(1.12-.24*r/12);
    sprite.position.set(r*Math.cos(a),lift,r*Math.sin(a)).multiplyScalar(d);
    sprite.material.rotation=.48*Math.sin(a)*(1-d);
    const depth=Math.max(.01,-viewPos.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse).z);
    const pixels=clamp((width<650?240:190)/depth,10,Math.min(41,width/15));
    const size=13.47*pixels*depth/(height*camera.projectionMatrix.elements[5]*.5);
    sprite.scale.set(size,size*ratio,1).multiplyScalar(Math.sqrt(d));
  }
}
const smooth=(t,start,end)=>T.MathUtils.smoothstep(t,start,end);
const reset=document.querySelector('#reset');
const gift=document.querySelector('#gift');
const openGift=document.querySelector('#openGift');
let waitingForGift=true;
for(let i=0;i<(compact.matches?38:72);i++){
  const petal=document.createElement('i');
  const size=7+Math.random()*20;
  petal.style.left=(Math.random()*110-5)+'%';
  petal.style.width=size+'px';
  petal.style.opacity=.28+Math.random()*.52;
  petal.style.filter='blur('+Math.max(0,(size-20)*.32)+'px)';
  petal.style.setProperty('--duration',(18-size*.36)+'s');
  petal.style.setProperty('--delay',-Math.random()*20+'s');
  petal.style.setProperty('--speed',(1.6+Math.random()*2.3)+'s');
  petal.style.setProperty('--drift',(Math.random()*160-80)+'px');
  gift.append(petal);
}
openGift.onclick=()=>{
  if(!waitingForGift)return;
  waitingForGift=false;
  openGift.disabled=true;
  document.body.classList.remove('waiting');
  gift.classList.add('leaving');
  gift.addEventListener('transitionend',e=>{if(e.target===gift)gift.remove();});
  startSequence(true);
  last=performance.now();
  requestAnimationFrame(render);
};
boom.onclick=()=>startSequence(false);
function startSequence(intro){
  if(sequence)return;
  clearSecret(); 
  sequence={intro,audioClock:sonidos.play(intro||message),elapsed:0,back:intro||message,range,yaw:yaw%tau,pitch,focus:focus.clone()};
  if(Math.abs(sequence.yaw)>Math.PI)sequence.yaw-=Math.sign(sequence.yaw)*tau;
  pointers.clear();
  running=true;
  sonidos.pause(false);
  boom.disabled=reset.disabled=true;
  document.body.classList.add('busy');
};
function animateSequence(dt){
  const q=sequence;
  const stamp=q.audioClock?.();
  if(dt>0) q.elapsed=stamp==null ? q.elapsed+dt : Math.max(q.elapsed,stamp);
  const t=q.elapsed;
  const center=1-smooth(t,0,1.24);
  yaw=q.yaw*center;
  pitch=q.pitch*center;
  focus.copy(q.focus).multiplyScalar(center);
  let d,spin,blast=0,form=0,gather=0,light,pulse=0;
  if(!q.back){
    const fall=smooth(t,.65,3.85);
    d=1-fall;
    spin=13.2*(Math.min(1,t/3.85)**2);
    front=smooth(t,2.9,4.35);
    blast=1-(1-clamp((t-4)/1.95,0,1))**3;
    form=smooth(t,4.68,7.72);
    pulse=smooth(t,3.92,4.28);
    light=smooth(t,3.84,4.08)*(1-smooth(t,4.08,4.97))**2;
  }else{
    const birth=smooth(t,2.95,6.3);
    d=birth;
    spin=-10*(1-birth);
    front=1-smooth(t,2.94,5.75);
    form=t<2.95?1:0;
    gather=smooth(t,q.intro?1.38:.45,2.85);
    light=.68*smooth(t,2.62,2.95)*(1-smooth(t,2.95,3.84));
  }
  const framing=T.MathUtils.lerp(galaxyHome,textHome,front);
  range=goal=T.MathUtils.lerp(framing,q.range,center);
  fx.intro.value=q.intro && t<2.95 ? 1 : 0;
  fx.disk.value=d;
  fx.spin.value=spin;
  fx.blast.value=blast;
  fx.form.value=form;
  fx.gather.value=gather;
  fx.pulse.value=pulse;
  flash.style.opacity=light;
  if(t>=(q.back?6.32:7.74)){
    message=!q.back;
    home=goal=range=message?textHome:galaxyHome;
    sequence=null;
    document.body.classList.toggle('message',message);
    document.body.classList.remove('busy');
    boom.textContent=message?'reiniciar':'BOOM';
    boom.disabled=reset.disabled=false;
    stage.setAttribute('aria-label',message?'TE AMO MUCHOTE DANA. Explora las letras en 3D.':'Galaxia de tulipanes para Dana');
  }
}
let last=performance.now();
function render(now) {
  const dt=Math.min(.08,(now-last)/1000);
  last=now;
  if(running) time.value+=dt;
  if(sequence)animateSequence(running?dt:0);
  range+=(goal-range)*(1-Math.exp(-9*dt));
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  travel((down('d','arrowright')-down('a','arrowleft'))*dt*3,
         (down('w','arrowup')-down('s','arrowdown'))*dt*3,
         message?(down('e','pageup')-down('q','pagedown'))*dt*3:0);
  frameSecret(now);
  const elevation=clamp(pitch+(1-front)*(.055+T.MathUtils.smoothstep(range,5.5,galaxyHome)*(width < height ? .71 : .43)),-1.49,1.49);
  const radial=range*Math.cos(elevation);
  camera.position.set(radial*Math.sin(yaw),range*Math.sin(elevation),radial*Math.cos(yaw)).add(focus);
  camera.lookAt(focus);
  const scale=smooth(fx.disk.value,0,.24);
  core.visible=halo.visible=scale>0;
  core.scale.setScalar(scale);
  if(scale) camera.position.clampLength(1.55*scale,Math.max(home*1.3,55));
  camera.updateMatrixWorld();
  halo.lookAt(camera.position);
  if(scale)halo.scale.setScalar(scale/Math.sqrt(1-(1.08*scale)**2/camera.position.lengthSq()));
  moveNotes(time.value);
  renderer.render(scene,camera);
  drawSecret(now);
  requestAnimationFrame(render);
}
