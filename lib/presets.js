// 由交接书（AI作画交接说明书.md）与 ComfyUI 工作流整理；固定参数不要改。
import { randomInt } from "node:crypto";

export const PRESETS = {
  "zimage": {
    "label": "Z-Image-Turbo 真人写实",
    "use": "常规写实人像、氛围照片（自然语言，不支持负面）",
    "style": "自然语言",
    "kind": "zimage",
    "model": "z_image_turbo_int8_convrot.safetensors",
    "fixed": {
      "steps": 8,
      "cfg": 1,
      "sampler": "res_multistep",
      "scheduler": "simple",
      "width": 1024,
      "height": 1024,
      "clipSkip": null
    },
    "defaultNegative": "",
    "examplePositive": "A young East Asian woman with long dark hair, wearing a cream knit sweater, sitting by a large window. Soft natural window light falls from the side, creating gentle shadows on her face. She looks calm and slightly pensive. Shot on Canon EOS R5 with 85mm f/1.4 lens, shallow depth of field, creamy background blur. Detailed skin texture, visible pores, individual hair strands, catchlight in her eyes. Warm muted color palette, editorial portrait photography.",
    "loras": [],
    "rules": [
      "写句子，不堆标签；80~250 词，聚焦 3~5 个视觉概念。",
      "不写负面提示词；把手/结构等约束写进正向（例如 hands naturally relaxed, accurate fingers）。",
      "支持中文；不支持 (tag:1.4) 权重语法，重要的词放句子前面。",
      "相机/镜头/胶片型号和光线描述最有效；不要套用 Pony 或 booru 标签体系。",
      "本 preset 的负面参数会被忽略（工作流固定用 ConditioningZeroOut）。"
    ]
  },
  "pony": {
    "label": "CyberRealisticPony 真人写实",
    "use": "真人 NSFW、复杂表情姿态（Pony 标签体系）",
    "style": "Pony 标签",
    "kind": "checkpoint",
    "model": "CyberRealisticPony_V18.0_F16.safetensors",
    "fixed": {
      "steps": 30,
      "cfg": 5,
      "sampler": "dpmpp_2m",
      "scheduler": "karras",
      "width": 832,
      "height": 1216,
      "clipSkip": -2
    },
    "defaultNegative": "score_1, score_2, score_3, score_4, score_5, score_6, source_cartoon, source_anime, source_furry, worst quality, low quality, bad anatomy, bad hands, extra fingers, missing fingers, fused fingers, watermark, text, signature, blurry",
    "examplePositive": "score_9, score_8_up, score_7_up, source_photo, rating_questionable, 1girl, solo, close-up, (rolling_eyes:1.6), (looking_up:1.4), annoyed, displeased, frowning, realistic, detailed, soft lighting",
    "loras": [
      {
        "slot": 1,
        "name": "Prolapse v1 - Pony.safetensors",
        "strength": 0,
        "trigger": "anal prolapse / vaginal prolapse",
        "note": "小体型 0.9/0.9；大体型 1.1/1.1；只写触发词，不与其他下体 LoRA 同用"
      },
      {
        "slot": 2,
        "name": "qos_tattoo.safetensors",
        "strength": 0,
        "trigger": "qos tattoo",
        "note": "常用 0.9"
      },
      {
        "slot": 3,
        "name": "anal_gape_slider.safetensors",
        "strength": 0,
        "trigger": "anal gape",
        "note": "常用 0.9"
      }
    ],
    "rules": [
      "固定前缀：score_9, score_8_up, score_7_up；真人加 source_photo，并写 rating_explicit / rating_questionable / rating_safe。",
      "用 BREAK 分段隔离概念；支持 (tag:1.4) 权重语法。",
      "负面词必需；默认负面已按工作流给出。",
      "不要把 Illustrious 的 quality 词堆法照搬过来；Pony 分数前缀是画质关键。"
    ]
  },
  "wai": {
    "label": "WAI-NSFW-Illustrious 二次元",
    "use": "动漫主力（booru 标签体系）",
    "style": "booru 标签",
    "kind": "checkpoint",
    "model": "waiNSFWIllustrious_v140.safetensors",
    "fixed": {
      "steps": 28,
      "cfg": 6,
      "sampler": "euler_ancestral",
      "scheduler": "normal",
      "width": 832,
      "height": 1216,
      "clipSkip": -2
    },
    "defaultNegative": "bad quality, worst quality, worst detail, sketch, censor, lowres, bad anatomy, bad hands, extra digits, fewer digits, missing fingers, fused fingers, jpeg artifacts, watermark, signature, username, text, error, blurry",
    "examplePositive": "masterpiece, best quality, amazing quality, very aesthetic, absurdres, newest, 1girl, solo, long_hair, black_hair, blue_eyes, sitting, hugging_own_legs, crossed_arms, looking_at_viewer, light_smile, white_shirt, barefoot, indoors, blurry_background, soft lighting",
    "loras": [
      {
        "slot": 1,
        "name": "10_ppshex-000004.safetensors",
        "strength": 0,
        "trigger": "10_ppshex",
        "note": "常用 0.7"
      },
      {
        "slot": 2,
        "name": "qos_tattoo.safetensors",
        "strength": 0,
        "trigger": "qos tattoo",
        "note": "常用 0.9"
      },
      {
        "slot": 3,
        "name": "anal_gape_slider.safetensors",
        "strength": 0,
        "trigger": "anal gape",
        "note": "常用 0.9"
      }
    ],
    "rules": [
      "固定前缀：masterpiece, best quality, amazing quality, very aesthetic, absurdres, newest。",
      "booru 标签用下划线；支持 (tag:1.4) 权重语法与 danbooru 艺术家标签（如 kubo_tite_(style)、murata_yuusuke）。",
      "负面词必需；默认负面已按工作流给出。",
      "若启用 Prolapse 类 LoRA：正向只写触发词，不要堆其他下体标签；负面末尾追加 cross-section, x-ray, anatomy, dissection, diagram, chart, transparent。"
    ]
  },
  "anime": {
    "label": "AnimeScreenshot 番剧风",
    "use": "TV 动画截图风（赛璐璐平涂）",
    "style": "booru 标签（番剧截图变体）",
    "kind": "checkpoint",
    "model": "animeScreenshotMerge_v40.safetensors",
    "fixed": {
      "steps": 26,
      "cfg": 3,
      "sampler": "euler_ancestral",
      "scheduler": "normal",
      "width": 1024,
      "height": 1024,
      "clipSkip": -2
    },
    "defaultNegative": "bad quality, worst quality, worst detail, sketch, censor, lowres, bad anatomy, bad hands, extra digits, fewer digits, jpeg artifacts, watermark, signature, username, text, 3d, realistic, photorealistic, oil painting",
    "examplePositive": "anime coloring, masterpiece, best quality, amazing quality, 1girl, solo, upper body, looking at viewer, brown hair, braided hair, twin braids, black school uniform, red ribbon, indoors, simple background, muted colors",
    "loras": [
      {
        "slot": 1,
        "name": "Bleach_TYBW_X1_1024_V2_SD8.safetensors",
        "strength": 0,
        "trigger": "",
        "note": "Bleach 画风常用 0.8"
      },
      {
        "slot": 2,
        "name": "qos_tattoo.safetensors",
        "strength": 0,
        "trigger": "qos tattoo",
        "note": "常用 0.9"
      },
      {
        "slot": 3,
        "name": "anal_gape_slider.safetensors",
        "strength": 0,
        "trigger": "anal gape",
        "note": "常用 0.9"
      }
    ],
    "rules": [
      "正向必须以 anime coloring 开头（硬性要求），否则风格走样。",
      "CFG 固定 3.0（插件已锁定），不要按常规动漫的 6-7 去写。",
      "负面必须含 3d, realistic, photorealistic, oil painting（默认负面已包含）。",
      "可用 anime screenshot / flat_color / retro_artstyle / muted_color / simple_background 增强截图感。"
    ]
  },
  "manhwa": {
    "label": "Manhwa 韩漫风",
    "use": "韩漫 / 成熟稳重半写实（首推）",
    "style": "booru 标签（韩漫变体）",
    "kind": "checkpoint",
    "model": "manhwaStyle_v20.safetensors",
    "fixed": {
      "steps": 28,
      "cfg": 5.5,
      "sampler": "dpmpp_2m_sde",
      "scheduler": "karras",
      "width": 832,
      "height": 1216,
      "clipSkip": -2
    },
    "defaultNegative": "bad quality, worst quality, worst detail, sketch, censor, lowres, bad anatomy, bad hands, extra digits, fewer digits, missing fingers, fused fingers, jpeg artifacts, watermark, signature, username, text, error, blurry",
    "examplePositive": "manhwa style, webtoon, clean thick lineart, masterpiece, best quality, absurdres, 1girl, solo, upper body, looking at viewer, orange hair, short hair, red eyes, maid headdress, shiny skin, white shirt, indoors, detailed background, soft lighting",
    "loras": [
      {
        "slot": 1,
        "name": "shiny_wet_skin_v2.safetensors",
        "strength": 0,
        "trigger": "shiny skin",
        "note": "只给 0.2-0.3；0.4 以上会油腻"
      },
      {
        "slot": 2,
        "name": "qos_tattoo.safetensors",
        "strength": 0,
        "trigger": "qos tattoo",
        "note": "常用 0.9"
      },
      {
        "slot": 3,
        "name": "anal_gape_slider.safetensors",
        "strength": 0,
        "trigger": "anal gape",
        "note": "常用 0.9"
      }
    ],
    "rules": [
      "正向开头必须是 manhwa style, webtoon, clean thick lineart。",
      "质量前缀：masterpiece, best quality, absurdres；booru 标签体系。",
      "要肉感用形体标签（large_breasts, thick_thighs, detailed_skin, curvy, plump），不要靠把 shiny_wet_skin 开到 0.4+。",
      "负面词必需；默认负面已按工作流给出。"
    ]
  },
  "hassaku": {
    "label": "Hassaku 伪3D肉感",
    "use": "伪3D 油润肉感（高光偏重；只在明确要油润/湿身/高光时选）",
    "style": "booru 标签（Hassaku 变体）",
    "kind": "checkpoint",
    "model": "hassakuXLIllustrious_v34.safetensors",
    "fixed": {
      "steps": 28,
      "cfg": 6,
      "sampler": "euler_ancestral",
      "scheduler": "normal",
      "width": 832,
      "height": 1216,
      "clipSkip": -2
    },
    "defaultNegative": "bad quality, worst quality, worst detail, sketch, censor, bad anatomy, bad hands, extra digits, fewer digits, fused fingers, jpeg artifacts, watermark, signature, username, text, error, blurry, cross-section, x-ray, anatomy, dissection, diagram, chart, transparent",
    "examplePositive": "1girl, solo, standing, looking at viewer, masterpiece, best quality, long_hair, black_hair, blue_eyes, large_breasts, thick_thighs, white_shirt, indoors, soft lighting",
    "loras": [
      {
        "slot": 1,
        "name": "shiny_wet_skin_v2.safetensors",
        "strength": 0,
        "trigger": "shiny skin",
        "note": "可选 0.4"
      },
      {
        "slot": 2,
        "name": "qos_tattoo.safetensors",
        "strength": 0,
        "trigger": "qos tattoo",
        "note": "实测 0.9 可用"
      },
      {
        "slot": 3,
        "name": "anal_gape_slider.safetensors",
        "strength": 0,
        "trigger": "anal gape",
        "note": "常用 0.9"
      }
    ],
    "rules": [
      "正向顺序：人数 → 角色 → 其余标签 → 末尾 masterpiece, best quality。",
      "禁止 highres / absurdres / newest / very_aesthetic 等 danbooru metadata；禁止作品名标签，改用角色特征描述。",
      "负面必须含 signature（默认负面已包含）。",
      "不要把体系 C（WAI）的质量词堆法直接套过来；Hassaku 加了这些反而可能变差。"
    ]
  },
  "scenery": {
    "label": "背景 风景",
    "use": "风景 / 游戏背景（横向 1344×768，无人物）",
    "style": "booru 标签 + no humans",
    "kind": "checkpoint",
    "model": "waiNSFWIllustrious_v140.safetensors",
    "fixed": {
      "steps": 28,
      "cfg": 6,
      "sampler": "euler_ancestral",
      "scheduler": "normal",
      "width": 1344,
      "height": 768,
      "clipSkip": -2
    },
    "defaultNegative": "bad quality, worst quality, worst detail, sketch, censor, lowres, jpeg artifacts, watermark, signature, username, text, error, blurry, cross-section, x-ray, anatomy, dissection, diagram, chart, transparent, 1girl, 1boy, solo, people, portrait",
    "examplePositive": "scenery, landscape, no humans, wide shot, panorama, outdoors, sky, cloud, mountain, lake, forest, grass, reflection, detailed background, masterpiece, best quality, amazing quality, very aesthetic, absurdres",
    "loras": [
      {
        "slot": 1,
        "name": "ScenicILL.safetensors",
        "strength": 1,
        "trigger": "scenic",
        "note": "室外通用风景，默认 1.0"
      },
      {
        "slot": 2,
        "name": "VNBG.safetensors",
        "strength": 0,
        "trigger": "vnbg + modern_bg / anime_bg / 3d_bg / old_3d / photo_bg",
        "note": "只能室内；室外绝对禁用"
      },
      {
        "slot": 3,
        "name": "CybAniArc_(Buildings)_(Illustrious)_(AD).safetensors",
        "strength": 0,
        "trigger": "CybAniArc, buildings, architecture, science_fiction, cyberpunk",
        "note": "1.0-1.5；室内外都可用"
      }
    ],
    "rules": [
      "正向必须含 scenery, landscape, no humans, wide shot, panorama；负面默认已排除 1girl/1boy/solo/people/portrait。",
      "室外场景：只能 ScenicILL / CybAniArc，绝对不能用 VNBG（会把画面强行拉成室内）。",
      "室内场景：可用 VNBG；要纯赛博朋克时不要挂 VNBG（会冲淡风格），只挂 CybAniArc。",
      "标签坑：clouds→cloud，night_sky→starry_sky，futuristic→science_fiction，indoor→indoors；human/person/character/face 不是标签。"
    ]
  }
};

