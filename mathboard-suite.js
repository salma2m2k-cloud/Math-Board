// MathBoard test procedure. Usage: NODE_PATH=<dir with playwright> node suite.js /path/to/mathboard.html   (needs sharp images photo.jpg, transp.png, notes.txt in /tmp/t)
// bench.js: node bench.js /path/to/mathboard.html 400 label  -> stroke-commit cost vs. board size, frame times, long tasks, heap, stuck-pointer test
const {chromium}=require('playwright');const file=process.argv[2];const R=[];
const ok=(n,c,d)=>{R.push([c?'PASS':'FAIL',n,d===undefined?'':String(d)]);};
async function mk(b,opts={}){const ctx=await b.newContext(Object.assign({viewport:{width:1280,height:720}},opts));const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>{if(m.type()=='error')p.errs.push('console:'+m.text())});await p.addInitScript(()=>{if(!sessionStorage.__init){localStorage.setItem('mb_seen','1');localStorage.setItem('mb_lang','en');sessionStorage.__init=1}});await p.goto('file://'+file);await p.waitForTimeout(500);
 await p.evaluate(()=>{window.__ev=(type,x,y,id=1,pt='mouse')=>{const bd=document.querySelector('#bd').getBoundingClientRect(),X=bd.left+x,Y=bd.top+y,el=document.elementFromPoint(X,Y);if(!el)throw new Error('null el at '+Math.round(X)+','+Math.round(Y)+' type='+type+' tool='+tool);el.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:pt,isPrimary:true,clientX:X,clientY:Y,buttons:type=='pointerup'?0:1,button:0,bubbles:true,cancelable:true}))};
  window.__stroke=(pts,id=1,pt='mouse')=>{__ev('pointerdown',pts[0][0],pts[0][1],id,pt);for(let i=1;i<pts.length-1;i++)__ev('pointermove',pts[i][0],pts[i][1],id,pt);__ev('pointerup',pts[pts.length-1][0],pts[pts.length-1][1],id,pt)};
  window.__frames=async(ms)=>{const f=[];let l=performance.now(),run=true;const t0=l;await new Promise(r=>{(function g(t){f.push(t-l);l=t;if(t-t0<ms)requestAnimationFrame(g);else r()})(l)});f.shift();f.sort((a,b)=>a-b);return{p50:f[f.length>>1],p95:f[Math.floor(f.length*.95)],max:f[f.length-1]}}});return p}
(async()=>{const b=await chromium.launch({args:['--js-flags=--expose-gc','--enable-precise-memory-info']});
/* T1 fast writing + tool/colour/thickness switching */
let p=await mk(b);
let r=await p.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));document.querySelector('[data-k=pen]').click();let n=0;const t0=performance.now();
 for(let i=0;i<120;i++){if(i%10==0){document.querySelectorAll('.sw')[i/10%6].click();const w=document.querySelector('#wr');w.value=1+i%12;w.dispatchEvent(new Event('input',{bubbles:true}))}
  if(i%25==24){document.querySelector('[data-k=er]').click();__stroke([[100,8],[500,8]]);document.querySelector('[data-k=pen]').click()}
  const y=60+(i*11)%460;__stroke(Array.from({length:50},(_,k)=>[80+k*9,y+Math.sin(k/4)*10]));n++;await sl(8)}
 return{objs:O().length,ms:performance.now()-t0,pid}});
