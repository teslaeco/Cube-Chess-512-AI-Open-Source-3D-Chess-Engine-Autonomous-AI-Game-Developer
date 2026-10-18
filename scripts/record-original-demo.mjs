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
  const started=Date.now();
  for(let i=0;i<seconds*fps;i++){
    const scheduled=started+Math.round(i*1000/fps);
    const remaining=scheduled-Date.now();
    if(remaining>0)await page.waitForTimeout(remaining);
    const filename=join(temp,"frame_"+String(i).padStart(5,"0")+".jpg");
    await writeFile(filename,await page.screenshot({type:"jpeg",quality:82,timeout:30000}));
    if(i%48===0)console.log("Original demo frame "+i+"/"+(seconds*fps));
  }
  const result=spawnSync("ffmpeg",[
    "-y","-v","error","-framerate",String(fps),"-i",join(temp,"frame_%05d.jpg"),
    "-c:v","libx264","-preset","veryfast","-crf","21",
    "-pix_fmt","yuv420p","-movflags","+faststart","-t",String(seconds),output
  ],{stdio:"inherit",timeout:180000});
  if(result.status!==0)throw new Error("ffmpeg failed: "+result.status);
  console.log("Original Cube Chess MP4 recorded: "+output);
  await context.close();
} finally {
  if(browser)await browser.close();
  server.kill("SIGTERM");
  await rm(temp,{recursive:true,force:true});
}
