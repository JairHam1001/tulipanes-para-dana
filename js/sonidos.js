// La pista se reproduce independientemente del reloj de las animaciones.
(()=>{
  const music=document.querySelector('#music');
  const control=document.querySelector('#pause');
  music.volume=.32;
  function update(){
    const label=music.paused?'Reproducir música':'Pausar música';
    control.textContent=music.paused?'▶':'Ⅱ';
    control.title=label;
    control.setAttribute('aria-label',label);
  }
  function start(){
    music.play().catch(()=>{control.hidden=false;update();});
  }
  music.addEventListener('playing',()=>{control.hidden=false;update();});
  music.addEventListener('pause',update);
  control.onclick=()=>music.paused?start():music.pause();
  document.querySelector('#openGift').addEventListener('click',start,{once:true});
})();
// Síntesis local. El reloj de audio guía también los destellos y las órbitas.
const sonidos=(()=>{

  let ctx, master, noise, paused=false;
  function sync(){
    if(!ctx)return;
    const action=paused||document.hidden?'suspend':'resume';
    ctx[action]().catch(()=>{});
  }
  document.addEventListener('visibilitychange',sync);
  function init(){
    if(ctx)return;
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    master=ctx.createGain();
    master.gain.value=.65;
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-13;
    limiter.ratio.value=5;
    master.connect(limiter).connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  function play(back){
    try{
      init();
      paused=false;
      sync();
      const start=ctx.currentTime+.035;
      function layer(offset,duration,from,to,level,attack,pan=0,wind=false){
        const at=start+offset, end=at+duration;
        const source=wind?ctx.createBufferSource():ctx.createOscillator();
        let node=source;
        if(wind){
          source.buffer=noise;
          node=ctx.createBiquadFilter();
          node.type='bandpass';
          node.Q.value=.8;
          source.connect(node);
        }
        node.frequency.setValueAtTime(from,at);
        node.frequency.exponentialRampToValueAtTime(to,end);
        const env=ctx.createGain();
        env.gain.setValueAtTime(0,at);
        env.gain.linearRampToValueAtTime(level,at+attack);
        env.gain.exponentialRampToValueAtTime(.0001,end);
        node.connect(env);
        if(ctx.createStereoPanner){
          const stereo=ctx.createStereoPanner();
          stereo.pan.setValueAtTime(pan,at);
          stereo.pan.linearRampToValueAtTime(wind?-pan:pan*.5,end);
          env.connect(stereo).connect(master);
        }else env.connect(master);
        source.start(at);
        source.stop(end+.01);
      }
      function chime(at,hz,volume,pan){
        layer(at,2.2,hz,hz,volume,.028,pan);
        layer(at,1.2,hz*2.01,hz*2,volume*.23,.009,pan);
        layer(at+.24,1.8,hz,hz,volume*.21,.06,-pan);
      }
      const hit=back?2.95:4;
      // Aire en espiral y un acorde que crece hasta la absorción.
      layer(0,hit-.09,160,back?1450:2400,.32,hit-.55,-.75,true);
      layer(.08,hit-.14,back?330:110,back?110:55,.165,hit-.59);
      layer(.3,hit-.42,220,440,.062,hit-.82,.4);
      for(let i=0;i<5;i++){
        const fraction=1-(1-i/5)**1.55;
        layer(.04+fraction*(hit-.48),.62,1700,260,.08+.023*i,.17,i%2 ? .8:-.8,true);
      }
      // Impacto con cuerpo grave y una cola de aire, más suave al volver.
      const power=back ? .48:1;
      layer(hit,1.75,155,36,.57*power,.013);
      layer(hit,1.12,285,72,.21*power,.008);
      layer(hit,2.55,3100,100,.69*power,.021,.28,true);
      layer(hit+.06,2.75,710,85,.52*power,.11,-.48,true);
      const notes=back?[880,659.25,554.37,440,329.63,220]:[329.63,440,554.37,659.25,880,1108.73];
      notes.forEach((hz,i)=>chime(hit+.22+i*.46,hz,.112,(i%2 ? .52:-.52)));
      for(const hz of [220,329.63,440])layer(hit+1.2,3.6,hz,hz,.063,1.58);
      chime(hit+3.03,back?440:1318.51,.072,0);
      return ()=>ctx.state==='running'?Math.max(0,ctx.currentTime-start):null;
    }catch(error){
      console.warn('Audio no disponible',error);
      return null;
    }
  }
  return {play,pause(value){paused=value;sync();}};
})();