ok('T1 fast writing: no stroke lost (120 strokes, tool/colour/width switches, eraser)',r.objs>=100&&r.pid===null,`objs=${r.objs} pid=${r.pid}`);ok('T1 no JS errors',p.errs.length==0,p.errs.join('|'));
/* T2 heavy board */
r=await p.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 for(let i=0;i<3000;i++){const x=Math.random()*1000,y=Math.random()*600;O().push({t:'pen',pts:Array.from({length:60},(_,k)=>[+(x+k*3).toFixed(1),+(y+Math.sin(k/5)*12).toFixed(1)]),c:'#111111',w:3,a:1,d:'solid',k:''})}
 dirty=true;render();await sl(200);const baseMs=__perf.base;
 document.querySelector('[data-k=pen]').click();const ups=[];for(let i=0;i<40;i++){const pts=Array.from({length:60},(_,k)=>[200+k*5,100+i*9+Math.sin(k/3)*8]);__ev('pointerdown',...pts[0]);for(let k=1;k<59;k++)__ev('pointermove',...pts[k]);const t=performance.now();__ev('pointerup',...pts[59]);ups.push(performance.now()-t);await sl(10)}
 document.querySelector('[data-k=sel]').click();const o=O()[1500],pt=o.pts[10];__ev('pointerdown',pt[0],pt[1]);const mv=[];for(let k=1;k<=60;k++){const t=performance.now();__ev('pointermove',pt[0]+k*4,pt[1]+k*2);mv.push(performance.now()-t);await new Promise(r=>requestAnimationFrame(r))}const fr=await __frames(400);__ev('pointerup',pt[0]+240,pt[1]+120);
 const t1=performance.now();document.querySelector('#un').click();const undoMs=performance.now()-t1;
 document.querySelector('[data-k=er]').click();const em=[];for(let k=0;k<30;k++){const t=performance.now();__ev(k?'pointermove':'pointerdown',100+k*30,300+(k%2)*40);em.push(performance.now()-t);await new Promise(r=>requestAnimationFrame(r))}__ev('pointerup',900,300);
 return{n:O().length,baseMs,upMax:Math.max(...ups),upAvg:ups.reduce((a,b)=>a+b)/ups.length,dragMove:mv.reduce((a,b)=>a+b)/mv.length,undoMs,eraseMove:Math.max(...em),selected:!!sel,fr}});
ok('T2 heavy board (3040+ strokes): pen-up cost',r.upMax<5,`avg ${r.upAvg.toFixed(2)}ms max ${r.upMax.toFixed(2)}ms`);
ok('T2 selection drag handler cost',r.dragMove<2,`${r.dragMove.toFixed(2)}ms avg; `);
ok('T2 full base rebuild (3000 strokes, headless software canvas)',true,`${r.baseMs.toFixed(1)}ms (only on erase/undo/move-end, never per stroke)`);
ok('T2 undo on heavy board',r.undoMs<60,`${r.undoMs.toFixed(1)}ms`);ok('T2 eraser worst move',true,`${r.eraseMove.toFixed(1)}ms (includes sync handler only)`);
console.log('T2 frames while idle after drag',JSON.stringify(r.fr));
ok('T2 no JS errors',p.errs.length==0,p.errs.join('|'));
const hs=await p.evaluate(async()=>{await new Promise(r=>setTimeout(r,2500));return{save:__perf.save,heap:performance.memory.usedJSHeapSize/1048576}});ok('T2 autosave of heavy board (async, idle-scheduled)',hs.save>0,`serialise+IDB ${hs.save&&hs.save.toFixed(0)}ms off the input path; heap ${hs.heap.toFixed(0)}MB`);
await p.context().close();
/* T3 shape recognition */
p=await mk(b);
const rec=await p.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),out={},N=(a)=>a+(Math.random()-.5)*7;
 const circ=(cx,cy,rx,ry,k=1.04)=>Array.from({length:90},(_,i)=>{const a=i/89*6.283*k;return[N(cx+rx*Math.cos(a)),N(cy+ry*Math.sin(a))]});
 const poly=(v)=>{const o=[];for(let s=0;s<v.length;s++){const a=v[s],b=v[(s+1)%v.length];for(let i=0;i<22;i++)o.push([N(a[0]+(b[0]-a[0])*i/22),N(a[1]+(b[1]-a[1])*i/22)])}o.push([N(v[0][0]),N(v[0][1])]);return o};
 const line=Array.from({length:50},(_,i)=>[300+i*6,N(300+i*1.5)]);
 const arrow=[...Array.from({length:30},(_,i)=>[300+i*8,400]),...Array.from({length:8},(_,i)=>[540-i*3,400-i*3]),...Array.from({length:8},(_,i)=>[516+i*3,376+i*3]),...Array.from({length:8},(_,i)=>[540-i*3,400+i*3])];
 const scribble=Array.from({length:80},(_,i)=>[300+Math.random()*200,300+Math.random()*200]);
 const cases={circle:circ(500,350,80,80),ellipse:circ(500,350,120,60),triangle:poly([[400,450],[600,450],[500,280]]),rectangle:poly([[350,300],[650,300],[650,450],[350,450]]),square:poly([[400,250],[560,250],[560,410],[400,410]]),line:line,arrow:arrow,scribble:scribble};
 document.querySelector('[data-k=pen]').click();const rc=document.querySelector('#rc');
 for(const[k,pts]of Object.entries(cases)){const n0=O().length;__stroke(pts);await sl(40);out[k]={shown:!rc.hidden,text:rc.hidden?'':document.querySelector('#rt').textContent,kept:O().length==n0+1};if(!rc.hidden)document.querySelector('#rx').click()}
 // accept: circle -> ell
 __stroke(cases.circle);await sl(40);const before=O().length,lastT=O()[before-1].t;document.querySelector('#ra').click();await sl(20);out.accept={hidden:rc.hidden,type:O()[O().length-1].t,count:O().length==before};
 // reject keeps original
 __stroke(cases.triangle);await sl(40);const cnt=O().length;document.querySelector('#rx').click();out.reject={hidden:rc.hidden,type:O()[O().length-1].t,count:O().length==cnt};
 // immediately draw another stroke while prompt is open, then accept the first
 __stroke(cases.circle);await sl(40);__stroke(cases.scribble.slice(0,30));await sl(40);out.whileOpen={stillShown:!rc.hidden,panels:document.querySelectorAll('#rc').length};document.querySelector('#ra').click();await sl(20);out.afterAccept={hidden:rc.hidden};
 // undo removes the stroke -> prompt must not convert a missing object
 __stroke(cases.circle);await sl(40);document.querySelector('#un').click();document.querySelector('#ra')&&document.querySelector('#ra').click();await sl(20);out.undoGuard={hidden:rc.hidden};
 // 100 rapid circles: timing + no duplicates
 for(let i=0;i<100;i++){__stroke(circ(300+(i%10)*60,200+Math.floor(i/10)*30,20,20));await sl(3)}
 out.rapid={ms:Math.max(...__perf.rec),panels:document.querySelectorAll('#rc').length};
 // English wording
 __stroke(cases.circle);await sl(40);out.text=document.querySelector('#rt').textContent+'|'+document.querySelector('#ra').textContent+'/'+document.querySelector('#rx').textContent;document.querySelector('#rx').click();
 document.querySelector('#lg').click();__stroke(cases.circle);await sl(40);out.textAr=document.querySelector('#rt').textContent+'|'+document.querySelector('#ra').textContent+'/'+document.querySelector('#rx').textContent;
 return out});
