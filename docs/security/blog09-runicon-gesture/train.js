function run() {
 const seed=5122026, epochCount=80, trainSize=6000, evalSize=1200;
 const levels=8, figures=['king','queen','rook','bishop','knight','pawn'];
 const log=[];
 const emit=x=>log.push(JSON.stringify(x));
 function rng(seed){return ()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;}}
 const random=rng(seed);
 const routeLegal=(f,a,b)=>{
   const d=a.map((v,i)=>Math.abs(v-b[i])).sort((x,y)=>x-y);
   return f==='rook'?d[0]===0&&d[1]===0&&d[2]>0:f==='knight'&&d[0]===0&&d[1]===1&&d[2]===2;
 };
 const idx=(r,n)=>Math.floor(r()*n), clip=x=>Math.max(0,Math.min(7,Math.floor(x)));
 const cells=Array.from({length:levels**3},(_,i)=>[i%8,(i>>3)%8,i>>6]);
 const paths={};
 for(const f of ['rook','knight'])paths[f]=cells.map(a=>cells.filter(b=>routeLegal(f,a,b)));
 function endpoint(a,r,device,variant){
   const x=(a[0]+.5)/8,y=(a[1]+.5)/8, z=a[2];
   const jitter=()=>((r()+r()+r()+r()-2)*.095)*(variant==='shift'?1.65:1);
   const shift=variant==='shift'?1:0;
   return [(1+(.09+.06*shift)*device)*x+(.07-.11*shift)*device*y+.034*device+jitter(),
     (1+(.06+.14*shift)*device)*y-.080*device*x-.030*device+jitter(),z,device];
 }
 const feature=e=>{const [x,y,,d]=e;return [1,(x-.5)*2,(y-.5)*2,d,(x-.5)*2*d,(y-.5)*2*d];};
 function rows(r,n,variant,styles){
  return Array.from({length:n},(_,i)=>{
   const f=i%2?'rook':'knight',k=idx(r,512),a=cells[k], candidates=paths[f][k], b=candidates[idx(r,candidates.length)];
   const d=styles[idx(r,styles.length)];
   return {id:i,f,a,b,s:endpoint(a,r,d,variant),t:endpoint(b,r,d,variant)};
  });
 }
 const train=rows(random,trainSize,'train',[-.88,-.45,0,.50,.92]);
 const evals={
  deviceHoldout:rows(rng(seed+19),evalSize,'holdout',[-.70,-.22,.25,.72]),
  stressShift:rows(rng(seed+27),evalSize,'shift',[-1.0,1.0])
 };
 const W=Array.from({length:2},()=>Array(6).fill(0));
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 emit({event:'start',seed,trainSize,evalSize,epochCount,weights:12,synthetic:true,cpu:true,gpu:false,figuresEncoded:figures,figuresExercised:['rook','knight']});
 for(let epoch=1;epoch<=epochCount;epoch++){
  const grad=W.map(w=>w.map(()=>0));let loss=0;
  for(const row of train)for(const [e,p] of [[row.s,row.a],[row.t,row.b]]){
   const f=feature(e);
   for(let c=0;c<2;c++){
    const err=dot(W[c],f)-(p[c]+.5)/8;loss+=err*err;
    for(let i=0;i<f.length;i++)grad[c][i]+=err*f[i];
   }
  }
  for(let c=0;c<2;c++)for(let i=0;i<6;i++)W[c][i]-=.76*grad[c][i]/(train.length*2);
  emit({event:'epoch',epoch,mse:+(loss/(train.length*4)).toFixed(9)});
 }
 function decode(e,trained){
  const v=trained?W.map(w=>dot(w,feature(e))):e;
  return [clip(v[0]*8),clip(v[1]*8),e[2]];
 }
 const eq=(x,y)=>x.every((v,i)=>v===y[i]);
 const totals={};
 for(const [split,rs] of Object.entries(evals)){
  const summary=totals[split]={n:rs.length};
  for(const mode of ['rounding','trained']){
   const stat=summary[mode]={correctStart:0,correctEnd:0,correctPath:0,legalButWrong:0};
   for(const q of rs){
    const trained=mode==='trained',s=decode(q.s,trained),t=decode(q.t,trained);
    const start=eq(s,q.a),end=eq(t,q.b),legal=routeLegal(q.f,s,t);
    stat.correctStart+=Number(start);stat.correctEnd+=Number(end);stat.correctPath+=Number(start&&end);stat.legalButWrong+=Number(legal&&!(start&&end));
    emit({event:'sample',split,mode,id:q.id,figure:q.f,start,end,legal});
   }
  }
  emit({event:'eval_summary',split,...summary});
 }
 const hand=[
  ['correct',true,true,true,true,true,'ALLOW'],
  ['gesture-only',true,false,true,true,true,'DENY'],
  ['passkey-other-action',true,true,true,false,true,'DENY'],
  ['expired-proof',true,true,false,true,true,'DENY'],
  ['used-proof',true,true,true,true,false,'DENY'],
  ['no-intended-gesture',false,true,true,true,true,'DENY'],
  ['copied-appearance-no-proof',true,false,true,false,true,'DENY'],
  ['unverified-challenge',true,false,false,true,true,'DENY'],
  ['auth-service-unclear',true,null,true,true,true,'DENY']
 ];
 let passed=0;
 for(const [id,gesture,verified,fresh,scope,unused,want] of hand){
  // Interface contract only: no cryptographic verification occurs in this toy.
  const got=[gesture,verified,fresh,scope,unused].every(x=>x===true)?'ALLOW':'DENY';
  passed+=Number(got===want);emit({event:'mock_contract',id,want,got});
 }
 emit({event:'finish',passed,fixtures:hand.length});
 return {totals,passed,fixtures:hand.length,log,W};
}
const result=run();for(const line of result.log)console.log(line);
