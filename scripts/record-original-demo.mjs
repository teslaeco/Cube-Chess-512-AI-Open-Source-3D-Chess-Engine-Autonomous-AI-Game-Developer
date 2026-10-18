import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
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
    args:["--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox","--kiosk","--window-position=0,0","--window-size=1280,720"]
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
  // Capture the *browser's actual on-screen rendering*, including HUD,
  // instead of canvas.captureStream(), which produced a frozen image on CI.
  // The runner uses Xvfb at 1280x720 and Chromium is launched in kiosk mode.
  const before=await page.evaluate(() => ({
    hidden:document.hidden,
    demo:window.__forgeMcpCubeApplication?.presentation?.appState,
    moves:window.__forgeMcpCubeApplication?.presentation?.moveSequence || 0
  }));
  console.log("Original startup capture state:",JSON.stringify(before));
  if(before.hidden || before.demo!=="demo")throw new Error("Demo page not active in the browser window");
  if(!process.env.DISPLAY)throw new Error("X11 DISPLAY missing; run via xvfb-run");
  const args=[
    "-y","-hide_banner","-loglevel","error",
    "-f","x11grab","-framerate","15","-video_size","1280x720",
    "-i",process.env.DISPLAY,
    "-t",String(seconds),"-c:v","libx264","-preset","ultrafast",
    "-crf","23","-pix_fmt","yuv420p","-movflags","+faststart",output
  ];
  const ffmpeg=spawn("ffmpeg",args,{stdio:"inherit"});
  await new Promise((resolve,reject)=>{
    ffmpeg.once("error",reject);
    ffmpeg.once("close",code=>code===0?resolve():reject(new Error("ffmpeg x11grab failed: "+code)));
  });
  const after=await page.evaluate(() => ({
    hidden:document.hidden,
    demo:window.__forgeMcpCubeApplication?.presentation?.appState,
    moves:window.__forgeMcpCubeApplication?.presentation?.moveSequence || 0
  }));
  console.log("Original startup capture final state:",JSON.stringify(after));
  if(after.moves<3)throw new Error("Original demo did not advance moves: "+after.moves);
  console.log("Original Cube Chess MP4 recorded: "+output);
  await context.close();
} finally {
  if(browser)await browser.close();
  server.kill("SIGTERM");
  await rm(temp,{recursive:true,force:true});
}
