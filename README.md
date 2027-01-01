# dsh-comfyui-aki

给 DeepSeek Harness（DSH）用的本地 ComfyUI-AKI 一键绘图插件。把 `D:\ComfyUI-AKI` 里已经调好的 7 套工作流封装成 3 个模型工具，AI 不需要读 38KB 的交接书，也不用手动打开 ComfyUI 界面。

![Manhwa 预设实机出图](./docs/comfy-aki-preview.png)

## 工具

| 工具 | 作用 |
| --- | --- |
| `comfy_draw` | 一键出图：按 preset 提交固定工作流、等待完成、下载图片到当前工作区并返回绝对路径。首次调用会自动启动本地 ComfyUI（约 30-60 秒）。 |
| `comfy_guide` | 读取某个 preset 的提示词写法、固定参数、默认负面、示例与 LoRA 槽位；省略 preset 时返回 7 套列表与选择规则。 |
| `comfy_status` | 检查 ComfyUI 是否在线、版本和显卡；只探活，不启动。 |

同时注册一个模型技能 `comfy-aki`：告诉 AI 何时用哪个 preset、先看 guide、出图后如何回报路径。

## 内置 preset（固定参数不要改）

| preset | 用途 | 模型 | 步数 / CFG | 采样器 / 调度器 | 尺寸 | LoRA 槽 |
| --- | --- | --- | --- | --- | --- | --- |
| `zimage` | 常规写实人像、氛围照片（自然语言） | z_image_turbo_int8_convrot | 8 / 1.0 | res_multistep / simple | 1024×1024 | 无 |
| `pony` | 真人写实、复杂表情姿态（Pony 标签） | CyberRealisticPony_V18.0_F16 | 30 / 5.0 | dpmpp_2m / karras | 832×1216 | 3 |
| `wai` | 动漫主力（booru 标签） | waiNSFWIllustrious_v140 | 28 / 6.0 | euler_ancestral / normal | 832×1216 | 3 |
| `anime` | TV 动画截图风（赛璐璐） | animeScreenshotMerge_v40 | 26 / 3.0 | euler_ancestral / normal | 1024×1024 | 3 |
| `manhwa` | 韩漫 / 成熟稳重半写实（首推） | manhwaStyle_v20 | 28 / 5.5 | dpmpp_2m_sde / karras | 832×1216 | 3 |
| `hassaku` | 伪3D 油润肉感 | hassakuXLIllustrious_v34 | 28 / 6.0 | euler_ancestral / normal | 832×1216 | 3 |
| `scenery` | 风景 / 游戏背景 | waiNSFWIllustrious_v140 | 28 / 6.0 | euler_ancestral / normal | 1344×768 | 3 |

所有 Checkpoint 系工作流的 CLIP 跳过层固定 -2；`zimage` 走 `UNETLoader → ModelSamplingAuraFlow → KSampler`，负面用 `ConditioningZeroOut` 顶掉。各 preset 的默认负面、LoRA 槽位与提示词写法由 `comfy_guide` 返回。

## 安装

### 方式一：DSH 插件管理器（推荐）

在 DSH 的 **插件 → 添加插件 → 安装本地目录**，选择本仓库目录；或在本机用：

```powershell
# 在 profile 中安装本地目录（绝对路径）
dsh plugin --profile desktop add link:D:\修复用工作区\dsh-comfyui-aki
```

安装后按提示重启/刷新 DSH。在插件页确认 `ComfyUI-AKI 一键绘图` 已启用。

### 方式二：GitHub 仓库（发布后）

```powershell
dsh plugin --profile desktop add github:herlzimay-sudo/dsh-comfyui-aki#main
```

## 配置

默认配置写在 `cordis.patch.yml` 的 `comfyui-aki` 行里：

