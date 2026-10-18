import { chromium } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const seconds = 30;
const fps = 12;
const port = 4173;
const relative = "/Cube-Chess-512-AI-Open-Source-3D-Chess-Engine-Autonomous-AI-Game-Developer/guest.html";
const url = "http://127.0.0.1:" + port + relative;
const outputDir = resolve("recordings");
const output = join(outputDir, "Cube_Chess_512_AI_Original_Start_Demo.mp4");
const temp = await mkdtemp(join(tmpdir(), "cube-start-demo-"));
await mkdir(outputDir, {recursive:true});

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host","127.0.0.1","--port",String(port),"--strictPort"], {stdio:"inherit"});
let browser;
try {
  let available=false;
  for(let attempt=0;attempt<100;attempt++){
    try { if((await fetch(url)).ok){available=true;break;} } catch {}
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  if(!available)throw new Error("Cube Chess Vite server unavailable");
  browser=await chromium.launch({
    headless:!process.env.DISPLAY,
    args:["--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"]
  });
  const context=await browser.newContext({
    viewport:{width:1280,height:720},deviceScaleFactor:1,locale:"en-US",reducedMotion:"no-preference"
  });
  const page=await context.newPage();
  page.on("pageerror",err=>console.log("Browser error:",err.message));
  await page.goto(url,{waitUntil:"domcontentloaded",timeout:60000});
  await page.locator("canvas.game-canvas").waitFor({state:"visible",timeout:60000});
  await page.waitForFunction(() => window.__forgeMcpCubeApplication?.presentation?.appState === "demo", null,{timeout:60000});
  await page.evaluate(() => {
    const app=window.__forgeMcpCubeApplication;
    if(!app)throw new Error("Missing original Cube Chess application");
    app.attractMode.start();
  });
  await page.waitForTimeout(400);
  // Record the original Three.js render directly from the live game canvas.
  // Avoid repeated page.screenshot(), which times out under software WebGL.
  const downloadPromise=page.waitForEvent("download",{timeout:120000});
  const startedCapture=await page.evaluate(({seconds,fps}) => {
    const canvas=document.querySelector("canvas.game-canvas");
    if(!canvas)throw new Error("Original WebGL canvas missing");
    if(typeof canvas.captureStream!=="function")throw new Error("Canvas stream unsupported");
    const preferred=["video/webm;codecs=vp8","video/webm"];
    const mimeType=preferred.find(type=>MediaRecorder.isTypeSupported(type));
    if(!mimeType)throw new Error("MediaRecorder WebM unavailable");
    const stream=canvas.captureStream(fps);
    const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5000000});
    const chunks=[];
    recorder.ondataavailable=(event)=>{if(event.data.size)chunks.push(event.data);};
    recorder.onerror=(event)=>console.error("MediaRecorder error",event.error);
    recorder.onstop=()=>{
      const blob=new Blob(chunks,{type:mimeType});
      const a=document.createElement("a");
      a.href=URL.createObjectURL(blob);
      a.download="Cube_Chess_512_AI_Original_Start_Demo.webm";
      document.body.appendChild(a);
      a.click();
      setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},20000);
      stream.getTracks().forEach(track=>track.stop());
    };
    recorder.start(1000);
    setTimeout(()=>recorder.stop(),seconds*1000);
    return {mimeType};
  },{seconds,fps});
  console.log("Capturing original WebGL game via",startedCapture.mimeType);
  const download=await downloadPromise;
  const webm=join(temp,"original-demo.webm");
  await download.saveAs(webm);
  const result=spawnSync("ffmpeg",[
    "-y","-v","error","-i",webm,
    "-c:v","libx264","-preset","veryfast","-crf","21",
    "-pix_fmt","yuv420p","-movflags","+faststart",output
  ],{stdio:"inherit",timeout:180000});
  if(result.error)throw new Error("ffmpeg spawn error: "+result.error.message);
  if(result.status!==0)throw new Error("ffmpeg failed: "+result.status);
  console.log("Original Cube Chess MP4 recorded: "+output);
  await context.close();
} finally {
  if(browser)await browser.close();
  server.kill("SIGTERM");
  await rm(temp,{recursive:true,force:true});
}
