---
name: comfy-aki
description: 本地 ComfyUI-AKI 一键绘图：用 comfy_draw 直接出图；内置 7 套工作流与提示词规则，不需要读交接书。
---

# ComfyUI-AKI 一键绘图

用户要画图、配图、封面、设定图、表情包或风景背景时，直接调用 `comfy_draw` 出图；**不要**让用户自己开 ComfyUI 界面，也**不要**读 `D:\ComfyUI-AKI\AI作画交接说明书.md`（那是 38KB 的完整手册，本技能和 `comfy_guide` 已覆盖出图所需的规则）。

## 工作流

1. 选 preset（不确定就先调用 `comfy_guide({})` 看列表与选择规则）：
   - `zimage`：写实人像/氛围照片，自然语言，1024²，8 步。
   - `pony`：真人写实/复杂表情姿态，Pony 标签，832×1216，30 步。
   - `wai`：动漫主力，booru 标签，832×1216，28 步。
   - `anime`：TV 动画截图风，正向必须以 `anime coloring` 开头，1024²，26 步。
   - `manhwa`：韩漫/半写实（首推），832×1216，28 步。
   - `hassaku`：伪3D油润肉感，832×1216，28 步；质量词放最后，禁用 highres/absurdres/newest，负面必须含 signature。
   - `scenery`：风景/游戏背景，1344×768，28 步；室外绝对不能用 VNBG LoRA。
2. 调用 `comfy_guide({ preset })` 读取该体系的提示词写法、默认负面、LoRA 槽位与示例。**不要照搬其他体系的写法。**
3. 写 prompt（必须符合对应体系），需要时用 `loras: [{slot, name?, strength?}]` 开关/调整 LoRA。
4. 调用 `comfy_draw({ preset, prompt, negative?, seed?, loras?, outputDir?, filenamePrefix? })`。
   - 首次调用会探测 ComfyUI；未运行时自动启动（约 30-60 秒），出图约 20-40 秒。
   - 工具会把图下载到当前工作区（默认 `output/comfy-aki/<日期>/`），并返回绝对路径。
5. 把工具返回的路径告诉用户。**没有调用工具就不要声称已出图**；用户明确说「只要提示词/我自己跑」时才只输出提示词。

## 硬约束

- `comfy_draw` 不暴露 steps / cfg / sampler / scheduler / 尺寸；它们按 preset 固定，照抄工作流，不要试图改。
- 只有 `prompt`、`negative`、`seed`、LoRA 槽位、`filenamePrefix`、`outputDir` 可改。
- `zimage` 不支持负面；它的 negative 会被忽略。
- 用户要小说章节目配图时，按交接书 A5：输出到该章节的 `第XX章-配图/`，文件名如 `画面一_<场景简述>.png`；用 `outputDir` 与 `filenamePrefix` 指定，必要时把返回文件重命名。
- 如果需求与 7 套 preset 都不匹配，明确告诉用户最接近的是哪套，不要编造模型/参数。

## 诊断

- 出图失败时先看工具错误；需要确认服务状态时调用 `comfy_status`。
- ComfyUI 路径/端口问题：配置在 `cordis.patch.yml`（`comfyUrl`、`comfyDir`、`pythonExe`、`mainPy`）。
