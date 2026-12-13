(() => {
  'use strict';
  const G=Trail, $=id=>document.getElementById(id), modal=$('modal');
  const slots=[...document.querySelectorAll('.slot')];
  const names=['Hike','Forage','Shelter'], key='summit-snacks.v1';
  const icons={
    boot:'<path d="M10 5h13l1 13c4 5 13 4 13 11v4H4V22l5-7Z" fill="#f3a34c"/><path fill="#936246" d="M4 29h33v6H24v-2h-9v2H4Z"/><path d="M7 9h17V4H7Z" fill="#fff2c7"/><path d="m19 13 6-1m-5 6 6-1m-3 5 5-2"/>',
    berry:'<path d="M20 12C13 10 3 14 6 23c2 7 11 15 14 15s13-9 14-16c2-7-5-12-14-10Z" fill="#f55e46"/><path d="M20 12Q13 2 6 7l7 6-7 5 12-2 3 6 3-7 10 2-6-6 6-6q-7-2-14 7Z" fill="#7dc365"/><path d="m19 10 3-7"/><path d="M12 22h1m4 6h1m8-5h1m-5 7h1" stroke="#ffed9c" stroke-width="3"/>',
    heart:'<path d="M20 36Q2 24 2 14C2 3 15 2 20 10 25 2 38 3 38 14q0 10-18 22Z" fill="#ff7656"/><path d="M8 15q0-5 5-5" stroke="#fff4bb" stroke-width="3"/>',
    2:'<circle cx="20" cy="20" r="10" fill="#ffbc42"/><path d="M20 2v4m0 28v4M2 20h4m28 0h4M7 7l3 3m20 20 3 3M7 33l3-3m20-20 3-3"/>',
    3:'<path d="M3 15h18a5 5 0 1 0-5-5M6 21h25a5 5 0 1 0-5-5M3 27h17a5 5 0 1 1-5 5" stroke-width="3.4" stroke="#276f7c"/>',
    4:'<path fill="#9cd7e7" d="M9 23a7 7 0 0 1 0-14q6-12 17-2 14-2 11 11-1 5-9 5Z"/><path d="m11 28-3 6m13-6-3 8m13-8-3 6" stroke="#278bb7" stroke-width="4"/>',
    5:'<path d="M20 2v36M4 11l32 18M4 29l32-18M15 6l5 4 5-4M15 34l5-4 5 4M5 17l6-2-1-6m20 22-1-6 6-2M5 23l6 2-1 6m20-22-1 6 6 2" stroke="#347493" stroke-width="3"/>',
    6:'<path fill="#889db9" d="M9 19a6 6 0 0 1 0-12q6-10 17-2 13-2 11 9-1 5-9 5Z"/><path d="M21 22v16m-7-12 14 8m-14 0 14-8M5 26h4m21 9h6" stroke="#44759c" stroke-width="3"/>'
  };
  const icon=name=>'<svg viewBox="0 0 40 40" aria-hidden="true" stroke="#213d31" stroke-width="2.3" fill="none" stroke-linejoin="round" stroke-linecap="round">'+icons[name]+'</svg>';
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
  let saved;
  try { saved=JSON.parse(localStorage.getItem(key)); } catch {}
  let state=G.restore(saved?.run)||G.begin(0,142);
  const records=G.routes.map((_,i)=>{
    const n=saved?.records?.[i];
    return Number.isInteger(n)&&n>=Math.ceil(G.routes[i].goal/6)&&n<=7?n:0;
  });
  let sound=saved?.sound!==false, audio, selected=-1, picking=false, drag=null, animation;
  function save(){
    const {route,seed,history,order,reroll}=state;
    try { localStorage.setItem(key,JSON.stringify({run:{route,seed,history,order,reroll},sound,records})); } catch {}
  }
  function note(hz,del=0){
    if(!sound||!window.AudioContext)return;
    try{
      audio ||= new AudioContext();
      if(audio.state==='suspended')audio.resume();
      const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+del;
      osc.frequency.value=hz;osc.type='triangle';
      gain.gain.setValueAtTime(.09,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.26);
      osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.27);
    }catch{}
  }
  const trail=$('path'), length=trail.getTotalLength();
  function locate(fraction) {
    const p=trail.getPointAtLength(fraction*length);
    $('scout').setAttribute('transform','translate('+p.x+' '+p.y+')');
    $('hiked').setAttribute('stroke-dasharray',fraction*length+' '+length);
  }
  function journey(previous){
    const goal=G.routes[state.route].goal;
    const end=state.distance/goal, start=previous/goal;
    let markers='';
    for(let d=5;d<goal-1;d+=5) {
      const p=trail.getPointAtLength(d*length/goal);
      markers+='<circle r="10" stroke="#254939" stroke-width="4.2" fill="'+(d<=state.distance?'#65c88a':'#ffec99')+'" cx="'+p.x+'" cy="'+p.y+'"/>';
    }
    $('posts').innerHTML=markers;
    $('map').setAttribute('aria-label',state.distance+' of '+goal+' miles hiked.');
    cancelAnimationFrame(animation);
    if(end===start||matchMedia('(prefers-reduced-motion: reduce)').matches) return locate(end);
    const now=performance.now();
    function move(ms){
      const t=Math.min(1,Math.max(0,(ms-now)/540));
      locate(start+(end-start)*(1-(1-t)**2));
      if(t<1)animation=requestAnimationFrame(move);
    }
    animation=requestAnimationFrame(move);
  }
  const pips=[[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
  const signed=n=>n>0?'+'+n:n<0?'−'+(-n):'0';
  function effect(i,n,unit,override){
    const badge=slots[i].querySelector('.effect');
    badge.className='effect '+(n<0?'loss':n?'':'zero');
    badge.innerHTML=override||signed(n)+(unit==='mi'?' mi':icon(unit));
  }
  function render(previous=state.distance) {
    const s=state,route=G.routes[s.route], over=s.status!=='play',p=G.project(s);
    const summit=p.status==='won',dice=G.dice(s);
    $('route').textContent=route.name;
    $('miles').textContent=s.distance+' / '+route.goal+' mi';
    $('energy').textContent=s.energy+' / '+G.maxEnergy;
    $('food').textContent=s.food+' / '+G.maxFood;
    $('day').textContent=s.day;
    $('weather').innerHTML=icon(p.need)+G.weather[p.need];
    $('forecast').innerHTML=route.weather.map((v,i)=>{
      const label='Day '+(i+1)+' · '+G.weather[v]+' · Shelter '+v;
      return '<button class="forecast '+(i===s.day-1?'today':i<s.day-1?'past':'')+'" data-day="'+i+'" aria-label="'+label+'" title="'+label+'">'+icon(v)+v+'</button>';
    }).join('');
    $('trail-note').textContent=(route.goal-s.distance)+' mi to summit';
    $('meal-note').textContent=summit?'No dinner needed':p.shortage?'Missing '+p.shortage+(p.shortage===1?' snack':' snacks'):'Eat 3 snacks tonight';
    $('camp-note').textContent=summit?'No camp needed':'Need '+p.need+' for shelter';
    effect(0,p.distance-s.distance,'mi',summit?'Summit':null);
    effect(1,p.food-s.food,'berry',summit?'Skip':null);
    effect(2,p.energy-s.energy,'heart',summit?'Skip':p.energy===s.energy?'Safe':null);
    const labels=['miles','snacks','energy'];
    slots.forEach((el,i)=>{
      el.setAttribute('aria-pressed',i===selected);
      el.setAttribute('aria-label',names[i]+', die '+dice[i]+', '+el.querySelector('small').textContent+', '+el.querySelector('.effect').textContent+' '+labels[i]);
      el.disabled=over;
      el.querySelector('.die').innerHTML=pips[dice[i]].map(n=>'<i style="grid-area:'+Math.ceil(n/3)+'/'+((n-1)%3+1)+'"></i>').join('');
    });
    const unavailable=s.reroll!==-1||s.food===0;
    $('reroll').disabled=over||unavailable;
    $('reroll').innerHTML=picking?'Cancel':s.reroll!==-1?'Rerolled':!s.food?'No snacks':'Reroll · 1 '+icon('berry');
    $('reroll').setAttribute('aria-label',picking?'Cancel reroll':'Reroll one die for one snack');
    $('hint').textContent=over?'Your expedition has ended.':picking?'Choose a die to reroll for one snack.':selected>=0?'Pick a second die to swap with '+names[selected]+'.':p.status==='tired'?'No energy left tonight. Try swapping dice.':summit?'Reach the summit before nightfall!':p.shortage?'Energy loss includes missing snacks.':'Tap two dice to swap them.';
    $('next').innerHTML=over?'Results':(summit?'Finish':'End day')+' <span>→</span>';
    journey(previous);
    save();
  }
  function resetSelection(){selected=-1;picking=false;}
  function shake(els) {
    for(const row of els) {
      const die=row.querySelector('.die');
      die.classList.remove('roll');void die.offsetWidth;die.classList.add('roll');
    }
  }
  function exchange(i,j){
    state=G.swap(state,i,j);resetSelection();render();shake([slots[i],slots[j]]);
    note(350);note(510,.08);
  }
  function reroll(i) {
    const next=G.reroll(state,i);
    if(next===state)return;
    state=next;resetSelection();render();shake([slots[i]]);
    note(420);note(300,.065);note(570,.135);
  }
  function select(i){
    if(state.status!=='play')return;
    if(picking)return reroll(i);
    if(selected>=0&&selected!==i)return exchange(selected,i);
    selected=selected===i?-1:i;render();note(392);
  }
  slots.forEach((row,i)=>{
    row.onclick=()=>select(i);
    const die=row.querySelector('.die');
    die.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||picking||state.status!=='play')return;
      die.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    die.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const x=e.clientX-drag.x,y=e.clientY-drag.y;
      if(Math.hypot(x,y)<6&&!drag.moved)return;
      drag.moved=true;
      row.style.zIndex=2;die.style.cssText='pointer-events:none;transition:none;transform:translate('+x+'px,'+y+'px) rotate(-9deg)';
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.slot');
      slots.forEach(el=>el.classList.toggle('drop',el===target&&el!==row));
    };
    function cleanup(e) {
      if(!drag||e.pointerId!==drag.id)return;
      const target=slots.findIndex(el=>el.classList.contains('drop'));
      if(drag.moved) {
        // Captured pointers can emit a synthetic click on the source after dropping.
        const cancel=event=>{event.preventDefault();event.stopPropagation();};
        row.addEventListener('click',cancel,{capture:true,once:true});
        setTimeout(()=>row.removeEventListener('click',cancel,true),0);
      }
      drag=null;
      die.style.cssText='';row.style.zIndex='';
      slots.forEach(el=>el.classList.remove('drop'));
      if(e.type==='pointerup'&&target>=0)exchange(i,target);
    }
    die.onpointerup=die.onlostpointercapture=die.onpointercancel=cleanup;
  });
  $('reroll').onclick=()=>{
    if(selected>=0)return reroll(selected);
    picking=!picking;render();
  };
  function show(title,content){
    $('title').textContent=title;$('content').innerHTML=content;
    if(!modal.open)modal.showModal();
  }
  function start(route,seed) {
    state=seed?G.begin(route,seed):G.expedition(route,crypto.getRandomValues(new Uint32Array(1))[0]);
    modal.close();resetSelection();render();shake(slots);note(523);
  }
  function routes() {
    show('Choose a trail','<p>Starting a trail replaces this hike. Your best times stay saved.</p>'+
      G.routes.map((r,i)=>'<button class="trail" data-route="'+i+'"><strong>'+r.name+'</strong><small>'+r.level+' · '+r.goal+' mi · '+r.food+' snacks'+(records[i]?' · Best '+records[i]+' days':'')+'</small></button>').join('')+
      '<button class="secondary" id="retry">Retry these rolls</button>');
    document.querySelectorAll('.trail').forEach((el,i)=>el.onclick=()=>start(i));
    $('retry').onclick=()=>start(state.route,state.seed);
  }
  function results() {
    const s=state,win=s.status==='won',route=G.routes[s.route];
    show(win?'Summit reached!':s.status==='late'?'Night has fallen':'Time to rest',
      '<img class="result" src="scout.svg" alt=""><p><b>'+route.name+' · '+s.distance+' / '+route.goal+' miles · Day '+s.day+'</b></p><p>'+
      (win?'You made it with '+s.energy+' energy left. Your best time on this trail is '+records[s.route]+' days.':s.status==='tired'?'You ran out of energy. Try covering the weather number before a storm.':'The summit was '+(route.goal-s.distance)+' miles away. Give a bigger die to Hike when the weather is mild.')+
      '</p><button class="primary" id="again">'+(win?'New rolls':'Retry these rolls')+'</button><button class="secondary" id="choose">Choose a trail</button>');
    $('again').onclick=()=>start(s.route,win?undefined:s.seed);
    $('choose').onclick=routes;
  }
  function advance() {
    if(state.status!=='play')return results();
    const prev=state.distance;
    state=G.endDay(state);
    resetSelection();
    if(state.status==='won')records[state.route]=Math.min(records[state.route]||8,state.day);
    render(prev);
    if(state.status==='play'){shake(slots);note(392);note(494,.085);}
    else{
      (state.status==='won'?[392,494,587,784]:[392,329,261]).forEach((v,i)=>note(v,i*.115));
      results();
    }
  }
  function forecast(i){
    const need=G.routes[state.route].weather[i];
    show('Day '+(i+1)+' · '+G.weather[need],'<p>Put a <b>'+need+' or higher</b> in Shelter for a safe night. Each point below '+need+' costs one energy.</p><p>'+
      (need<=4?'A shelter roll of '+(need+2)+' or more restores one energy if you have enough food.':'This storm is too strong to recover energy.')+
      '</p><p>The row shows the weather for all seven days. Today is highlighted in gold.</p><button class="primary" id="back">Back to the trail</button>');
    $('back').onclick=()=>modal.close();
  }
  $('weather').onclick=()=>forecast(state.day-1);
  $('forecast').onclick=e=>{const el=e.target.closest('[data-day]');if(el)forecast(+el.dataset.day);};
  $('next').onclick=advance;
  $('trails').onclick=routes;
  $('close').onclick=()=>modal.close();
  $('help').onclick=()=>{
    show('How to play','<p>Reach the summit within <b>seven days</b>. Swap two dice by tapping their rows, or drag one die onto another. End the day when you’re ready.</p>'+
    '<p><b>Hike</b> one mile per pip. Reach the summit and skip all nightly costs.</p><p><b>Forage</b> one snack per pip, then eat three. Each missing snack costs one energy. Carry up to eight snacks.</p>'+
    '<p><b>Shelter</b> against the weather number. Each point short costs one energy. Beat it by two or more with a full meal to regain one energy, up to six. Zero ends your hike.</p>'+
    '<p>Spend one snack to <b>reroll</b> a single die once per day. The roll can stay the same. Every hike has a winning route without rerolls.</p>'+
    '<p><b>Keys</b> · 1, 2, 3 select dice · R rerolls · Enter ends the day · Esc cancels selection.</p><button class="primary" id="back">Back to the trail</button>');
    $('back').onclick=()=>modal.close();
  };
  function volume(){
    $('sound').setAttribute('aria-pressed',sound);
    $('waves').setAttribute('d',sound?'M17 8q3 4 0 8m3-11q5 7 0 14':'M17 9l5 6m0-6-5 6');
  }
  $('sound').onclick=()=>{sound=!sound;volume();save();note(660);};
  document.addEventListener('keydown',e=>{
    if(modal.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat||drag)return;
    if(['1','2','3'].includes(e.key)){document.activeElement.blur();select(+e.key-1);}
    if(e.key.toLowerCase()==='r'){document.activeElement.blur();$('reroll').click();}
    if(e.key==='Escape'){resetSelection();render();}
    if(e.key==='Enter'&&!e.target.closest('button,a')){e.preventDefault();advance();}
  });
  volume();render();
  if(state.status!=='play')results();
})();
