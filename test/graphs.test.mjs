import assert from "node:assert/strict";
import path from "node:path";
import { PRESETS, buildGraph, guideFor, resolveLoras } from "../lib/presets.js";
import { createIllustrator } from "../lib/integration.js";

const keys = Object.keys(PRESETS);
assert.deepEqual(keys, ["zimage", "pony", "wai", "anime", "manhwa", "hassaku", "scenery"]);

for (const key of keys) {
  const g = buildGraph(key, { prompt: "test prompt", seed: 42 });
  const p = PRESETS[key];
  if (key === "zimage") {
    assert.equal(g.prompt["1"].class_type, "UNETLoader");
    assert.equal(g.prompt["1"].inputs.unet_name, p.model);
    assert.equal(g.prompt["2"].class_type, "ModelSamplingAuraFlow");
    assert.equal(g.prompt["3"].inputs.type, "lumina2");
    assert.equal(g.prompt["7"].inputs.steps, 8);
    assert.equal(g.prompt["7"].inputs.cfg, 1.0);
    assert.equal(g.prompt["7"].inputs.sampler_name, "res_multistep");
    assert.equal(g.prompt["7"].inputs.scheduler, "simple");
    assert.equal(g.prompt["6"].class_type, "EmptySD3LatentImage");
    assert.equal(g.prompt["6"].inputs.width, 1024);
    assert.equal(g.meta.negative, "");
    assert.equal(g.prompt["10"].class_type, "SaveImage");
  } else {
    assert.equal(g.prompt["1"].class_type, "CheckpointLoaderSimple");
    assert.equal(g.prompt["1"].inputs.ckpt_name, p.model);
    assert.equal(g.prompt["2"].class_type, "CLIPSetLastLayer");
    assert.equal(g.prompt["2"].inputs.stop_at_clip_layer, -2);
    assert.equal(g.prompt["3"].class_type, "LoraLoader");
    assert.equal(g.prompt["10"].class_type, "LoraLoader");
    assert.equal(g.prompt["11"].class_type, "LoraLoader");
    assert.deepEqual(g.prompt["11"].inputs.model, ["10", 0]);
    assert.equal(g.prompt["4"].class_type, "CLIPTextEncode");
    assert.deepEqual(g.prompt["4"].inputs.clip, ["11", 1]);
    assert.equal(g.prompt["5"].inputs.text, p.defaultNegative);
    assert.equal(g.prompt["6"].class_type, "EmptyLatentImage");
    assert.equal(g.prompt["6"].inputs.width, p.fixed.width);
    assert.equal(g.prompt["6"].inputs.height, p.fixed.height);
    assert.equal(g.prompt["7"].inputs.steps, p.fixed.steps);
    assert.equal(g.prompt["7"].inputs.cfg, p.fixed.cfg);
    assert.equal(g.prompt["7"].inputs.sampler_name, p.fixed.sampler);
    assert.equal(g.prompt["7"].inputs.scheduler, p.fixed.scheduler);
    assert.equal(g.prompt["9"].class_type, "SaveImage");
  }
}

// LoRA 槽位覆盖
const manhwa = buildGraph("manhwa", { prompt: "x", seed: 1, loras: [{ slot: 1, strength: 0.25 }, { slot: 2, name: "qos_tattoo" }] });
assert.equal(manhwa.prompt["3"].inputs.strength_model, 0.25);
assert.equal(manhwa.prompt["3"].inputs.strength_clip, 0.25);
assert.equal(manhwa.prompt["10"].inputs.lora_name, "qos_tattoo.safetensors");
assert.throws(() => buildGraph("zimage", { prompt: "x", loras: [{ slot: 1, strength: 1 }] }));
assert.throws(() => buildGraph("wai", { prompt: "x", loras: [{ slot: 4, strength: 1 }] }));
assert.throws(() => buildGraph("wai", { prompt: "x", loras: [{ slot: 1, strength: 5 }] }));
assert.throws(() => buildGraph("wai", { prompt: "   " }));

// 规则与集成 API
assert.ok(guideFor("hassaku").rules.some((r) => r.includes("signature")));
assert.ok(guideFor("anime").rules.some((r) => r.includes("anime coloring")));
assert.ok(guideFor().selection.length === 7);
assert.ok(guideFor("manhwa").loras.length === 3);
const painter = createIllustrator();
assert.equal(painter.version, 1);
assert.equal(painter.toolName, "comfy_draw");
assert.equal(painter.presets().length, 7);
assert.equal(painter.chapterDir({ bookDir: path.join("D:\\lib", "novels", "某书"), chapterLabel: "第12章" }), path.join("D:\\lib", "novels", "某书", "第12章-配图"));
console.log("dsh-comfyui-aki graph tests passed (7 presets, LoRA overrides, integration API)");
