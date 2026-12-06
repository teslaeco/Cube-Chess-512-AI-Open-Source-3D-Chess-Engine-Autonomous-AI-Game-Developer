import hashlib,json,os,subprocess,time
from pathlib import Path
import torch
from torch import nn
assert torch.cuda.is_available()
name=torch.cuda.get_device_name()
assert "H100" in name,name
d=torch.device("cuda")
torch.manual_seed(86135)
torch.set_float32_matmul_precision("high")
emit=lambda **x:print(json.dumps(x,sort_keys=True),flush=True)
B,T=4096,12
def sample(g,n):
 p=torch.rand((n,3),device=d,generator=g)*2-1
 v=torch.rand((n,3),device=d,generator=g)*2-1
 t=torch.linspace(-1,0,T,device=d)[None,:,None]
 z=p[:,None]+v[:,None]*t
 z=z+torch.randn(z.shape,device=d,generator=g)*0.12
 return z.flatten(1),p
train=torch.Generator(device=d).manual_seed(86136)
hold=torch.Generator(device=d).manual_seed(386135)
xv,yv=sample(hold,32768)
model=nn.Sequential(nn.Linear(36,256),nn.GELU(),nn.Linear(256,256),nn.GELU(),nn.Linear(256,3)).to(d)
opt=torch.optim.AdamW(model.parameters(),lr=0.001,fused=True)
def score(a,b):return float((a-b).square().sum(1).mean().sqrt())
with torch.no_grad():
 emit(event="start",device=name,torch=str(torch.__version__),seed=86135,train_seed=86136,holdout_seed=386135,holdout_count=len(xv),baseline_last=score(xv[:,-3:],yv),untrained=score(model(xv),yv),nvidia=subprocess.check_output(["nvidia-smi","--query-gpu=name,uuid,memory.total","--format=csv,noheader"],text=True).strip(),source_sha=hashlib.sha256(Path(__file__).read_bytes()).hexdigest())
a,b=torch.cuda.Event(enable_timing=True),torch.cuda.Event(enable_timing=True)
r=0.;i=0;last=0;t=time.monotonic()
while r<600.:
 a.record()
 for _ in range(32):
  x,y=sample(train,B)
  opt.zero_grad(set_to_none=True)
  loss=(model(x)-y).square().mean();loss.backward();opt.step();i+=1
 b.record();b.synchronize();r+=a.elapsed_time(b)/1000
 if r-last>=30:
  emit(event="progress",cuda_span_s=round(r,3),wall_s=round(time.monotonic()-t,3),steps=i,loss=float(loss),peak_vram_bytes=torch.cuda.max_memory_allocated());last=r
 if time.monotonic()-t>805:raise RuntimeError("Wall deadline; 600 s not achieved")
with torch.no_grad():
 tt=torch.linspace(-1,0,T,device=d)
 w=1/T-tt.mean()*(tt-tt.mean())/((tt-tt.mean())**2).sum()
 baseline=(xv.reshape(-1,T,3)*w[None,:,None]).sum(1)
 pred=model(xv)
 torch.save(model.state_dict(),"/tmp/runicon-weights.pt")
 emit(event="done",cuda_span_s=round(r,3),wall_s=round(time.monotonic()-t,3),steps=i,training_samples=i*B,rmse_endpoint=score(pred,yv),p95_endpoint=float(torch.quantile((pred-yv).norm(dim=1),0.95)),baseline_linear=score(baseline,yv),peak_vram_bytes=torch.cuda.max_memory_allocated(),checkpoint_sha256=hashlib.sha256(Path("/tmp/runicon-weights.pt").read_bytes()).hexdigest())
