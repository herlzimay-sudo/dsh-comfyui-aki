/**
 * dsh-comfyui-aki — ComfyUI HTTP 客户端与本地启动器。
 * 只使用 Node 内置模块；不依赖第三方包。
 */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, existsSync, openSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const DEFAULT_CONFIG = Object.freeze({
  comfyUrl: "http://127.0.0.1:8188",
  comfyDir: "D:\\ComfyUI-AKI",
  pythonExe: "",
  mainPy: "",
  launchIfStopped: true,
  startupTimeoutSeconds: 120,
  generationTimeoutSeconds: 240,
  outputDir: ""
});

function num(value, fallback, min) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min ? Math.floor(n) : fallback;
}

export function resolveConfig(config = {}) {
  const comfyDir = String(config.comfyDir ?? DEFAULT_CONFIG.comfyDir).trim() || DEFAULT_CONFIG.comfyDir;
  const comfyUrl = String(config.comfyUrl ?? DEFAULT_CONFIG.comfyUrl).trim().replace(/\/+$/, "") || DEFAULT_CONFIG.comfyUrl;
  const pythonExe = String(config.pythonExe ?? "").trim() || path.join(comfyDir, "python", "python.exe");
  const mainPy = String(config.mainPy ?? "").trim() || path.join(comfyDir, "ComfyUI", "main.py");
  return {
    comfyUrl,
    comfyDir,
    pythonExe,
    mainPy,
    launchIfStopped: config.launchIfStopped !== false,
    startupTimeoutSeconds: num(config.startupTimeoutSeconds, DEFAULT_CONFIG.startupTimeoutSeconds, 10),
    generationTimeoutSeconds: num(config.generationTimeoutSeconds, DEFAULT_CONFIG.generationTimeoutSeconds, 30),
    outputDir: String(config.outputDir ?? "").trim()
  };
}

function isLocalUrl(url) {
  try {
    const h = new URL(url).hostname;
    return h === "127.0.0.1" || h === "localhost" || h === "::1" || h === "[::1]";
  } catch { return false; }
}

function aborted() {
  const e = new Error("操作已取消");
  e.name = "AbortError";
  return e;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(aborted());
    const t = setTimeout(() => { cleanup(); resolve(); }, ms);
    const onAbort = () => { cleanup(); reject(aborted()); };
    const cleanup = () => { clearTimeout(t); signal?.removeEventListener("abort", onAbort); };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function withTimeout(signal, ms) {
  const t = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, t]) : t;
}

export async function probeComfy(cfg, signal, timeoutMs = 5000) {
  const res = await fetch(cfg.comfyUrl + "/system_stats", { signal: withTimeout(signal, timeoutMs) });
  if (!res.ok) throw new Error(`ComfyUI /system_stats 返回 ${res.status}`);
  return await res.json();
}

export async function ensureRunning(cfg, signal) {
  try {
    return { started: false, stats: await probeComfy(cfg, signal, 4000) };
  } catch { /* 未运行，尝试启动 */ }
  if (!cfg.launchIfStopped) throw new Error("ComfyUI 没有在运行，且 launchIfStopped=false；请先启动 ComfyUI 或打开 launchIfStopped。");
  if (!isLocalUrl(cfg.comfyUrl)) throw new Error(`ComfyUI 服务不可达（${cfg.comfyUrl}）；该地址不是本机，插件不会自动启动远端服务。`);
  if (!existsSync(cfg.pythonExe)) throw new Error(`找不到 ComfyUI 的 Python：${cfg.pythonExe}。请检查插件配置 pythonExe。`);
  if (!existsSync(cfg.mainPy)) throw new Error(`找不到 ComfyUI 的 main.py：${cfg.mainPy}。请检查插件配置 mainPy。`);

  let host = "127.0.0.1", port = 8188;
  try {
    const u = new URL(cfg.comfyUrl);
    if (u.port) port = Number(u.port);
    if (u.hostname === "localhost") host = "127.0.0.1";
  } catch { /* 默认 */ }

  const logPath = path.join(cfg.comfyDir, "comfy-plugin.log");
  let fd = -1;
  try { fd = openSync(logPath, "a"); } catch { fd = -1; }
  let child;
  try {
    child = spawn(cfg.pythonExe, ["-s", cfg.mainPy, "--listen", host, "--port", String(port)], {
      cwd: cfg.comfyDir,
      env: { ...process.env, PYTHONUTF8: "1" },
      detached: true,
      windowsHide: true,
      stdio: ["ignore", fd >= 0 ? fd : "ignore", fd >= 0 ? fd : "ignore"]
    });
  } catch (e) {
    if (fd >= 0) try { closeSync(fd); } catch {}
    throw new Error(`启动 ComfyUI 失败：${e?.message ?? e}`);
  } finally {
    if (fd >= 0) try { closeSync(fd); } catch {}
  }
  child.unref();

  const deadline = Date.now() + cfg.startupTimeoutSeconds * 1000;
  while (Date.now() < deadline) {
    await sleep(2000, signal);
    if (child.exitCode !== null) {
      throw new Error(`ComfyUI 进程启动后立即退出（exit ${child.exitCode}）。日志：${logPath}。也可以手动运行 D:\\ComfyUI-AKI\\ComfyUI启动器.exe。`);
    }
    try {
      const stats = await probeComfy(cfg, signal, 3000);
      return { started: true, stats, logPath };
    } catch { /* 继续等 */ }
  }
  throw new Error(`等待 ComfyUI 启动超时（${cfg.startupTimeoutSeconds} 秒）。日志：${logPath}。请检查端口/模型加载，或手动运行 ComfyUI启动器.exe。`);
}