export const LORA_CATALOG = [
  {
    "name": "shiny_wet_skin_v2.safetensors",
    "trigger": "shiny skin",
    "strength": "0.2-0.4（Manhwa 建议 0.2-0.3；0.4+ 会油腻）"
  },
  {
    "name": "Bleach_TYBW_X1_1024_V2_SD8.safetensors",
    "trigger": "",
    "strength": "0.8（画风）"
  },
  {
    "name": "qos_tattoo.safetensors",
    "trigger": "qos tattoo",
    "strength": "0.9"
  },
  {
    "name": "anal_gape_slider.safetensors",
    "trigger": "anal gape",
    "strength": "0.9"
  },
  {
    "name": "horsecock_futa.safetensors",
    "trigger": "horsecock",
    "strength": "0.9"
  },
  {
    "name": "Prolapse v1 - Pony.safetensors",
    "trigger": "anal prolapse / vaginal prolapse",
    "strength": "小体型 0.9/0.9；大体型 1.1/1.1；不与其他下体 LoRA 同用"
  },
  {
    "name": "10_ppshex-000004.safetensors",
    "trigger": "10_ppshex",
    "strength": "0.7"
  },
  {
    "name": "ScenicILL.safetensors",
    "trigger": "scenic",
    "strength": "1.0（室外风景）"
  },
  {
    "name": "VNBG.safetensors",
    "trigger": "vnbg（+ modern_bg / anime_bg / 3d_bg / old_3d / photo_bg）",
    "strength": "1.0（只能室内）"
  },
  {
    "name": "CybAniArc_(Buildings)_(Illustrious)_(AD).safetensors",
    "trigger": "CybAniArc, buildings, architecture, science_fiction, cyberpunk",
    "strength": "1.0-1.5（室内外均可）"
  }
];

