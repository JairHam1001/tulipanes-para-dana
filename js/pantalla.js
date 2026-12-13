(()=>{
  const button=document.querySelector('#fullscreen');
  const hint=document.querySelector('#screenHint');
  const root=document.documentElement;
  const native=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const mobile=()=>matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
  let fallback=false, locked=false, timer;
  function notify(text){
    clearTimeout(timer);
    hint.textContent=text;
    timer=setTimeout(()=>hint.textContent='',3500);
  }
  function update(){
    const active=!!native()||fallback;
    if(!active){
      if(locked)screen.orientation?.unlock?.();
      locked=false;
      hint.textContent='';
    }
    document.body.classList.toggle('immersive',fallback);
    layout();
    button.setAttribute('aria-pressed',String(active));
    button.title=active?'Salir de pantalla completa':'Pantalla completa';
    button.setAttribute('aria-label',button.title);
  }
  function layout(){
    const active=!!native()||fallback;
    const rotate=active && innerWidth<innerHeight && (mobile() || innerWidth<650);
    document.body.classList.toggle('turn',rotate);
    document.body.classList.toggle('wide',active && (rotate || innerHeight<=550));
  }
  button.onclick=async()=>{
    button.disabled=true;
    try{
      if(fallback){ fallback=false; return; }
      if(native()){
        await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
        return;
      }
      const enter=root.requestFullscreen||root.webkitRequestFullscreen;
      try{
        if(!enter)throw new Error();
        await enter.call(root,{navigationUI:'hide'});
      }catch{
        fallback=true;
        notify('Vista horizontal ampliada');
      }
      if(native() && mobile() && screen.orientation?.lock){
        try{
          await screen.orientation.lock('landscape');
          locked=true;
        }catch{ locked=false; }
      }

    }catch{notify('Usa el control del navegador para salir.');}
    finally{button.disabled=false;update();}
  };
  document.addEventListener('fullscreenchange',update);
  document.addEventListener('webkitfullscreenchange',update);
  window.addEventListener('resize',layout);
})();