function compact(value, max = 1600) {
  let s;
  try { s = typeof value === "string" ? value : JSON.stringify(value); } catch { s = String(value); }
  if (s === undefined) s = String(value);
  return s.length > max ? s.slice(0, max) + "…" : s;
}

function promptError(json) {
  const parts = [];
  if (json?.error) parts.push("error=" + compact(json.error));
  if (json?.node_errors && typeof json.node_errors === "object" && Object.keys(json.node_errors).length > 0) parts.push("node_errors=" + compact(json.node_errors));
  return parts.length ? parts.join("; ") : compact(json);
}

function historyError(entry) {
  const messages = entry?.status?.messages;
  if (Array.isArray(messages)) {
    for (const m of messages) {
      if (Array.isArray(m) && m[0] === "execution_error") {
        const d = m[1] || {};
        return `ComfyUI 执行出错（节点 ${d.node_id ?? "?"} / ${d.node_type ?? "?"}）：${d.exception_message ?? d.exception_type ?? compact(d)}`;
      }
    }
  }
  return "ComfyUI 执行失败：" + compact(entry?.status ?? entry);
}

export async function submitAndWait(cfg, workflow, timeoutMs, signal) {
  const clientId = randomUUID();
  const body = JSON.stringify({ prompt: workflow, client_id: clientId });
  const res = await fetch(cfg.comfyUrl + "/prompt", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body,
    signal: withTimeout(signal, 30000)
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { throw new Error(`ComfyUI /prompt 返回非 JSON（${res.status}）：${text.slice(0, 500)}`); }
  const nodeErrors = json?.node_errors;
  const hasNodeErrors = nodeErrors && typeof nodeErrors === "object" && Object.keys(nodeErrors).length > 0;
  if (!res.ok || json?.error || hasNodeErrors) throw new Error(`ComfyUI 拒绝了工作流：${promptError(json)}`);
  const promptId = json?.prompt_id;
  if (!promptId) throw new Error("ComfyUI /prompt 没有返回 prompt_id：" + compact(json));

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await sleep(1500, signal);
    let history;
    try {
      const r = await fetch(cfg.comfyUrl + "/history/" + encodeURIComponent(promptId), { signal: withTimeout(signal, 10000) });
      if (!r.ok) continue;
      history = await r.json();
    } catch (e) {
      if (e?.name === "AbortError") throw e;
      continue;
    }
    const entry = history?.[promptId];
    if (!entry) continue;
    if (entry.status?.status_str === "error") throw new Error(historyError(entry));
    return { promptId, entry };
  }
  throw new Error(`等待 ComfyUI 出图超时（${Math.round(timeoutMs / 1000)} 秒）；任务可能仍在队列中，prompt_id=${promptId}`);
}

export function collectImages(entry) {
  const images = [];
  const outputs = entry?.outputs;
  if (outputs && typeof outputs === "object") {
    for (const [nodeId, out] of Object.entries(outputs)) {
      if (Array.isArray(out?.images)) {
        for (const img of out.images) {
          if (img && typeof img.filename === "string") images.push({ nodeId, filename: img.filename, subfolder: img.subfolder ?? "", type: img.type ?? "output" });
        }
      }
    }
  }
  if (images.length === 0) throw new Error("ComfyUI 没有返回图片；请检查工作流是否包含 SaveImage 输出节点。");
  return images;
}

async function uniquePath(dir, filename) {
  const base = path.basename(filename);
  const ext = path.extname(base);
  const stem = base.slice(0, base.length - ext.length);
  let target = path.join(dir, base);
  for (let i = 1; existsSync(target) && i < 10000; i++) target = path.join(dir, `${stem}-${i}${ext}`);
  return target;
}

export async function downloadImages(cfg, images, outputDir, signal) {
  await mkdir(outputDir, { recursive: true });
  const files = [];
  for (const img of images) {
    const q = `filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder || "")}&type=${encodeURIComponent(img.type || "output")}`;
    const r = await fetch(cfg.comfyUrl + "/view?" + q, { signal: withTimeout(signal, 120000) });
    if (!r.ok) throw new Error(`取图失败（${r.status}）：${img.filename}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const target = await uniquePath(outputDir, img.filename);
    await writeFile(target, buf);
    files.push({ path: target, nodeId: img.nodeId, comfyFilename: img.filename });
  }
  return files;
}

function localDate() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

export function resolveOutputDir(requested, cfg, cwd) {
  if (typeof requested === "string" && requested.trim() !== "") return path.resolve(cwd, requested.trim());
  if (cfg.outputDir !== "") return path.resolve(cwd, cfg.outputDir);
  return path.join(cwd, "output", "comfy-aki", localDate());
}

export function describeStats(stats) {
  const sys = stats?.system ?? {};
  const devices = Array.isArray(stats?.devices) ? stats.devices : [];
  return {
    comfyuiVersion: sys.comfyui_version ?? null,
    pythonVersion: sys.python_version ?? null,
    devices: devices.map((d) => ({ name: d.name ?? null, type: d.type ?? null, vramTotal: d.vram_total ?? null, vramFree: d.vram_free ?? null }))
  };
}