export function presetList() {
  return Object.entries(PRESETS).map(([key, p]) => ({ preset: key, label: p.label, use: p.use, style: p.style }));
}

export function guideFor(key) {
  if (!key) {
    return {
      selection: presetList(),
      rules: [
        "按风格选 preset：真人写实→zimage/pony；动漫→wai/anime/manhwa/hassaku；风景背景→scenery。",
        "不确定时先选 manhwa（首推）或 wai；只在明确要油润/湿身/高光时选 hassaku。",
        "每个 preset 的提示词写法不同，画之前先看 guideFor(preset).rules。"
      ],
      loraCatalog: LORA_CATALOG
    };
  }
  const p = PRESETS[key];
  if (!p) throw new Error(`未知 preset: ${key}`);
  return {
    preset: key, label: p.label, use: p.use, style: p.style, model: p.model,
    fixed: p.fixed, defaultNegative: p.defaultNegative, examplePositive: p.examplePositive,
    loras: p.loras, rules: p.rules, loraCatalog: LORA_CATALOG
  };
}

function normalizeLoraName(name) {
  const s = String(name || "").trim();
  return s.endsWith(".safetensors") ? s : s + ".safetensors";
}

export function resolveLoras(key, overrides) {
  const p = PRESETS[key];
  if (!p) throw new Error(`未知 preset: ${key}`);
  if (overrides === undefined || overrides === null) overrides = [];
  if (!Array.isArray(overrides)) throw new Error("loras 必须是数组");
  if (p.loras.length === 0 && overrides.length > 0) throw new Error(`${key} 没有可用的 LoRA 槽位`);
  const slots = p.loras.map(x => ({ ...x }));
  for (const item of overrides) {
    if (!item || typeof item !== "object") throw new Error("loras 的每一项必须是对象");
    const slot = Number(item.slot);
    if (!Number.isInteger(slot) || slot < 1 || slot > slots.length) throw new Error(`LoRA 槽位必须是 1-${slots.length}（收到 ${item.slot}）`);
    const target = slots[slot - 1];
    if (item.name !== undefined && item.name !== null && String(item.name).trim() !== "") target.name = normalizeLoraName(item.name);
    if (item.strength !== undefined && item.strength !== null) {
      const n = Number(item.strength);
      if (!Number.isFinite(n) || n < 0 || n > 2.5) throw new Error(`LoRA 强度必须在 0-2.5 之间（收到 ${item.strength}）`);
      target.strength = n;
    }
  }
  return slots;
}