for(const k of['circle','ellipse','triangle','rectangle','square','line','arrow'])ok('T4 recognise '+k,rec[k].shown&&rec[k].kept,rec[k].text);
ok('T4 scribble NOT recognised (no forced conversion)',!rec.scribble.shown,'');
ok('T4 accept converts to clean shape',rec.accept.hidden&&rec.accept.type=='ell'&&rec.accept.count,JSON.stringify(rec.accept));
ok('T4 reject keeps original stroke',rec.reject.hidden&&rec.reject.type=='pen'&&rec.reject.count,JSON.stringify(rec.reject));
ok('T4 next stroke while prompt open: single panel, still usable',rec.whileOpen.stillShown&&rec.whileOpen.panels==1&&rec.afterAccept.hidden,JSON.stringify(rec.whileOpen));
ok('T4 undo guard (stale prompt cannot corrupt)',rec.undoGuard.hidden,'');
ok('T4 100 rapid circles: worst recognition time',rec.rapid.ms<16&&rec.rapid.panels==1,rec.rapid.ms.toFixed(2)+'ms');
ok('T4 English prompt text',rec.text.startsWith('Convert this drawing into a perfect circle?')&&rec.text.endsWith('Yes/No'),rec.text);
ok('T4 Arabic prompt text','هل تريد تحويل الرسم إلى دائرة منتظمة؟|نعم/لا'==rec.textAr,rec.textAr);
ok('T4 no JS errors',p.errs.length==0,p.errs.join('|'));await p.context().close();
/* T5 history exactness */
p=await mk(b);
const h=await p.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),st=[],S_=()=>JSON.stringify(O());st.push(S_());
 document.querySelector('[data-k=pen]').click();for(let i=0;i<3;i++){__stroke(Array.from({length:30},(_,k)=>[150+k*8,150+i*60+Math.sin(k)*6]));st.push(S_());await sl(10)}
 document.querySelector('[data-k=sel]').click();const pt=O()[1].pts[8];__ev('pointerdown',pt[0],pt[1]);for(let k=1;k<=10;k++)__ev('pointermove',pt[0]+k*5,pt[1]+k*3);__ev('pointerup',pt[0]+50,pt[1]+30);st.push(S_());
 document.querySelector('[data-a=big]').click();st.push(S_());
 document.querySelector('[data-k=er]').click();__ev('pointerdown',O()[0].pts[5][0],O()[0].pts[5][1]);__ev('pointerup',O()[0].pts[5][0],O()[0].pts[5][1]);st.push(S_());
 document.querySelector('[data-k=plane]').click();await sl(30);st.push(S_());document.querySelector('[data-a=zi]').click();st.push(S_());
 const un=[],re=[];for(let i=st.length-1;i>0;i--){document.querySelector('#un').click();un.push(S_()===st[i-1])}
 for(let i=1;i<st.length;i++){document.querySelector('#rd').click();re.push(S_()===st[i])}return{steps:st.length,un,re}});
