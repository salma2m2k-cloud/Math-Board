// see mathboard-suite.js for usage
const {chromium}=require('playwright');
const file=process.argv[2], N=+process.argv[3]||300, label=process.argv[4]||'run';
(async()=>{
 const b=await chromium.launch({args:['--js-flags=--expose-gc','--enable-precise-memory-info']});
 const ctx=await b.newContext({viewport:{width:1280,height:720}});
 const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('pageerror: '+e.message));p.on('console',m=>{if(m.type()=='error')errs.push('console: '+m.text())});
 await p.addInitScript(()=>{localStorage.setItem('mb_seen','1');localStorage.setItem('mb_lang','en')});
 await p.goto('file://'+file);await p.waitForTimeout(600);
 const res=await p.evaluate(async(N)=>{
  const out={buckets:[],long:[],frames:[]};
  new PerformanceObserver(l=>l.getEntries().forEach(e=>out.long.push(Math.round(e.duration)))).observe({entryTypes:['longtask']});
  let last=performance.now(),run=true;(function f(t){out.frames.push(t-last);last=t;if(run)requestAnimationFrame(f)})(last);
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const ev=(el,type,x,y,id=1)=>el.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'mouse',isPrimary:true,clientX:x,clientY:y,buttons:type=='pointerup'?0:1,button:0,bubbles:true,cancelable:true}));
  const bd=document.querySelector('#bd').getBoundingClientRect();
  async function stroke(i,id=1){const x0=bd.left+40+(i*37)%(bd.width-260),y0=bd.top+40+(i*53)%(bd.height-120);const el=document.elementFromPoint(x0,y0);
   let ph=Math.random()*6;const t0=performance.now();ev(el,'pointerdown',x0,y0,id);
   const tm0=performance.now();for(let k=1;k<=70;k++)ev(el,'pointermove',x0+k*2.5,y0+Math.sin(ph+k/6)*14+k*.3,id);const tm=performance.now()-tm0;
   const tu0=performance.now();ev(el,'pointerup',x0+175,y0+20,id);const tu=performance.now()-tu0;return{tm,tu}}
  document.querySelector('[data-k=pen]').click();
  const marks=[10,50,100,200,300,500,800,1000].filter(m=>m<=N);let acc=[],bk=0;
  for(let i=0;i<N;i++){const r=await stroke(i);acc.push(r);if(i+1==marks[bk]){const a=acc.slice(-10);out.buckets.push({n:i+1,moves70_ms:+(a.reduce((s,x)=>s+x.tm,0)/a.length).toFixed(2),up_ms:+(a.reduce((s,x)=>s+x.tu,0)/a.length).toFixed(2),maxUp:+Math.max(...a.map(x=>x.tu)).toFixed(1)});bk++}
   await sleep(25)}
  out.strokes=O().length;
  // wait for debounced thumbs/save to fire and measure long tasks they cause
  const before=out.long.length;await sleep(2500);out.longAfterIdle=out.long.slice(before);
  // selection drag on heavy board
  document.querySelector('[data-k=sel]').click();await sleep(50);
  const o=O()[Math.floor(O().length/2)],pt=o.pts[10],x=bd.left+pt[0],y=bd.top+pt[1];const el=document.elementFromPoint(x,y);
  ev(el,'pointerdown',x,y);const mt=[];for(let k=1;k<=60;k++){const t=performance.now();ev(el,'pointermove',x+k*3,y+k*2);mt.push(performance.now()-t);await new Promise(r=>requestAnimationFrame(r))}
  ev(el,'pointerup',x+180,y+120);out.selDrag={avgMove_ms:+(mt.reduce((a,b)=>a+b)/mt.length).toFixed(2),selected:!!(typeof sel!=="undefined"&&sel)};
  run=false;
  const fr=out.frames.slice(5).sort((a,b)=>a-b);out.frame={p50:+fr[Math.floor(fr.length*.5)].toFixed(1),p95:+fr[Math.floor(fr.length*.95)].toFixed(1),max:+fr[fr.length-1].toFixed(1)};delete out.frames;
  out.longTasks={count:out.long.length,over100:out.long.filter(d=>d>100).length,max:Math.max(0,...out.long)};delete out.long;
  out.heapMB=+(performance.memory.usedJSHeapSize/1048576).toFixed(1);
  return out},N);
 // stuck-pointer test (touch ids) after a handler exception
 const stuck=await p.evaluate(async()=>{const ev=(el,type,x,y,id)=>el.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,buttons:type=='pointerup'?0:1,bubbles:true,cancelable:true}));
  document.querySelector('[data-k=pen]').click();const el=document.elementFromPoint(300,300);const n0=O().length;
  const oldRecog=window.recog;window.recog=()=>{throw new Error('boom')};
  try{ev(el,'pointerdown',300,300,11);for(let k=1;k<20;k++)ev(el,'pointermove',300+k*5,300,11);ev(el,'pointerup',400,300,11)}catch(e){}
  window.recog=oldRecog;const n1=O().length;
  ev(el,'pointerdown',300,400,12);for(let k=1;k<20;k++)ev(el,'pointermove',300+k*5,400,12);ev(el,'pointerup',400,400,12);return{afterThrowStroke:n1-n0,nextTouchStrokeAdded:O().length-n1}});
 console.log(JSON.stringify({label,res,stuck,errs:errs.slice(0,5)},null,1));
 await b.close()})();