function resolveSeed(seed) {
  if (seed === undefined || seed === null || seed === -1) return randomInt(0, 2 ** 48 - 1);
  const n = Number(seed);
  if (!Number.isInteger(n) || n < 0 || n > 2 ** 48 - 1) throw new Error(`seed 必须是 0-${2 ** 48 - 1} 的整数，或 -1 表示随机`);
  return n;
}

export function buildGraph(key, opts = {}) {
  const p = PRESETS[key];
  if (!p) throw new Error(`未知 preset: ${key}`);
  const prompt = String(opts.prompt ?? "").trim();
  if (!prompt) throw new Error("prompt 不能为空");
  const seed = resolveSeed(opts.seed);
  const prefix = String(opts.filenamePrefix ?? `comfy-aki/${key}`);
  const negative = p.kind === "zimage" ? "" : (String(opts.negative ?? "").trim() || p.defaultNegative);
  const loras = resolveLoras(key, opts.loras);
  if (p.kind === "zimage") {
    return { prompt: {
      "1": { class_type: "UNETLoader", inputs: { unet_name: p.model, weight_dtype: "default" } },
      "2": { class_type: "ModelSamplingAuraFlow", inputs: { model: ["1", 0], shift: 3 } },
      "3": { class_type: "CLIPLoader", inputs: { clip_name: "qwen_3_4b_fp8_mixed.safetensors", type: "lumina2" } },
      "4": { class_type: "CLIPTextEncode", inputs: { text: prompt, clip: ["3", 0] } },
      "5": { class_type: "ConditioningZeroOut", inputs: { conditioning: ["4", 0] } },
      "6": { class_type: "EmptySD3LatentImage", inputs: { width: p.fixed.width, height: p.fixed.height, batch_size: 1 } },
      "7": { class_type: "KSampler", inputs: { seed, steps: p.fixed.steps, cfg: p.fixed.cfg, sampler_name: p.fixed.sampler, scheduler: p.fixed.scheduler, denoise: 1.0, model: ["2", 0], positive: ["4", 0], negative: ["5", 0], latent_image: ["6", 0] } },
      "8": { class_type: "VAELoader", inputs: { vae_name: "ae.safetensors" } },
      "9": { class_type: "VAEDecode", inputs: { samples: ["7", 0], vae: ["8", 0] } },
      "10": { class_type: "SaveImage", inputs: { filename_prefix: prefix, images: ["9", 0] } }
    }, meta: { seed, negative, loras: [], prompt, prefix } };
  }
  const [a, b, c] = loras;
  return { prompt: {
    "1": { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: p.model } },
    "2": { class_type: "CLIPSetLastLayer", inputs: { stop_at_clip_layer: -2, clip: ["1", 1] } },
    "3": { class_type: "LoraLoader", inputs: { lora_name: a.name, strength_model: a.strength, strength_clip: a.strength, model: ["1", 0], clip: ["2", 0] } },
    "10": { class_type: "LoraLoader", inputs: { lora_name: b.name, strength_model: b.strength, strength_clip: b.strength, model: ["3", 0], clip: ["3", 1] } },
    "11": { class_type: "LoraLoader", inputs: { lora_name: c.name, strength_model: c.strength, strength_clip: c.strength, model: ["10", 0], clip: ["10", 1] } },
    "4": { class_type: "CLIPTextEncode", inputs: { text: prompt, clip: ["11", 1] } },
    "5": { class_type: "CLIPTextEncode", inputs: { text: negative, clip: ["11", 1] } },
    "6": { class_type: "EmptyLatentImage", inputs: { width: p.fixed.width, height: p.fixed.height, batch_size: 1 } },
    "7": { class_type: "KSampler", inputs: { seed, steps: p.fixed.steps, cfg: p.fixed.cfg, sampler_name: p.fixed.sampler, scheduler: p.fixed.scheduler, denoise: 1.0, model: ["11", 0], positive: ["4", 0], negative: ["5", 0], latent_image: ["6", 0] } },
    "8": { class_type: "VAEDecode", inputs: { samples: ["7", 0], vae: ["1", 2] } },
    "9": { class_type: "SaveImage", inputs: { filename_prefix: prefix, images: ["8", 0] } }
  }, meta: { seed, negative, loras, prompt, prefix } };
}