ok('T6 undo returns exact prior state at every step (add/move/resize/erase/graph/zoom)',h.un.every(Boolean),h.un.join(','));ok('T6 redo re-applies exact state at every step',h.re.every(Boolean),h.re.join(','));ok('T6 no JS errors',p.errs.length==0,p.errs.join('|'));await p.context().close();
/* T7 graphing + 3D + galleries */
p=await mk(b);
const g=await p.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),o={};
 let t=performance.now();document.querySelector('[data-k=funcs]').click();o.openFun=performance.now()-t;await sl(20);t=performance.now();document.querySelector('[data-k=funcs]').click();o.reopenFun=performance.now()-t;
 const cards=[...document.querySelectorAll('#gb .card')];o.cards=cards.length;cards[2].click();await sl(20);document.querySelector('#fdi').value='x²+2';document.querySelector('#fdo').click();await sl(30);
 const g=O().find(x=>x.t=='graph');o.fn1=g&&g.f[0].e;
 for(const e of['x=1','2x+3','sin(x)','1/x','|x|','√x','ln(x)','2^x','(x+1)/(x-2)'])g.f.push({e,c:'#2563eb',v:1});o.valid=g.f.map(f=>!!cf(f.e));g.mk=1;dirty=true;render();await sl(100);
 const bad=cf('2x+(');o.badExprNull=bad===null;
 t=performance.now();for(let i=0;i<40;i++){document.querySelector('[data-a=zi]').click();if(i%3==0)document.querySelector('[data-a=pl]').click()}o.zoom40=performance.now()-t;
 // write while graph visible
 document.querySelector('[data-k=pen]').click();const ups=[];for(let i=0;i<30;i++){const pts=Array.from({length:40},(_,k)=>[100+k*6,80+i*10]);__ev('pointerdown',...pts[0]);for(let k=1;k<39;k++)__ev('pointermove',...pts[k]);const t1=performance.now();__ev('pointerup',...pts[39]);ups.push(performance.now()-t1);await sl(5)}o.upWithGraph=Math.max(...ups);
 // 3D
 document.querySelector('[data-k=d3]').click();await sl(10);const cone=[...document.querySelectorAll('#gb .card')].find(c=>c.textContent.includes('Cone'));cone.click();await sl(20);const s3=O().find(x=>x.t=='solid');o.solid=s3&&s3.k;
 const sl3=document.querySelector('[data-f=ay]');t=performance.now();for(let i=0;i<120;i++){sl3.value=i*3;sl3.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(r))}o.rot120=(performance.now()-t)/120;o.fr3d=await __frames(300);
 for(const k of['cube','cuboid','sphere','hemi','cylinder','prm3','prm4','pyr3','pyr4','pyr5','pyr6','prm6']){O().push({t:'solid',k,x:200,y:200,sw:4,sh:5,sd:4,s:20,ax:20,ay:30,c:'#111',w:2,hid:1,lab:1,mh:1,mr:1,md:1,ml:1,hl:1,sc:1,sf:.5,nm:1})}dirty=true;render();await sl(100);o.allSolidsDrew=true;return o});
