/**
 * NUVEXA AI — Live UI Screenshot Capture Tool for Marketing Videos
 * Boots local Express server on an ephemeral port and drives Chrome CDP
 * via Node's built-in WebSocket to capture crisp retina screenshots.
 */

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const CHROME_CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
];

function findBrowser() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Chrome/Edge executable not found.");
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

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function captureAllScreens() {
  const outDir = path.join(__dirname, "assets");
  const profileDir = path.join(__dirname, ".chrome-profile");
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(profileDir, { recursive: true });

  process.env.SESSION_SECRET = process.env.SESSION_SECRET || "nuvexa_marketing_capture_secret";
  const app = require("../server");
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Server listening on ${baseUrl}`);

  const browserBin = findBrowser();
  const chrome = spawn(browserBin, [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    "--window-size=1440,900",
    "--hide-scrollbars",
    "--disable-gpu-sandbox",
    "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });

  const wsUrl = await new Promise((resolve, reject) => {
    let errBuf = "";
    const timer = setTimeout(() => reject(new Error("Chrome DevTools startup timeout: " + errBuf)), 15000);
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

  // Connect to page target
  const debugPort = new URL(wsUrl).port;
  const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((r) => r.json());
  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  const cdp = await createCdpClient(pageTarget.webSocketDebuggerUrl);

  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false
  });

  async function gotoAndShot(urlPath, fileName, afterLoadJs = null, viewport = { width: 1440, height: 900, mobile: false }) {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: 2,
      mobile: viewport.mobile
    });
    const loadP = cdp.once("Page.loadEventFired");
    await cdp.send("Page.navigate", { url: `${baseUrl}${urlPath}` });
    await loadP;
    await wait(900);
    if (afterLoadJs) {
      await cdp.send("Runtime.evaluate", { expression: afterLoadJs, awaitPromise: true });
      await wait(600);
    }
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    const outPath = path.join(outDir, fileName);
    fs.writeFileSync(outPath, Buffer.from(data, "base64"));
    console.log(`Captured ${fileName} (${Math.round(Buffer.from(data, "base64").length / 1024)} KB)`);
  }

  try {
    await gotoAndShot("/home", "screen_home.png");
    await gotoAndShot("/home", "screen_home_demo.png", "document.getElementById('demo')?.scrollIntoView({behavior:'instant', block:'center'});");
    await gotoAndShot("/ai", "screen_ai.png", "try{useSuggestionCard('code');}catch(e){}");
    await gotoAndShot("/ai", "screen_sandbox.png", "try{openLiveServerModal();}catch(e){}");
    await gotoAndShot("/dashboard", "screen_dashboard.png");
    await gotoAndShot("/login", "screen_login.png");
    await gotoAndShot("/home", "screen_home_mobile.png", null, { width: 412, height: 892, mobile: true });
  } finally {
    cdp.close();
    chrome.kill();
    server.close();
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e) {}
  }
}

captureAllScreens().then(() => {
  console.log("All marketing screenshots captured cleanly.");
  process.exit(0);
}).catch((err) => {
  console.error("Capture error:", err);
  process.exit(1);
});
