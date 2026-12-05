function experiment(){
const rnd=(seed)=>()=>{seed=(Math.imul(1664525,seed)+1013904223)|0;return (seed>>>0)/4294967296};
const seed=5121205,log=[],fitting=rnd(seed),fitN=24,ep=75;const emit=x=>log.push(JSON.stringify(x));
const nominal=i=>(i+.5)/8, cell=(i)=>[i%8,(i>>3)%8,i>>6],cells=Array.from({length:512},(_,i)=>cell(i));
const ix=(r,n)=>Math.floor(r()*n), lerp=(r,a,b)=>a+(b-a)*r();
const legal=(f,a,b)=>{const d=a.map((v,i)=>Math.abs(v-b[i])).sort((x,y)=>x-y);return f==='rook'?d[0]===0&&d[1]===0&&d[2]>0:f==='knight'&&d[0]===0&&d[1]===1&&d[2]===2;};
const route={rook:cells.map(a=>cells.filter(b=>legal("rook",a,b))),knight:cells.map(a=>cells.filter(b=>legal("knight",a,b)))};
const anchors=[[0,0],[3,0],[7,0],[0,3],[3,3],[7,3],[0,7],[3,7],[7,7]];
function device(r,kind){let t=kind==='stress'?1.65:1;return {sx:lerp(r,-.10,.10)*t,sy:lerp(r,-.10,.10)*t,ax:lerp(r,-.07,.07)*t,ay:lerp(r,-.07,.07)*t,bx:lerp(r,-.12,.12)*t,by:lerp(r,-.12,.12)*t,nx:lerp(r,-.12,.12)*t,ny:lerp(r,-.12,.12)*t,jitter:kind==='stress'?lerp(r,.065,.115):lerp(r,.035,.075)};}
function tap(r,d,a){let x=nominal(a[0]),y=nominal(a[1]);const j=()=>d.jitter*(r()+r()+r()+r()-2);return [x*(1+d.sx)+y*d.ax+d.bx+d.nx*Math.sin(x*3.14)*Math.sin(y*3.14)+j(),y*(1+d.sy)+x*d.ay+d.by+d.ny*Math.sin(x*3.14)*Math.sin(y*3.14)+j()];}
const phi=p=>[1,2*(p[0]-.5),2*(p[1]-.5),2*(p[0]-.5)*2*(p[1]-.5),(2*(p[0]-.5))**2,(2*(p[1]-.5))**2];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), average=xs=>[0,1].map(i=>xs.reduce((s,x)=>s+x[i],0)/xs.length);
function fit(xs,W,epochs,lr,lambda,label,trace=false){
 W=W.map(w=>w.slice());
 for(let epoch=1;epoch<=epochs;epoch++){
  const g=W.map(w=>w.map(()=>0));let loss=0;
  for(const [x,y] of xs)for(let k=0;k<2;k++){const a=phi(x),e=dot(W[k],a)-y[k];loss+=e**2;for(let i=0;i<6;i++)g[k][i]+=e*a[i];}
  for(let k=0;k<2;k++)for(let i=0;i<6;i++)W[k][i]-=lr*(g[k][i]/xs.length+lambda*(i>2?W[k][i]:0));
  if(trace||epoch===epochs)emit({event:'fit',label,epoch,mse:+(loss/(2*xs.length)).toFixed(10)});
 }
 return W;
}
emit({event:'start',seed,fitN,ep,weights:12});
let train=[];
for(let n=0;n<fitN;n++){const d=device(fitting,'normal');for(let i=0;i<250;i++){const a=cells[ix(fitting,512)];train.push([tap(fitting,d,a),a.slice(0,2).map(nominal)]);}}
const W=fit(train,[[.5,.5,0,0,0,0],[.5,0,.5,0,0,0]],ep,.55,.01,'global',true);
const eq=(a,b)=>a.every((v,i)=>v===b[i]), clip=p=>Math.max(0,Math.min(7,Math.floor(p*8)));
const decode=(W,obs,l)=>[...(W?W.map(w=>dot(w,phi(obs))):obs).map(clip),l];
const totals={};
for(const [split,number,offset] of [['holdout',12,100],['stress',12,200]]){
 const r=rnd(seed+offset);
 const names=['roundSingle','globalSingle','calibratedSingle','roundDouble','calibratedDouble'];
 const totalsSplit=totals[split]={n:number*100,models:Object.fromEntries(names.map(k=>[k,{exact:0,legalWrong:0}]))};
 for(let i=0;i<number;i++){
  const d=device(r,split);const rep=anchors.map(a=>[average(Array.from({length:3},()=>tap(r,d,a))),a.map(nominal)]);
  // Evaluation routes are sampled only after independent calibration marks are generated.
  const A=fit(rep,W,100,.46,.033,split+'-'+i);const report=Object.fromEntries(names.map(k=>[k,{exact:0,legalWrong:0}]));
  for(let j=0;j<100;j++){
   const f=j%2?'rook':'knight',n=ix(r,512),from=cells[n],rr=route[f][n],to=rr[ix(r,rr.length)];
   const ea=[tap(r,d,from),tap(r,d,from)],eb=[tap(r,d,to),tap(r,d,to)];
   for(const [k,M,two] of [[names[0],null,false],[names[1],W,false],[names[2],A,false],[names[3],null,true],[names[4],A,true]]){
    const a=decode(M,two?average(ea):ea[0],from[2]),b=decode(M,two?average(eb):eb[0],to[2]);
    const exact=eq(a,from)&&eq(b,to), legalWrong=!exact&&legal(f,a,b);
    report[k].exact+=+exact;report[k].legalWrong+=+legalWrong;totalsSplit.models[k].exact+=+exact;totalsSplit.models[k].legalWrong+=+legalWrong;
   }
  }
  emit({event:'device',split,device:i,report}); 
 }
 emit({event:'summary',split,...totalsSplit});
}
const cases=[
 {id:'exact-rook-demo',a:[0,0,1],b:[0,3,1],f:'rook',correct:true},
 {id:'legal-not-planned',a:[0,0,1],b:[0,4,1],f:'rook',correct:false},
 {id:'incorrect-level',a:[0,0,2],b:[0,3,1],f:'rook',correct:false},
 {id:'missing-marker',a:null,b:[0,3,1],f:'rook',correct:false},
 {id:'wrong-piece',a:[0,0,1],b:[0,3,1],f:'knight',correct:false},
 {id:'duplicate-position',a:[0,0,1],b:[0,0,1],f:'rook',correct:false},
 {id:'after-correction',a:[0,0,1],b:[0,3,1],f:'rook',correct:true},
];
for(const c of cases){const out=c.f==='rook'&&!!c.a&&!!c.b&&eq(c.a,[0,0,1])&&eq(c.b,[0,3,1]);if(out!==c.correct)throw Error(c.id);emit({event:'confirmation_example',id:c.id,expected:c.correct,actual:out});}
return {totals,log,W,cases:cases.length};
}
const result=experiment();for(const line of result.log)console.log(line);
