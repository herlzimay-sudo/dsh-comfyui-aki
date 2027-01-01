/**
 * 共享出图实现：DSH 工具与写作助手集成 API 都走这里。
 */
import { buildGraph, PRESETS } from "./presets.js";
import { ensureRunning, submitAndWait, collectImages, downloadImages, resolveOutputDir, resolveConfig } from "./comfy.js";

export async function drawWithConfig(config, args, { signal, cwd } = {}) {
  const presetKey = String(args?.preset ?? "manhwa");
  if (!Object.prototype.hasOwnProperty.call(PRESETS, presetKey)) throw new Error(`未知 preset: ${presetKey}`);
  const prompt = String(args?.prompt ?? "").trim();
  if (!prompt) throw new Error("prompt 不能为空");
  const preset = PRESETS[presetKey];
  const built = buildGraph(presetKey, {
    prompt,
    negative: args?.negative,
    seed: args?.seed,
    loras: args?.loras,
    filenamePrefix: args?.filenamePrefix
  });
  const cfg = resolveConfig(config);
  const startedAt = Date.now();
  const run = await ensureRunning(cfg, signal);
  const gen = await submitAndWait(cfg, built.prompt, cfg.generationTimeoutSeconds * 1000, signal);
  const images = collectImages(gen.entry);
  const base = cwd || process.cwd();
  const outputDir = resolveOutputDir(args?.outputDir, cfg, base);
  const files = await downloadImages(cfg, images, outputDir, signal);
  return {
    ok: true,
    preset: presetKey,
    label: preset.label,
    model: preset.model,
    prompt: built.meta.prompt,
    negative: built.meta.negative,
    seed: built.meta.seed,
    promptId: gen.promptId,
    files: files.map((f) => f.path),
    outputDir,
    elapsedMs: Date.now() - startedAt,
    serverStarted: run.started,
    fixed: preset.fixed,
    loras: built.meta.loras.map((l) => ({ slot: l.slot, name: l.name, strength: l.strength, trigger: l.trigger }))
  };
}