```yaml
- id: comfyui-aki
  config:
    comfyUrl: 'http://127.0.0.1:8188'
    comfyDir: 'D:\ComfyUI-AKI'
    pythonExe: 'D:\ComfyUI-AKI\python\python.exe'
    mainPy: 'D:\ComfyUI-AKI\ComfyUI\main.py'
    launchIfStopped: true
    startupTimeoutSeconds: 120
    generationTimeoutSeconds: 240
    outputDir: ''
```

| 配置 | 说明 |
| --- | --- |
| `comfyUrl` | ComfyUI 服务地址，默认 `http://127.0.0.1:8188` |
| `comfyDir` | `D:\ComfyUI-AKI`（启动 ComfyUI 的工作目录） |
| `pythonExe` / `mainPy` | 自动启动用的 Python 与 `main.py` |
| `launchIfStopped` | 服务未运行时是否自动启动（仅本机地址） |
| `startupTimeoutSeconds` | 等待 ComfyUI 就绪的秒数 |
| `generationTimeoutSeconds` | 等待单次出图的秒数 |
| `outputDir` | 默认保存目录；空 = 当前会话工作区的 `output/comfy-aki/<日期>/` |

## 使用示例

用户说「画一张雨夜霓虹街景」时，AI 会：

1. 调 `comfy_guide({ preset: "scenery" })` 看规则；
2. 写符合该体系的 prompt（例如 `scenery, landscape, no humans, wide shot, panorama, ...`，必要时开 `CybAniArc` LoRA）；
3. 调 `comfy_draw({ preset: "scenery", prompt, seed, loras: [{ slot: 3, strength: 1.0 }] })`；
4. 把返回的绝对路径告诉用户。

`comfy_draw` 的参数只有：`preset`、`prompt`、`negative`（省略用默认负面）、`seed`、`loras`（按槽位覆盖）、`outputDir`、`filenamePrefix`。步数、CFG、采样器、调度器和尺寸不接受覆盖。

## 给写作助手预留的集成 API

本包导出 `./integration`，给后续 `dsh-novel-writer` 融合版或桥接插件使用；当前初始版没有修改写作助手。

```js
import { createIllustrator } from "dsh-comfyui-aki/integration";

const painter = createIllustrator({ comfyDir: "D:\\ComfyUI-AKI" });
const result = await painter.drawForChapter({
  bookDir: "D:\\书库\\novels\\某书",
  chapterLabel: "第12章",
  name: "画面一_雨夜街头",
  preset: "manhwa",
  prompt: "...",
  seed: 123
});
// result.files -> ["D:\\书库\\novels\\某书\\第12章-配图\\画面一_雨夜街头.png"]
```

- `createIllustrator(config)` 返回 `{ version, toolName, presets(), guide(), status(), draw(), chapterDir(), drawForChapter() }`。
- `draw()` 与 `comfy_draw` 参数一致，额外接受 `signal` / `cwd`。
- `chapterDir({ bookDir, chapterLabel })` 输出 `<bookDir>/<chapterLabel>-配图`，与交接书 A5 的存图规范一致。
- `drawForChapter()` 会在该目录出图，并在给了 `name` 时把第一张图重命名为 `<name>.png`。
- `INTEGRATION_VERSION = 1`；以后升级接口时递增。

## 测试

```powershell
node test/graphs.test.mjs
# dsh-comfyui-aki graph tests passed (7 presets, LoRA overrides, integration API)
```

测试只校验工作流图与规则，不会调用 GPU。实际出图需要 ComfyUI 服务与对应模型文件（本机 `D:\ComfyUI-AKI\ComfyUI\models` 已具备）。

## 当前范围

- 只覆盖交接书里的 7 套文生图 preset；图生图、局部重绘、视频、高清放大暂未纳入。
- `zimage` 的 API 工作流没有 LoRA 槽；需要 Z-Image LoRA 时请用 ComfyUI 原界面。
- 生成结果同时保留在 ComfyUI 的 `output/`，并复制一份到 `outputDir`。

## 许可

MIT。模型与 LoRA 的许可遵循各自作者/来源，本插件不重新分发模型文件。
