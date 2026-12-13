(function (scope) {
  'use strict';
  const routes=[
    {name:'Berry Pass',level:'Easy',goal:26,food:4,weather:[3,2,4,3,5,3,4]},
    {name:'Copper Ridge',level:'Tricky',goal:30,food:3,weather:[3,4,3,5,4,5,5]},
    {name:'Frost Peak',level:'Expert',goal:33,food:2,weather:[4,5,3,5,6,5,6]}
  ];
  const weather=['','','Sunny','Breezy','Rainy','Snowy','Blizzard'];
  const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  const validSeed=n=>Number.isInteger(n)&&n>0&&n<=0xffffffff;
  const validRoute=n=>Number.isInteger(n)&&!!routes[n];
  const validSlot=n=>Number.isInteger(n)&&n>=0&&n<=2;
  const validOrder=a=>Array.isArray(a)&&a.length===3&&[0,1,2].every(i=>validSlot(a[i]))&&new Set(a).size===3;
  const maxFood=8, maxEnergy=6, meal=3;
  function begin(route,seed) {
    if(!validRoute(route)||!validSeed(seed)) throw new RangeError('Unknown trail or seed');
    return {route,seed,day:1,distance:0,energy:maxEnergy,food:routes[route].food,
      order:[0,1,2],reroll:-1,status:'play',history:[]};
  }
  // The fourth throw is reserved for today's optional reroll. Future days
  // stay identical on a retry even if the player spends a different snack.
  function hand(seed,day) {
    let n=seed^Math.imul(day,0x9e3779b9);
    return Array.from({length:4},()=>{
      n|=0; n=n+0x6d2b79f5|0;
      let x=Math.imul(n^(n>>>15),n|1);
      x^=x+Math.imul(x^(x>>>7),x|61);
      return 1+Math.floor(((x^(x>>>14))>>>0)*6/4294967296);
    });
  }
  function dice(s) {
    const d=hand(s.seed,s.day);
    return s.order.map(id=>d[id===s.reroll?3:id]);
  }
  function swap(s,a,b) {
    if(s.status!=='play'||!validSlot(a)||!validSlot(b)) return s;
    const order=s.order.slice();
    [order[a],order[b]]=[order[b],order[a]];
    return {...s,order};
  }
  function reroll(s,slot) {
    if(s.status!=='play'||s.food<1||s.reroll!==-1||!validSlot(slot)) return s;
    return {...s,food:s.food-1,reroll:s.order[slot]};
  }
  function project(s) {
    const route=routes[s.route], need=route.weather[s.day-1];
    const [hike,forage,shelter]=dice(s);
    const distance=Math.min(route.goal,s.distance+hike);
    const summit=distance===route.goal;
    const shortage=summit?0:Math.max(0,meal-forage-s.food);
    const food=summit?s.food:Math.max(0,Math.min(maxFood,s.food+forage-meal));
    const cold=summit?0:Math.max(0,need-shelter);
    const rest=!summit&&!shortage&&shelter>=need+2&&s.energy<maxEnergy?1:0;
    const energy=Math.max(0,s.energy+rest-cold-shortage);
    const status=summit?'won':!energy?'tired':s.day===7?'late':'play';
    return {distance,food,energy,need,shortage,cold,rest,status};
  }
  function endDay(s) {
    if(s.status!=='play') return s;
    const {distance,energy,food,status}=project(s);
    return {...s,distance,energy,food,status,day:s.day+(status==='play'?1:0),
      order:[0,1,2],reroll:-1,history:s.history.concat([{order:s.order.slice(),reroll:s.reroll}])};
  }
  function applyPlan(s,plan) {
    if(!validOrder(plan?.order)||!(plan.reroll===-1||validSlot(plan.reroll)&&s.food>=1)) return null;
    return {...s,order:plan.order.slice(),reroll:plan.reroll,food:s.food-(plan.reroll!==-1?1:0)};
  }
  function restore(data) {
    if(!validRoute(data?.route)||!validSeed(data.seed)||!Array.isArray(data.history)||data.history.length>7) return null;
    let s=begin(data.route,data.seed);
    for(const plan of data.history) {
      if(s.status!=='play') return null;
      const ready=applyPlan(s,plan);
      if(!ready) return null;
      s=endDay(ready);
    }
    if(s.status!=='play') return s;
    return applyPlan(s,data);
  }
  // Search only the six assignments of a day, without paying for rerolls.
  // A branch with no chance of covering the remaining miles is pruned.
  function solution(route,seed) {
    const failed=new Set(),goal=routes[route].goal;
    const hands=Array.from({length:7},(_,i)=>hand(seed,i+1).slice(0,3));
    const remaining=hands.map((_,i)=>hands.slice(i).reduce((a,d)=>a+Math.max(...d),0));
    const choices=hands.map(d=>orders.slice().sort((a,b)=>d[b[0]]-d[a[0]]));
    function visit(s) {
      if(s.status==='won') return [];
      if(s.status!=='play'||s.distance+remaining[s.day-1]<goal) return null;
      const key=[s.day,s.distance,s.food,s.energy].join(',');
      if(failed.has(key)) return null;
      for(const order of choices[s.day-1]) {
        const path=visit(endDay({...s,order}));
        if(path) return [order.slice(),...path];
      }
      failed.add(key);
      return null;
    }
    return visit(begin(route,seed));
  }
  function expedition(route,seed) {
    let n=seed>>>0||1;
    for(let i=0;i<100;i++) {
      if(solution(route,n)) return begin(route,n);
      n=(Math.imul(1664525,n)+1013904223)>>>0||1;
    }
    // A known playable roll in the unlikely event of a long dry streak.
    return begin(route,7);
  }
  const api={routes,weather,maxFood,maxEnergy,meal,begin,hand,dice,swap,reroll,project,endDay,restore,solution,expedition};
  scope.Trail=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
