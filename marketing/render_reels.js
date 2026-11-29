/**
 * NUVEXA AI — Automated 1080x1920 Instagram Reels MP4 Renderer
 * Starts a temporary local asset server, drives headless Chrome MediaRecorder
 * to render all 3 vertical 9:16 H.264/AAC marketing MP4 clips into marketing/videos/.
 *
 * Usage:
 *   node marketing/render_reels.js
 */

const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const CHROME_CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
];

function findBrowser() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Chrome or Edge executable not found.");
}

async function createCdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();

  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  });

  function send(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  function once(eventName) {
    return new Promise((resolve) => {
      const arr = listeners.get(eventName) || [];
      const wrap = (p) => {
        listeners.set(eventName, (listeners.get(eventName) || []).filter((x) => x !== wrap));
        resolve(p);
      };
      arr.push(wrap);
      listeners.set(eventName, arr);
    });
  }

  return { send, once, close: () => ws.close() };
}

function getMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".png") return "image/png";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".js") return "application/javascript";
  if (ext === ".json") return "application/json";
  if (ext === ".mp3") return "audio/mpeg";
  if (ext === ".wav") return "audio/wav";
  return "application/octet-stream";
}

async function renderAllReels() {
  const mktDir = __dirname;
  const assetsDir = path.join(mktDir, "assets");
  const videosDir = path.join(mktDir, "videos");
  const profileDir = path.join(mktDir, ".chrome-render-profile");

  fs.mkdirSync(videosDir, { recursive: true });
  fs.mkdirSync(profileDir, { recursive: true });

  // Capture fresh screenshots first if assets are missing
  if (!fs.existsSync(path.join(assetsDir, "screen_home.png"))) {
    console.log("Screenshots missing — running capture_screens.js first...");
    require("child_process").execFileSync(process.execPath, [path.join(mktDir, "capture_screens.js")], { stdio: "inherit" });
  }

  const srv = http.createServer((req, res) => {
    const urlObj = new URL(req.url, "http://127.0.0.1");
    if (req.method === "POST" && urlObj.pathname === "/save-video") {
      const safeName = path.basename(urlObj.searchParams.get("name") || "nuvexa_reel.mp4");
      const outPath = path.join(videosDir, safeName);
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        const buf = Buffer.concat(chunks);
        fs.writeFileSync(outPath, buf);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, fileName: safeName, bytes: buf.length }));
      });
      return;
    }

    const reqRel = urlObj.pathname === "/" ? "/nuvexa_reels_studio.html" : urlObj.pathname;
    const safePath = path.normalize(path.join(mktDir, reqRel));
    if (!safePath.startsWith(mktDir) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    res.writeHead(200, { "Content-Type": getMime(safePath) });
    fs.createReadStream(safePath).pipe(res);
  });

  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const port = srv.address().port;
  const studioUrl = `http://127.0.0.1:${port}/nuvexa_reels_studio.html`;
  console.log(`Reels studio active on ${studioUrl}`);

  const browserBin = findBrowser();
  const chrome = spawn(browserBin, [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    "--window-size=1280,960",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-gpu-sandbox",
    "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });

  const wsUrl = await new Promise((resolve, reject) => {
    let errBuf = "";
    const timer = setTimeout(() => reject(new Error("Chrome DevTools timeout: " + errBuf)), 15000);
    const onData = (chunk) => {
      const txt = chunk.toString();
      errBuf += txt;
      const m = txt.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    };
    chrome.stderr.on("data", onData);
    chrome.stdout.on("data", onData);
    chrome.on("exit", (c) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${c}): ${errBuf}`));
    });
  });

  const debugPort = new URL(wsUrl).port;
  const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((r) => r.json());
  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  const cdp = await createCdpClient(pageTarget.webSocketDebuggerUrl);

  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  try {
    const loadP = cdp.once("Page.loadEventFired");
    await cdp.send("Page.navigate", { url: studioUrl });
    await loadP;
    await new Promise((r) => setTimeout(r, 1200));

    const exported = [];
    for (let idx = 0; idx < 3; idx++) {
      console.log(`Rendering Reel ${idx + 1}/3 (@ 1080x1920 with AI Voiceover)...`);
      const res = await cdp.send("Runtime.evaluate", {
        expression: `window.runAutoExport(${idx})`,
        awaitPromise: true,
        returnByValue: true
      });
      if (res.exceptionDetails) {
        const desc = res.exceptionDetails.exception?.description || res.exceptionDetails.text || JSON.stringify(res.exceptionDetails);
        throw new Error(desc);
      }
      const val = res.result && res.result.value;
      exported.push(val);
      const voiceInfo = val.voiceName ? `, voice=${val.voiceName}` : "";
      console.log(`  ✔ Saved ${val.fileName} (${val.durationSec || 12.5}s, ${(val.size / (1024 * 1024)).toFixed(2)} MB${voiceInfo})`);
    }
    return exported;
  } finally {
    cdp.close();
    chrome.kill();
    srv.close();
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e) {}
  }
}

renderAllReels().then((list) => {
  console.log("\nAll NUVEXA Instagram Reels videos exported successfully:");
  list.forEach((item) => console.log(`  - marketing/videos/${item.fileName} (${(item.size / 1024).toFixed(0)} KB)`));
  process.exit(0);
}).catch((err) => {
  console.error("Reel rendering failed:", err);
  process.exit(1);
});
