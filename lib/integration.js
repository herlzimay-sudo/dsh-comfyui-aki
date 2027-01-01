/**
 * dsh-comfyui-aki / integration — 给写作助手（dsh-novel-writer）预留的进程内集成 API。
 *
 * 使用方式（未来融合版或独立桥接插件）：
 *   import { createIllustrator } from "dsh-comfyui-aki/integration";
 *   const painter = createIllustrator({ comfyDir: "D:\\ComfyUI-AKI" });
 *   const result = await painter.draw({ preset: "manhwa", prompt: "...", outputDir });
 *
 * 约束：本模块不依赖 DSH 运行时，也不读取会话；所有参数必须由调用方传入。
 * 它只复用 comfy_draw 的同一套工作流、固定参数与落盘逻辑。
 */
import path from "node:path";
import { existsSync } from "node:fs";
import { rename } from "node:fs/promises";
import { PRESETS, guideFor } from "./presets.js";
import { drawWithConfig } from "./run.js";
import { probeComfy, describeStats, resolveConfig } from "./comfy.js";

export const INTEGRATION_VERSION = 1;
export const TOOL_NAME = "comfy_draw";

function cleanName(name) {
  return String(name ?? "").replace(/[\\/:*?"<>|\r\n]/g, "").replace(/[.\s]+$/g, "").trim();
}

export function createIllustrator(config = {}) {
  const cfg = resolveConfig(config);
  let api;
  api = {
    version: INTEGRATION_VERSION,
    toolName: TOOL_NAME,
    presets: () => Object.keys(PRESETS),
    guide: (preset) => guideFor(preset),
    async status({ signal } = {}) {
      try {
        const stats = await probeComfy(cfg, signal, 5000);
        return { running: true, url: cfg.comfyUrl, ...describeStats(stats) };
      } catch (e) {
        return { running: false, url: cfg.comfyUrl, error: String(e?.message ?? e) };
      }
    },
    /** 与 comfy_draw 工具完全相同的调用面；额外接受 signal 与 cwd。 */
    async draw(input = {}) {
      const { signal, cwd, ...args } = input;
      return await drawWithConfig(config, args, { signal, cwd: cwd ?? process.cwd() });
    },
    /** 小说配图目录：<bookDir>/<chapterLabel>-配图（与交接书 A5 的存图规范一致）。 */
    chapterDir({ bookDir, chapterLabel }) {
      if (!bookDir) throw new Error("chapterDir: bookDir 不能为空");
      if (!chapterLabel) throw new Error("chapterDir: chapterLabel 不能为空");
      return path.join(bookDir, cleanName(chapterLabel) + "-配图");
    },
    /**
     * 按章节出图：outputDir 省略时用 chapterDir()；name 给出时把第一张图重命名为 name.png。
     * 返回值与 draw() 相同。
     */
    async drawForChapter(input = {}) {
      const { bookDir, chapterLabel, name, ...rest } = input;
      const outputDir = input.outputDir || (bookDir ? api.chapterDir({ bookDir, chapterLabel }) : "");
      if (!outputDir) throw new Error("drawForChapter: 需要 outputDir，或 bookDir + chapterLabel");
      const result = await api.draw({ ...rest, outputDir, filenamePrefix: input.filenamePrefix || "comfy" });
      if (name && result.files?.length) {
        const first = result.files[0];
        const ext = path.extname(first) || ".png";
        const stem = cleanName(name).replace(/\.(png|jpe?g|webp)$/i, "") || "illustration";
        let target = path.join(outputDir, stem + ext);
        for (let i = 1; existsSync(target) && i < 10000; i++) target = path.join(outputDir, `${stem}-${i}${ext}`);
        await rename(first, target);
        result.files[0] = target;
      }
      return result;
    }
  };
  return api;
}

export default createIllustrator;