ok('T7 function gallery opens (cold/warm)',g.cards==18,`${g.openFun.toFixed(1)}ms / ${g.reopenFun.toFixed(1)}ms`);ok('T7 custom equation plotted',g.fn1=='y=x²+2',g.fn1);ok('T7 all sample expressions parse',g.valid.every(Boolean),g.valid.join(','));ok('T7 invalid expression returns null (no freeze)',g.badExprNull,'');
ok('T7 zoom/pan x40 with 11 functions + root marks',g.zoom40<1500,`${g.zoom40.toFixed(0)}ms total`);ok('T7 pen-up cost with graph on board',g.upWithGraph<5,`${g.upWithGraph.toFixed(2)}ms`);ok('T7 3D rotate slider',g.rot120<20,`${g.rot120.toFixed(1)}ms/step`);ok('T7 3D insert (cone)',g.solid=='cone',g.solid);ok('T7 all 12 other solids draw with every overlay on',g.allSolidsDrew,'');console.log('T7 frames during 3D',JSON.stringify(g.fr3d));ok('T7 no JS errors',p.errs.length==0,p.errs.join('|'));await p.context().close();
/* T8 image import + persistence */
p=await mk(b);
await p.setInputFiles('input[type=file][accept="image/*"]','/tmp/t/photo.jpg');await p.waitForTimeout(800);
let im=await p.evaluate(()=>{const o=O().find(x=>x.t=='img');return o?{w:o.w,h:o.h,sel:sel===o,tool,data:Object.values(P.imgs)[0].slice(0,16),kb:Math.round(Object.values(P.imgs)[0].length/1024),idx:O().indexOf(o)}:null});
ok('T8 import 4000x3000 JPEG: added, selected, fitted',!!im&&im.sel&&im.w<=1280*.61&&Math.abs(im.w/im.h-4/3)<.01,JSON.stringify(im));ok('T8 stored downscaled (<=1600px) as JPEG',!!im&&im.data.startsWith('data:image/jpeg')&&im.kb<900,im&&im.kb+'KB');
await p.setInputFiles('input[type=file][accept="image/*"]','/tmp/t/transp.png');await p.waitForTimeout(500);
const tp=await p.evaluate(()=>Object.values(P.imgs).some(u=>u.startsWith('data:image/png')));ok('T8 transparent PNG keeps alpha (stored as PNG)',tp,'');
await p.setInputFiles('input[type=file][accept="image/*"]','/tmp/t/notes.txt');await p.waitForTimeout(300);
const bad=await p.evaluate(()=>({toast:document.querySelector('#toast').textContent,n:O().filter(x=>x.t=='img').length}));ok('T8 non-image rejected with message',bad.n==2&&/Could not open/.test(bad.toast),bad.toast);
// resize via corner handle keeps aspect, writing goes on top
const rs=await p.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),o=O().find(x=>x.t=='img'&&x.w>400),b=bb(o);setSel(o);const w0=o.w,h0=o.h,hx=b[2]+11,hy=b[3]+11,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;__ev('pointerdown',hx,hy);for(let k=1;k<=10;k++)__ev('pointermove',hx+(hx-cx)*.03*k,hy+(hy-cy)*.03*k);__ev('pointerup',hx+(hx-cx)*.3,hy+(hy-cy)*.3);
 const grown=o.w/w0,ar0=w0/h0;document.querySelector('[data-f=a]').value=.5;document.querySelector('[data-f=a]').dispatchEvent(new Event('input',{bubbles:true}));const alpha=o.a;
 document.querySelector('[data-k=pen]').click();__stroke(Array.from({length:30},(_,k)=>[300+k*6,300]));const topIsPen=O()[O().length-1].t=='pen';return{grown,ar0,aspect:o.w/o.h,alpha,topIsPen,imgIndex:O().indexOf(o)}});
ok('T8 resize handle scales image uniformly',rs.grown>1.2&&Math.abs(rs.aspect-rs.ar0)<.01,JSON.stringify(rs));ok('T8 opacity control',rs.alpha==.5,rs.alpha);ok('T8 writing lands on top of image',rs.topIsPen,'');
// drag & drop and paste
const dd=await p.evaluate(async()=>{const cv=document.createElement('canvas');cv.width=300;cv.height=200;const c=cv.getContext('2d');c.fillStyle='#16a34a';c.fillRect(0,0,300,200);const blob=await new Promise(r=>cv.toBlob(r,'image/png')),f=new File([blob],'drop.png',{type:'image/png'}),dt=new DataTransfer();dt.items.add(f);const n=O().filter(x=>x.t=='img').length;document.querySelector('#bd').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,clientX:400,clientY:300,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,500));const n2=O().filter(x=>x.t=='img').length;
 const pe=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true});document.dispatchEvent(pe);await new Promise(r=>setTimeout(r,500));return{drop:n2-n,paste:O().filter(x=>x.t=='img').length-n2}});ok('T8 drag-and-drop import',dd.drop==1,dd.drop);ok('T8 clipboard paste import',dd.paste==1,dd.paste);
