/**
 * dsh-comfyui-aki — 本地 ComfyUI-AKI 一键绘图插件。
 * 工具：comfy_draw（一键出图）、comfy_guide（提示词/参数规则）、comfy_status（探活）。
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { guideFor, PRESETS, LORA_CATALOG } from "./presets.js";
import { describeStats, probeComfy, resolveConfig } from "./comfy.js";
import { drawWithConfig } from "./run.js";

export const name = "comfyui-aki";
export const inject = ["tools"];

const SKILL_NAME = "comfy-aki";
const SKILL_DESCRIPTION = "本地 ComfyUI-AKI 一键绘图（dsh-comfyui-aki）：用 comfy_draw 直接出图；内置 7 套工作流与提示词规则，不需要读交接书。";
const SKILL_WHEN_TO_USE = "用户要画图、配图、封面、设定图、表情包、风景背景，或提到 ComfyUI / 本地绘图 / 出图时";
const SKILL_BODY_URL = new URL("../skills/comfy-aki/SKILL.md", import.meta.url);
const SKILL_INVOCATION = { modelInvocable: true, userInvocable: true };
const SKILL_RESOURCE_BASE = { kind: "directory", path: fileURLToPath(new URL("../skills/comfy-aki/", import.meta.url)) };

function stripSkillFrontmatter(markdown) {
  const text = String(markdown);
  if (!text.startsWith("---")) return text;
  const end = text.indexOf("\n---", 3);
  return end === -1 ? text : text.slice(end + 4).replace(/^\s*\n/, "");
}

const skillProvider = {
  name: "comfy-aki",
  list: () => Promise.resolve([{
    name: SKILL_NAME,
    description: SKILL_DESCRIPTION,
    whenToUse: SKILL_WHEN_TO_USE,
    invocation: SKILL_INVOCATION,
    source: "custom",
    provider: "comfy-aki",
    rank: 600,
    resourceBase: SKILL_RESOURCE_BASE,
    locator: SKILL_BODY_URL
  }]),
  async get() {
    return {
      name: SKILL_NAME,
      description: SKILL_DESCRIPTION,
      whenToUse: SKILL_WHEN_TO_USE,
      invocation: SKILL_INVOCATION,
      source: "custom",
      provider: "comfy-aki",
      resourceBase: SKILL_RESOURCE_BASE,
      content: stripSkillFrontmatter(await readFile(SKILL_BODY_URL, "utf8"))
    };
  }
};

const textBlock = (text) => [{ type: "text", text }];

function formatCatalog() {
  const lines = ["可选 LoRA（用 comfy_draw 的 loras 按槽位覆盖；name 可省略=保留槽位默认）："];
  for (const item of LORA_CATALOG) {
    lines.push(`- ${item.name}：触发词 ${item.trigger || "（无）"}；推荐强度 ${item.strength}`);
  }
  return lines.join("\n");
}

function formatGuide(value) {
  const out = [];
  if (value.selection) {
    out.push("可用 preset（comfy_draw 的 preset 参数）：");
    for (const p of value.selection) out.push(`- ${p.preset}（${p.label}）：${p.use}；提示词体系=${p.style}`);
    out.push("", "选择规则：");
    for (const r of value.rules) out.push("- " + r);
    out.push("", formatCatalog());
    return out.join("\n");
  }
  out.push(`preset: ${value.preset}（${value.label}）`);
  out.push(`用途: ${value.use}`);
  out.push(`提示词体系: ${value.style}`);
  out.push(`模型: ${value.model}`);
  const f = value.fixed;
  out.push(`固定参数: steps=${f.steps}, cfg=${f.cfg}, sampler=${f.sampler}, scheduler=${f.scheduler}, size=${f.width}x${f.height}${f.clipSkip ? ", clipSkip=" + f.clipSkip : ""}`);
  out.push("", "提示词规则：");
  for (const r of value.rules) out.push("- " + r);
  if (value.defaultNegative) out.push("", "默认负面（negative 省略时使用）：", value.defaultNegative);
  else out.push("", "默认负面：无（zimage 会忽略 negative）。");
  out.push("", "正向示例（只作写法参考，按用户画面改写）：", value.examplePositive);
  if (value.loras?.length) {
    out.push("", "LoRA 槽位（默认强度 0=关闭）：");
    for (const l of value.loras) out.push(`- 槽 ${l.slot}: ${l.name}；触发词 ${l.trigger || "（无）"}；${l.note || ""}`);
    out.push("", formatCatalog());
  } else {
    out.push("", "本 preset 没有可用的 LoRA 槽位。");
  }
  return out.join("\n");
}

function formatStatus(v) {
  if (v.running) {
    const dev = v.devices?.length ? v.devices.map(d => `${d.name ?? "GPU"}（显存 ${d.vramTotal ?? "?"}）`).join("；") : "未报告显卡";
    return `ComfyUI 在线：${v.url}；版本 ${v.comfyuiVersion ?? "未知"}；${dev}。`;
  }
  return `ComfyUI 未运行：${v.error}。\n调用 comfy_draw 时插件会自动启动（约 30-60 秒）；也可以手动运行 D:\\ComfyUI-AKI\\ComfyUI启动器.exe。`;
}

export function apply(ctx, config = {}) {
  ctx.tools.register({
    name: "comfy_status",
    description: "检查本地 ComfyUI-AKI 是否在线、版本和显卡。只探活，不启动服务；comfy_draw 会自动启动。",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    output: {
      schema: { type: "object", additionalProperties: true },
      render: (_args, value) => textBlock(formatStatus(value))
    },
    async execute(_args, exec) {
      const cfg = resolveConfig(config);
      try {
        const stats = await probeComfy(cfg, exec?.signal, 5000);
        return { running: true, url: cfg.comfyUrl, ...describeStats(stats) };
      } catch (e) {
        return {
          running: false, url: cfg.comfyUrl, error: String(e?.message ?? e),
          config: { comfyDir: cfg.comfyDir, pythonExe: cfg.pythonExe, mainPy: cfg.mainPy },
          hint: "调用 comfy_draw 会自动启动 ComfyUI（约 30-60 秒）；也可以运行 D:\\ComfyUI-AKI\\ComfyUI启动器.exe。"
        };
      }
    }
  });

  ctx.tools.register({
    name: "comfy_guide",
    description: "读取内置 7 套 ComfyUI-AKI 工作流的提示词写法、固定参数、默认负面、LoRA 槽位与 LoRA 目录。画图前先调用本工具（只看对应 preset），不要读 D:\\ComfyUI-AKI\\AI作画交接说明书.md。",
    parameters: {
      type: "object",
      properties: {
        preset: { type: "string", enum: Object.keys(PRESETS), description: "要查看的 preset；省略则返回全部 preset 列表和选择规则。" }
      },
      additionalProperties: false
    },
    output: {
      schema: { type: "object", additionalProperties: true },
      render: (_args, value) => textBlock(formatGuide(value))
    },
    async execute(args) {
      const preset = args?.preset;
      if (preset !== undefined) {
        if (typeof preset !== "string" || !Object.prototype.hasOwnProperty.call(PRESETS, preset)) throw new Error(`未知 preset: ${preset}`);
      }
      return guideFor(preset);
    }
  });

  ctx.tools.register({
    name: "comfy_draw",
    description: "用本地 ComfyUI-AKI 直接出图并把图片下载到工作区。首次调用会探活并自动启动 ComfyUI（约 30-60 秒）；出图约 20-40 秒/张。步数/CFG/采样器/分辨率按 preset 固定，只允许改 prompt、negative、seed、LoRA 槽位、文件名前缀与保存目录。画之前先用 comfy_guide 看该 preset 的提示词写法。",
    timeoutMs: 420000,
    parameters: {
      type: "object",
      properties: {
        preset: { type: "string", enum: Object.keys(PRESETS), description: "工作流：zimage=Z-Image真人写实；pony=CyberRealisticPony真人；wai=WAI二次元；anime=番剧截图风；manhwa=韩漫半写实(首推)；hassaku=伪3D肉感；scenery=风景背景。省略默认 manhwa。" },
        prompt: { type: "string", description: "正向提示词；必须先看 comfy_guide 对应 preset 的写法。" },
        negative: { type: "string", description: "负向提示词；省略时用该 preset 的默认负面（zimage 会忽略）。" },
        seed: { type: "integer", description: "随机种子；省略或 -1 表示随机。" },
        loras: {
          type: "array",
          description: "按槽位覆盖 LoRA（可选）。每项 {slot:1-3, name?, strength?}；strength 同时设置 model/clip，0=关闭；默认槽位见 comfy_guide。",
          items: {
            type: "object",
            properties: {
              slot: { type: "integer", minimum: 1, maximum: 3 },
              name: { type: "string" },
              strength: { type: "number", minimum: 0, maximum: 2.5 }
            },
            required: ["slot"],
            additionalProperties: false
          }
        },
        outputDir: { type: "string", description: "保存目录；省略=工作区 output/comfy-aki/<日期>/。相对路径相对当前会话工作区。" },
        filenamePrefix: { type: "string", description: "ComfyUI 输出文件名前缀；省略 comfy-aki/<preset>。" }
      },
      required: ["prompt"],
      additionalProperties: false
    },
    output: {
      schema: { type: "object", additionalProperties: true },
      render: (_args, value) => {
        const lines = [
          `已生成 ${value.files.length} 张图（${value.label}，preset=${value.preset}，seed=${value.seed}，用时 ${(value.elapsedMs / 1000).toFixed(1)} 秒）`,
          ...value.files.map((f) => "- " + f),
          `保存目录：${value.outputDir}`,
          `ComfyUI prompt_id：${value.promptId}`
        ];
        return textBlock(lines.join("\n"));
      }
    },
    async execute(args, exec) {
      return await drawWithConfig(config, args, {
        signal: exec?.signal,
        cwd: exec?.agent?.session?.header?.cwd ?? process.cwd()
      });
    }
  });

  if (ctx && typeof ctx.inject === "function") {
    ctx.inject(["skills"], (sctx) => {
      if (!sctx || !sctx.skills || typeof sctx.skills.registerProvider !== "function") return;
      try { sctx.skills.registerProvider(() => skillProvider); }
      catch (error) { console.warn("[dsh-comfyui-aki] skill provider registration failed:", error instanceof Error ? error.message : String(error)); }
    });
  }
}