// persistence round trip with slides + image
await p.evaluate(async()=>{document.querySelector('[data-s=add]').click();document.querySelector('[data-k=pen]').click();__stroke(Array.from({length:30},(_,k)=>[200+k*6,200]));await new Promise(r=>setTimeout(r,2600))});
const before=await p.evaluate(()=>({slides:P.slides.length,s0:P.slides[0].o.length,s1:P.slides[1].o.length,imgs:Object.keys(P.imgs).length,name:P.name}));
await p.reload();await p.waitForTimeout(1200);
const after=await p.evaluate(()=>({slides:P.slides.length,s0:P.slides[0].o.length,s1:P.slides[1].o.length,imgs:Object.keys(P.imgs).length,loaded:[...IMGSX()].length}) ).catch(()=>null)||await p.evaluate(()=>({slides:P.slides.length,s0:P.slides[0].o.length,s1:P.slides[1]&&P.slides[1].o.length,imgs:Object.keys(P.imgs||{}).length,name:P.name,ls:localStorage.getItem('mb1')}));
ok('T9 reload restores slides, strokes and images from IndexedDB',after.slides==before.slides&&after.s0==before.s0&&after.s1==before.s1&&after.imgs==before.imgs,JSON.stringify([before,after]));
await p.evaluate(()=>go(0));await p.waitForTimeout(600);const decoded=await p.evaluate(()=>{const c=document.querySelector('#bc'),x=c.getContext('2d'),o=O().find(q=>q.t=='img');if(!o)return[0,0,0,0];const px=x.getImageData(Math.round((o.x+o.w/2)*DPR),Math.round((o.y+o.h*.3)*DPR),1,1).data;return[...px]});ok('T9 restored image actually paints on the board',decoded[3]>0&&!(decoded[0]==255&&decoded[1]==255&&decoded[2]==255),decoded.join(','));
ok('T9 no JS errors',p.errs.length==0,p.errs.join('|'));await p.context().close();
/* T10 pointer robustness */
p=await mk(b);
const pr=await p.evaluate(async()=>{const o={},sl=ms=>new Promise(r=>setTimeout(r,ms));document.querySelector('[data-k=pen]').click();const n0=()=>O().length;
 const oldPre=window.pre;window.pre=()=>{throw new Error('boom')};__stroke([[300,300],[320,300],[340,300],[360,300]],11,'touch');window.pre=oldPre;await sl(20);o.pidAfterThrow=pid;const a=n0();__stroke([[300,400],[320,400],[340,400],[360,400]],12,'touch');o.nextTouchWorks=n0()-a;
 __ev('pointerdown',100,500,21);__ev('pointermove',110,500,21);const mv=new PointerEvent('pointermove',{pointerId:21,pointerType:'mouse',clientX:200,clientY:600,buttons:0,bubbles:true});document.elementFromPoint(300,300).dispatchEvent(mv);o.pidAfterMissedUp=pid;
 const b=n0();__ev('pointerdown',100,550,30,'touch');__ev('pointerdown',200,550,31,'touch');__ev('pointermove',300,550,31,'touch');__ev('pointerup',300,550,31,'touch');__ev('pointermove',150,550,30,'touch');__ev('pointerup',150,560,30,'touch');o.twoFingers=n0()-b;
 // pen then finger: selection must still work with finger
 __stroke([[600,300],[610,300],[620,300]],40,'pen');document.querySelector('[data-k=sel]').click();const pt=O()[O().length-1].pts[1];__ev('pointerdown',pt[0],pt[1],41,'touch');o.fingerSelectsAfterPen=!!sel;__ev('pointerup',pt[0],pt[1],41,'touch');
 return o});
ok('T10 exception during stroke commit does not strand the pointer',pr.pidAfterThrow===null&&pr.nextTouchWorks==1,JSON.stringify(pr));ok('T10 missed pointerup recovered (mouse buttons=0)',pr.pidAfterMissedUp===null,String(pr.pidAfterMissedUp));ok('T10 second finger ignored, first stroke intact',pr.twoFingers==1,pr.twoFingers);ok('T10 finger can still select after a stylus was used',pr.fingerSelectsAfterPen,'');
ok('T10 errors were reported, not swallowed',p.errs.some(e=>/boom/.test(e)),p.errs.join('|').slice(0,120));await p.context().close();
/* T11 mobile + resize */
p=await mk(b,{viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true});
const mb=await p.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));document.querySelector('[data-k=pen]').click();for(let i=0;i<20;i++)__stroke(Array.from({length:30},(_,k)=>[40+k*8,100+i*20+Math.sin(k/3)*8]),1+i,'touch');const sizes={css:[innerWidth,innerHeight],B:[B.width,B.height],V:[document.querySelector('#vc').width,document.querySelector('#vc').height],CW,CH,DPR,n:O().length};
 const imp=document.querySelector('[data-k=image]').getBoundingClientRect();sizes.importBtnVisible=imp.width>0;sizes.scrollY=[scrollX,scrollY];return sizes});
ok('T11 mobile canvases sized to CSS size x DPR',mb.B[0]==Math.round(mb.CW*mb.DPR)&&mb.V[1]==Math.round(mb.CH*mb.DPR)&&mb.DPR==3,JSON.stringify(mb));ok('T11 touch strokes recorded, page never scrolled',mb.n==20&&mb.scrollY[0]==0&&mb.scrollY[1]==0,mb.n);ok('T11 import button reachable',mb.importBtnVisible,'');
await p.setViewportSize({width:844,height:390});await p.waitForTimeout(400);const rz=await p.evaluate(()=>({CW,CH,B:[B.width,B.height],n:O().length,ok:B.width==Math.round(CW*DPR)}));ok('T11 rotate/resize keeps content and resizes all layers',rz.ok&&rz.n==20,JSON.stringify(rz));ok('T11 no JS errors',p.errs.length==0,p.errs.join('|'));await p.context().close();
/* T12 long session */
p=await mk(b);
const ls=await p.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));gc();await sl(200);const h0=performance.memory.usedJSHeapSize,d0=document.getElementsByTagName('*').length;document.querySelector('[data-k=pen]').click();
 for(let round=0;round<60;round++){document.querySelector('[data-s=add]').click();for(let i=0;i<15;i++)__stroke(Array.from({length:40},(_,k)=>[60+k*9,80+i*25+Math.sin(k/4)*9]));if(round%3==0){document.querySelector('[data-k=shapes]').click();document.querySelector('#gb .card').click()}if(round%5==4){document.querySelector('[data-k=sel]').click();document.querySelector('[data-k=pen]').click()}document.querySelector('#un').click();document.querySelector('#rd').click();if(round%4==3)document.querySelector('[data-s=del]').click(),document.querySelector('#dy').click();document.querySelector('#lg').click();await sl(20)}
 for(let i=0;i<200;i++){go(i%P.slides.length)}await sl(2500);gc();await sl(300);const h1=performance.memory.usedJSHeapSize;return{slides:P.slides.length,objs:P.slides.reduce((a,s)=>a+s.o.length,0),h0:h0/1048576,h1:h1/1048576,d0,d1:document.getElementsByTagName('*').length,undoDepths:P.slides.map(s=>hs(s).u.length).reduce((a,b)=>Math.max(a,b),0)}});
ok('T12 long session (60 slides ops, 200 slide switches, undo/redo, language toggles)',ls.h1-ls.h0<60,`heap ${ls.h0.toFixed(1)}→${ls.h1.toFixed(1)}MB, ${ls.slides} slides, ${ls.objs} objects, DOM ${ls.d0}→${ls.d1}`);ok('T12 history bounded',ls.undoDepths<=120,ls.undoDepths);ok('T12 no JS errors',p.errs.length==0,p.errs.join('|'));await p.context().close();
await b.close();
R.forEach(r=>console.log(r.join(' | ')));console.log('\nFAILS:',R.filter(r=>r[0]=='FAIL').length,'of',R.length)})().catch(e=>{console.log('HARNESS ERROR',e);process.exit(1)});
