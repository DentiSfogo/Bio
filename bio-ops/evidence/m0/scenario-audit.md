# Scenario audit (M0) - read-only, zero spend

Audit date 2026-12-09 (UTC). Method: Scenario MCP read tools plus `model_run` with `dry_run:true` only. Raw catalog pages, quotes and recommend p50 values are cached at `/home/bio-dev/bio-release/v5.1/scenario-cache/` (manifest.json has fetched-at timestamps; `catalog-index.tsv` is the full flat index of 530 models: id, name, modality, capabilities, deprecated flag). No signed URLs, emails or team name are written here.

## 1. Account and entitlements

| item | status | value |
|---|---|---|
| team id / project id | verified | team_rZqyHvC61ybMMLbLnE2TtMgo / proj_Ch82dfZBMBZkwDq7KB7ifWS5 (Default Project) |
| plan id | verified | cu-pro-q3-25 (shared team, 1 user = admin, 0 API keys, 0 invitations) |
| model access | verified | blocklist mode, team and project blocklists empty (every catalog model allowed) |
| billing period | verified | 2026-12-09T21:06:33Z to 2027-01-09T21:06:33Z |
| CU consumed | verified | 0 (usage scope=team, and project consumption 0) |
| member / project cap | verified | unlimited (no cap override; `consumption_limit_get` returns remaining=null) |
| task-id enforcement | verified | project `hasTaskSource:false`, so billed calls need no task_id |
| BYOK markup multiplier | verified | 0.5 (meaning not documented by the MCP) |
| plan monthly CU allotment / remaining balance | UNKNOWN via MCP | `consumption_limit_get` says "the team plan balance can still stop generation earlier" and exposes no plan figure; no tool in the 95-tool catalog returns it. Owner reads it in the Scenario web app (team billing / subscription page). |
| Pro-plan discount | not visible | `creativeUnitsDiscount` was 0 on all ~50 dry runs, so raw CU = after-discount CU for every quote below. |
| Relax / free / slow queue | UNKNOWN | only revealed by a 429 "Please, wait N seconds" refusal once plan CU are spent; no tool documents it. |
| plan-gated models | no gating seen | none of the `recommend` results carried `requires_plan_upgrade`; recommend states the "verified Pro plan" covers a Starter-minimum LoRA. Meshy rigging/animation were flagged in the skill as above entry plans, but not flagged for this team. |
| MCP restrictions | noted | team-level writes need OAuth admin (this user is admin); mode switch blocklist/allowlist is web-app only; `job_cancel` rejects most generation jobs (no abort path once launched); parallel-job ceiling returned as 429 `parallel-custom-jobs` (actionLimit not exposed in advance). |
| Compute Planner | partial | `plan_generation` (read lane) returns an ordered step list with model hints but NO CU estimates; costs must come from `dry_run` (exact payload) or `recommend` (p50, "not a quote"). |
| quote caveat | important | a `dry_run` cannot price a downstream step (rig, retexture, retopo, upscale, img23d from a concept) because file ids resolve before pricing; those rows below use `recommend` p50 and are marked unquoted. |

## 2. Official skills qualified

`skill_get()` lists 77 skills. All were served as markdown by the MCP; bundled scripts are NOT served (need `npx skills add scenario-labs/skills`). Skills named "scenario-threejs-game-world" and "built to move" are NOT in the served list (UNKNOWN whether they exist as downloads on scenario.com; the MCP does not serve them). Remaining skills (video, music-video, ads, comics, pets, kinetic, etc.) are listed by name in the cache note only and are skipped for BIO.

| skill | what it gives | local install? | BIO relevance | verdict |
|---|---|---|---|---|
| scenario | core loop: recommend/search -> schema -> dry_run -> run -> jobs_wait; error classes (429 classes, 410 retired, transport error -> jobs_list before re-run) | no | essential rules | adopt |
| scenario-3d | concept image first, then img23d; LLM-based members (Astra/Fable/Opus/Kimi) give named parts, per-part PBR, 7 formats incl. blend, edit existing mesh; staged chain geometry > UV > retexture > rig; remesh when under member floor | no | core for machinery | adopt |
| scenario-3d-worlds | Marble (3 tiers, same seed reproduces), HY World pipeline (splat stage ~1 hour), TripoSplat for single objects; splats have no UVs/topology; Marble can export mesh/collider (skill text) | no | backdrops/reference only (collision not produced by the generator) | reference |
| scenario-textures | seamless generators, PATINA Image-to-Maps and PATINA Material (5 maps), tiling-safe upscaler, 2x2 proof sheet check, power-of-two sizing | no | core for materials | adopt |
| scenario-patina-retexture | PATINA per-family retexture of a GLB via Blender (apply_materials.py), geometry hash asserted; glTF export flattens the shader graph, bake before export | yes (Blender 4.2+, Python, ffmpeg, scripts not served) | useful workflow idea; Blender 4.0 on VPS is below 4.2 | reference |
| scenario-game-assets | transparent bg, background removal, upscale, tile sets, style consistency levers | no | minor (icons/pictograms) | reference |
| scenario-asset-analysis | asset_caption/describe/analyze/detect, batch 10 images per analyze call; all billed | no | not needed now; analyze is write-class (forbidden in this audit) | skip |
| scenario-quality-gate | pass/warn/fail scoring; Enterprise add-on, falls back to asset_analyze; weak on structural plausibility | no | add-on likely absent on Pro (UNKNOWN) | skip |
| scenario-consistency | baseline-plus-delta prompts, reference slots, never seeds; training only after references stop scaling | no | characters/sign sets | adopt |
| scenario-refine-loop | rubric before generating, 3-round cap, fix routing (inpaint vs re-prompt) | no | budget discipline | adopt |
| scenario-model-comparison | bake-off protocol: dry_run all, run, grid sheet, table | no | for the paid pilot test | adopt |
| scenario-walkable-room | image-blaster pipeline: photo to Marble splat + physics props in browser; heightfield collision derived locally; viewer references | partly (local calibration/viewer written by agent) | closest to "walkable cleanroom" idea but BIO is Three.js with own collision | reference |
| scenario-skyboxes | dedicated skybox models, seam-preserving upscaler (model_sc-upscale-flux-skybox), 2:1 equirect | no | windows/backdrops | reference |
| scenario-audio | txt2audio covers music/SFX/TTS; tag grammar per member; text caps | no | SFX/ambience | adopt |
| scenario-elevenlabs | v3/v4 tags, `voiceId` (cloned) beats `publicVoice` (21 presets), WAV only on TTS members, SFX loop | no | voice question (below) | reference |
| scenario-video-to-motion | mocap from clip; member field names differ; FBX variants; moveInPlace/loop | no | only if mocap needed | reference |
| scenario-meshy | Meshy 7.x toolchain: generate raw, Remesh, UV Unwrap (<=44k faces), Rigging/Animation (one action per run; biped default) | no | characters + rigging | adopt |
| scenario-rodin | Gen-2.5 tiers, Bang! part split, HighPack multiplies faces ~16x on quad | no | optional | reference |
| scenario-sparc3d | watermark-tight meshes, long runtimes (17-21 min median), no text input | no | skip | skip |
| scenario-image-editing | upscalers/background removal/LUT as flat 1-2 CU tools; reframe costs tens of times more | no | minor | reference |
| scenario-blender | Blender 5.0+ extension with local MCP (127.0.0.1:9876), `estimate_cost` then `generate` with approved_cost; execute_python off by default | yes (extension, Blender 5.0+, GPL) | BIO uses Blender 4.0; skip | skip |
| scenario-admin-analytics / team-admin | usage accounting (cost already after discount), model access, caps | scripts not served | account checks only | reference |

## 3. Catalog inventory (public, scanned with models_list)

| modality | models seen | pages | note |
|---|---|---|---|
| 3d | 107 (many Deprecated aliases) | 2 (exhausted) | includes LLM-based builders, Tripo, Meshy, Hy3D, Rodin, Hitem, Trellis, riggers, motion, splat/world, retopo, UV, retexture |
| image | 257 | 3 (exhausted) | ~100 FLUX.1 style LoRAs (game-style, not BIO relevant) |
| audio | ~67 (48+19) | 2 (exhausted) | TTS, music, SFX, dubbing, stems |
| video | 201 | 3 (exhausted) | cost class: seconds-long clips; irrelevant to BIO plan; no quotes taken |

Brief name hits: astra (scenario-gpt6-2-astra-3d, scenario-gpt6-astra-3d, Astra rigging), fable (scenario-claude-fable-5-2-3d), opus (scenario-claude-opus-5-5-3d + Opus rigging), kimi (scenario-kimi-k3-1-pro-3d), meshy (7.5/7.1 img+txt, T2.5/T3 smart topology, remesh, UV, rigging, animation, N1 retexture, model-edit), tripo (H3.5 img/multiview/text, 3.1, P2, retopo v3, smart-UV, segmentation v2, rigging 1.0 biped and 2.5 creature, texturing 3.0, stylization), hunyuan (Hy3D 3.6/3.6 MV/3.1 Pro, Hy Polygen 1.5 retopo, Hy3D Part, Hy3D Pro Sketch, Hy Image 3), rodin (Gen-2.5, Fast, text, text fast, Bang!, PolyGen, Rigging), sparc (2.1, portrait), trellis (Trellis 2, Trellis 2 Retexture), marble (1.1, 1.1 Plus, 1.0 Draft deprecated), HY World (image-to-skybox, skybox-to-splat, image-to-splat, multiview-to-splat; all tagged geoRestriction EU/UK/KR), gaussian/splat (TripoSplat, Sperid Idol, Viggle Character), panorama/skybox (scenario-skybox-gpt, hunyuan-world-image-to-skybox, hdri-skybox: OpenEXR/Radiance from a skybox image; note `scenario-skybox-flux` from the skill is NOT in the public list), patina (PATINA Image to Maps, Material, Material Extract), pbr/seamless (scenario-texture, ideogram-v4-tiling, sc-texture-converter, Realistic Textures LoRA), upscale (Topaz, Recraft Crisp, Magnific, SeedVR2, Bria exact, sc-upscale-flux(-texture/-skybox)), retopology/remesh (Hy Polygen 1.5, Tripo Retopology v3, Meshy Remesh, Rodin PolyGen), rigging/motion (Tripo, Meshy, Rodin, Uthana, Cartwheel, Viggle, Kimodo, Astra/Opus rigging), tts (ElevenLabs v4/v4 Turbo, Seed Audio 1.5, Seed TTS 3.0, Gemini 3.8, Qwen 3.1, Minimax 2.8, Grok, HeyGen), sfx (ElevenLabs SFX v3, Mirelo 2.0, Sonilo 1.1, MM Audio), vector (Recraft V4.1 Pro SVG, Ideogram Vector, VTracer, Recraft Vectorize Pro, Scenario Vectorize), infographic (ERNIE Image mentions infographics; Ideogram 4.6 for lettering), segmentation/part (SAM 3.1, Tripo Segmentation v2, Hy3D Part, Rodin Bang!, Hitem Split, PartCrafter deprecated). "Marble" export: description says walkable .spz splat; no collision mesh is produced by the recommend notes.

### 3a. Shortlist with quotes (dry_run, discount 0, params in `scenario-cache/quotes.json`)

| model_id | name | capability | tiers / quoted CU | outputs | licensing note (from record) | notes |
|---|---|---|---|---|---|---|
| scenario-claude-opus-5-5-3d | Claude Opus 5.5 3D | txt/img/3d23d | standard 100, high 300, maximum 1000 (prompt, 50k tris, glb, triangles) | GLB/FBX/OBJ/USDZ/STL/PLY/BLEND + Blender file; named parts; edit existing mesh; Anthropic commercial terms | cheapest named-part builder; recommend p50 250 | 
| scenario-gpt6-2-astra-3d | GPT-6.2 Astra 3D | txt/img/3d23d | standard 250, high 750, maximum 1100 | same set; modular kit, mechanical rig tags; OpenAI services agreement | recommend p50 225, 392 s median |
| scenario-claude-fable-5-2-3d | Claude Fable 5.2 3D | txt/img/3d23d | standard 375, high 1100, maximum 1800 | 7 formats; Anthropic terms | recommend rank 1 for named parts; 1691 s median; most expensive |
| scenario-kimi-k3-1-pro-3d | Kimi K3.1 Pro 3D | txt/img/3d23d | standard 175, high 350, maximum 750 | Blender file, quads option; Kimi license file | stylized lean |
| tripo-h3-5-text-to-3d | Tripo H3.5 Text to 3D | txt23d | 80 (defaults) | GLB, PBR, part split removes texture | single textured mesh |
| rodin-hyper3d-v2-5-text-to-3d (+fast) | Rodin Gen-2.5 Text | txt23d | 60 (defaults) both | quad/tri up to 500K | cheap draft |
| meshy-7-5-txt23d | Meshy 7.5 Text | txt23d | 120 (defaults) | GLB PBR | |
| meshy-t2-5-smart-topology | Meshy T2.5 Smart Topology | txt/img | 60 (defaults) | low-poly up to 30k, 2K-8K tex | game-friendly polycount |
| worldlabs-marble-1-1 | Marble 1.1 | world | 256 (splat res full or 100k, same price) | .spz splat; no collision | draft tier; same seed reproduces upgrade |
| worldlabs-marble-1-1-plus | Marble 1.1 Plus | world | 496 | .spz splat | final tier |
| hunyuan-world-image-to-splat / skybox-to-splat | HY World | world | p50 1600 / 1220 (unquoted: needs image) | .spz + .ply | EU/UK/KR geo restriction tag; ~1 hour |
| scenario-skybox-gpt | Skybox GPT | skybox | 32 (2048x1024) | equirect | |
| patina-material | PATINA Material | txt2img | 17 (1024); 128 (2048 + maps x4) | albedo, normal, roughness(labelled smoothness), metalness, height | fal terms; best PBR/seamless value |
| scenario-texture | Scenario Texture | seamless albedo | 28 (1024) | color only | |
| ideogram-v4-tiling | Ideogram V4 Tiling | seamless | p50 32 | color only | |
| meshy-animation / rodin-hyper3d-rigging / tripo-rigging-v1 | riggers | 3d23d | p50 32 / 60 / 50 (UNQUOTED: need an existing mesh id) | rigged GLB + clip | one action per run (Meshy, Tripo) |
| elevenlabs-tts-v4 | ElevenLabs v4 | TTS | 16 (~150 chars German) | MP3/WAV | no language code; 21 presets or clone; Swiss accent unverified |
| google-gemini-3-8-flash-tts | Gemini 3.8 Flash TTS | TTS | 2 | 30 voices, 24 locales | draft/scratch |
| byteplus-seed-audio-1-5-multilingual | Seed Audio 1.5 | TTS | p50 3.9 | voice described in words or cloned from clips; word timing | recommend rank 1 for Swiss female trainer |
| elevenlabs-sound-effects-v3 | ElevenLabs SFX v3 | SFX/ambience | 2 (default length) | MP3/PCM/Opus, loop option | |
| mirelo-sfx-2-0-text-to-audio | Mirelo SFX 2.0 | SFX | 180 (default duration, probably long) | WAV/MP3 | not worth it |
| openai-gpt-image-2 | GPT Image 2 | concept | 11 | | |
| google-gemini-nano-banana-2-1 | Nano Banana 2.1 | concept | 8 | | |
| bytedance-seedream-5-5 | Seedream 5.5 | concept | 7 | | |
| bfl-flux-3-image | FLUX.3 Image | concept | 5 | | |
| p-image | P-Image | concept draft | 1 | | |
| ideogram-v4-6 | Ideogram 4.6 | text/sign | 12 | transparent bg option | |
| recraft-v4-1-pro-svg | Recraft V4.1 Pro SVG | vector | 60 | SVG | |

Not quoted (cannot price without an input asset): Hy3D 3.6, Tripo H3.5 img, Meshy 7.5 img, Sparc 2.1, Seed3D, retopo (Hy Polygen 1.5, Tripo Retopology v3, Meshy Remesh), UV unwrap, PATINA retexture of a GLB (Tripo 3.0 Texturing, Meshy N1 Retexture, UltraTex), HY Image-to-Skybox, hdri-skybox, upscalers, all riggers. Video models and training: not quoted; irrelevant to the plan (video clips cost tens to hundreds of CU; custom LoRA training needs a paid dataset test, UNKNOWN price).

## 4. recommend() results (limit 4)

| task | priority | ranked (model, p50 CU, median latency) |
|---|---|---|
| reactor vessel, named parts, GLB | quality | 1 Fable 5.2 (1800, 1691 s); 2 Astra 6.2 (225, 392 s); 3 Opus 5.5 (250, 592 s); 4 Tripo H3.5 text (n/a; part split drops texture) |
| same | cost | 1 Astra 6.2 (225); 2 Opus 5.5 (250); 3 GPT-6 Astra (610, 761 s); 4 Kimi K3.1 (750, 1062 s) |
| humanoid biped rig + idle/walk/gesture | quality | 1 Meshy Animation (32, 48 s); 2 Rodin Rigging (60, 31 s, regenerates texture from reference image); 3 Kimi (no data); 4 Tripo Rigging 1.0 (50, 35 s, idle+walk presets only) |
| seamless PBR epoxy floor | cost | 1 PATINA Material (17, 38 s; basecolor/normal/roughness); 2 Ideogram V4 Tiling (32); 3 Scenario Texture (33); 4 Realistic Textures LoRA (no data) |
| German TTS female trainer, Swiss Standard | quality | 1 Seed Audio 1.5 Multilingual (3.9, 29 s; voice by description or clone); 2 ElevenLabs v4 (16, 6 s); 3 Qwen 3.1 TTS Plus (n/a, 4 voices); 4 Seed TTS 3.0 (1, 5 s). None documents a Swiss locale |
| walkable cleanroom world | quality | 1 Marble 1.1 Plus (496, 561 s); 2 HY World Image-to-Splat (1600, 3490 s, geo tag); 3 Marble 1.1 (256, 362 s); 4 HY Skybox-to-Splat (1220, 3004 s). All give splats, no collision/nav mesh |
| (plan_generation, reactor from concept) | - | background removal > upscale > Hy3D Pro Sketch img23d > retexture; no costs returned |

Note on divergence: Astra/Opus/Fable p50 (225/250/1800) differ from my dry runs (high 750/300/1100) because p50 mixes tiers and prompts; budget by the dry_run figures.

## 5. Proposed operations (quoted unit CU x takes)

Rows with "(unquoted)" use recommend p50 or a proxy quote. Procedural Blender/Three.js assets (pipes, fittings, walls, floors, simple vessels, lockers) are 0 CU and not listed; a "cheaper alternative" column shows the fallback.

| asset | milestone | model | effort | cost (CU) | dependencies | reuse | acceptance | cheaper alternative |
|---|---|---|---|---|---|---|---|---|
| WB-101 concept board (4 stills) | M1 | openai-gpt-image-2 | default | 11 x 4 = 44 | - | feeds all M1 3D | room+props readable, no text errors | flux-3-image 5 CU |
| Reactor/DCS/HMI/Schauglas concepts (6) | M2 | openai-gpt-image-2 | default | 11 x 6 = 66 | - | feeds kit prompts | front/side views on plain bg | flux-3-image 5 CU |
| Garderobe, QA office, reactor hall concepts (9) | M3 | openai-gpt-image-2 | default | 11 x 9 = 99 | - | room look target | one shared palette | seedream-5-5 7 CU |
| Character concepts: Alex, 2 operators, QA (8 T-pose) | M3 | google-gemini-nano-banana-2-1 | default | 8 x 8 = 64 | - | input to img23d | A/T-pose, plain bg | flux-3-image 5 CU |
| Academy module concept stills (10) | M4 | bfl-flux-3-image | default | 5 x 10 = 50 | - | - | style consistent | p-image 1 CU |
| Core material families (20 x 1K, 5 maps) | M1-M3 | patina-material | 1024, default maps | 17 x 20 = 340 | concept palette | tiled across all rooms | roughness polarity checked (smoothness label) | CC0 textures already in repo, 0 CU |
| Hero 2K sets, maps x4 upscale (6) | M2-M3 | patina-material | 2048, upscaleFactor 4 | 128 x 6 = 768 | material families | floor, stainless, glass-frame | no tiling seam in 2x2 proof | 1K sets 17 CU |
| Wear/dirt variants (10) | M4 | scenario-texture | 1024 | 28 x 10 = 280 | - | decals/overlays | seamless | procedural noise in Blender 0 CU |
| World draft per room (5) | M1-M3 | worldlabs-marble-1-1 | default (256 CU either splat res) | 256 x 5 = 1280 | room concept image | backdrop/look reference | .spz loads in browser viewer; size ok | skip; use concept only 0 CU |
| World final, 2 hero rooms (Garderobe, reactor hall) | M3 | worldlabs-marble-1-1-plus | default | 496 x 2 = 992 | approved draft, same seed | hero backdrop | visual win over draft | keep drafts |
| Skybox / window panoramas (5) | M3 | scenario-skybox-gpt | 2048x1024 | 32 x 5 = 160 | - | windows, hall ceiling | seam wrap ok | HDRI via hdri-skybox (unquoted) |
| Floor scale + readable terminal body | M1 | scenario-claude-opus-5-5-3d | high, 50k tris, glb | 300 x 2 = 600 | concept | M1 hero prop | named parts, scale 1:1; display plane left blank | standard tier 100 CU / Blender 0 CU |
| Bench balance | M1 | scenario-claude-opus-5-5-3d | standard | 100 x 2 = 200 | concept | - | named parts | Blender box model 0 CU |
| Drums/containers | M1 | scenario-claude-opus-5-5-3d | standard | 100 x 2 = 200 | - | instanced | lid separate node | procedural cylinders 0 CU |
| Cart | M1 | scenario-claude-opus-5-5-3d | standard | 100 x 2 = 200 | - | instanced | wheels separate | Blender 0 CU |
| Label printer + scanner | M1 | scenario-claude-opus-5-5-3d | standard | 100 x 2 = 200 | - | - | named parts | existing Tripo props |
| Reactor kit R-101..104 (vessel, agitator, valves, sensors, sight glass, HMI housing) | M2 | scenario-gpt6-2-astra-3d | high (A/B vs Opus high 300) | 750 x 2 = 1500 | reactor concept | 4 instances, 1 kit | each sub-part own node + PBR slot, <=50k tris | Opus high 300 CU; or procedural vessel + generated agitator only |
| Opus high A/B pilot of reactor kit | M2 | scenario-claude-opus-5-5-3d | high | 300 x 1 = 300 | same prompt | - | pick cheaper if equal | - |
| DCS console + HMI housing | M2 | scenario-claude-opus-5-5-3d | high | 300 x 2 = 600 | concept | - | screen plane for canvas texture | Blender 0 CU |
| Garderobe props (3: locker bank, bench, air-shower door) | M3 | scenario-claude-opus-5-5-3d | standard | 100 x 6 = 600 | concept | - | - | procedural 0 CU |
| QA office props (2) | M3 | scenario-claude-opus-5-5-3d | standard | 100 x 4 = 400 | - | - | - | procedural 0 CU |
| Hydrogenation unit | M3 | scenario-gpt6-2-astra-3d | high | 750 x 2 = 1500 | concept | - | named parts | Opus high 300 |
| Filter + pump | M3 | scenario-claude-opus-5-5-3d | high | 300 x 2 = 600 | - | - | - | standard 100 |
| Distillation column | M4 | scenario-gpt6-2-astra-3d | high | 750 x 2 = 1500 | - | - | - | procedural column + generated trays 0-300 |
| Dryer | M4 | scenario-gpt6-2-astra-3d | high | 750 x 2 = 1500 | - | - | - | Opus high 300 |
| Tanks (2 variants) | M4 | scenario-claude-opus-5-5-3d | high | 300 x 2 = 600 | - | - | - | procedural 0 |
| Pumps/valves/instruments kit (10) | M4 | scenario-claude-opus-5-5-3d | standard | 100 x 10 = 1000 | - | instanced | - | procedural/CC0 0 |
| Carts/containers variants (5) | M4 | scenario-claude-opus-5-5-3d | standard | 100 x 5 = 500 | - | - | - | procedural 0 |
| 4 character meshes from concepts (proxy quote: Meshy 7.5 text 120 CU; img23d quote needs an uploaded image) | M3 | model_meshy-7-5-img23d (or tripo-h3-5 80) | default | 120 x 8 = 960 | T-pose concepts | Alex etc. | A/T-pose, clean topology | MakeHuman characters in repo 0 CU |
| Rig + 6 clips x 4 characters (24 clips) | M3-M4 | meshy-animation (recommend p50 32 CU/clip, NOT dry-run quoted) | biped | 32 x 24 = 768 | character GLB | shared skeleton | feet grounded, loops | Blender/Mixamo retarget of existing clips 0 CU |
| Alt rig per character (Rodin/Tripo p50 50-60) | M3 | rodin-hyper3d-rigging / tripo-rigging-v1 (p50, unquoted) | biped | 60 x 4 = 240 | character GLB | - | fallback | - |
| Ambience loops (30) | M3 | elevenlabs-sound-effects-v3 | loop true | 2 x 30 = 60 | - | per room | no music/voice bleed | freesound CC0 0 CU |
| Alarms/UI/foley (40) | M2-M3 | elevenlabs-sound-effects-v3 | default | 2 x 40 = 80 | - | - | - | - |
| Draft TTS lines (100), final voice stays ElevenLabs direct | M4 | google-gemini-3-8-flash-tts | default | 2 x 100 = 200 | script | scratch only | German; no Italian | seed-tts-3-0 1 CU |
| Academy infographics (40, German text) | M4 | ideogram-v4-6 | default | 12 x 40 = 480 | concepts | Academy | text letter-perfect | gpt-image-2 11 / Canva-free alt 0 |
| Pictograms SVG (12) | M4 | recraft-v4-1-pro-svg | default | 60 x 12 = 720 | - | Academy+signs | clean vector | vtracer/sc-vectorizer on PNG (unquoted) |

## 6. Budget roll-up

Recommended plan (above), subtotal 19,651 CU, total 22,331 CU including a 12% reserve:

| bucket | CU | % of total plan | owner hypothesis % |
|---|---|---|---|
| 1 concept/reference | 323 | 1.4% | 6% |
| 2 PBR/materials/textures | 1388 | 6.2% | 14% |
| 3 worlds/environment | 2432 | 10.9% | 12% |
| 4 machinery/3D assets | 12000 | 53.7% | 36% |
| 5 rigging/animation | 1968 | 8.8% | 12% |
| 6 audio/infographics/Academy | 1540 | 6.9% | 8% |
| 7 reserve/refinement (12% of total) | 2680 | 12.0% | 12% |
| **TOTAL (recommended)** | **22331** | 100% | |

| milestone | recommended CU (excl. reserve) | lean | premium |
|---|---|---|---|
| M1 | 1849 | 705 | 3449 |
| M2 | 3295 | 1306 | 3995 |
| M3 | 6888 | 2323 | 10564 |
| M4 | 7619 | 2159 | 13755 |
| M5 polish | covered by reserve (2680) | 885 | 4331 |

| variant | subtotal CU | total incl. 12% reserve |
|---|---|---|
| Lean (Opus standard/high, Marble drafts only, procedural where possible) | 6493 | 7378 |
| Recommended (Astra high for 4 hero machines, Opus for props) | 19651 | 22331 |
| Premium (Fable-high-class pricing 1100 on every 3D item, Plus worlds) | 31763 | 36094 |


Premium vs cheaper vs procedural for the biggest items (CU, quoted):

| item | premium | recommended | lean | procedural Blender |
|---|---|---|---|---|
| reactor kit | Fable high 1100 x2 = 2200 | Astra high 750 x2 + Opus pilot = 1800 | Opus high 300 x1 = 300 | vessel+nozzles+sight glass procedural, generate only agitator/HMI housing ~300 |
| hydrogenation / column / dryer (3 hero units) | 3 x 1100 x2 = 6600 | 3 x 750 x2 = 4500 | 3 x 300 x1 = 900 | ~0 for cylinders/pipes, 300 for detail |
| props (10 per room set) | Astra/Opus high 300 x10 | Opus std 100 x10 = 1000 | procedural + CC0 = 0 | 0 |
| worlds (5 rooms) | Plus 496 x5 = 2480 | 5 x 256 + 2 x 496 = 2272 | 3 x 256 = 768 | 0 (concept images only) |
| rigged characters (4) | Rodin/Meshy + HighPack | 960 + 768 + 240 | existing MakeHuman + retarget 0 | 0 |

Observation: machinery is 54% of the recommended total versus the owner's 36% hypothesis; materials and concept are far cheaper than hypothesized (PATINA 17 CU/set). Suggest rebalancing: use Opus high (300) for most machines and Astra high only for the reactor kit and hydrogenation unit, which brings machinery near 7-8k and the total near 14-15k. The absolute figures cannot be compared with the plan allotment (UNKNOWN).

## 7. Open questions, UNKNOWNs and risks

1. Plan monthly CU allotment and balance: UNKNOWN via MCP; owner reads it in the web app. Without it no plan can be declared affordable.
2. Whether a specific ElevenLabs voice can be selected: Scenario ElevenLabs members take `voiceId` (a cloned voice) or one of 21 `publicVoice` presets; whether `voiceId` can reference the owner's separate ElevenLabs account voices is UNKNOWN (likely not). Keep final BIO voice lines on the direct ElevenLabs account (existing ~210 lines); use Scenario TTS only for scratch drafts. Swiss Standard accent needs an ear test (needs a paid test).
3. Named parts and PBR quality of Opus/Astra/Fable output for polished stainless and glass: only confirmed by a paid pilot (1 reactor kit A/B at Opus high 300 vs Astra high 750). Photoreal stainless may need PATINA retexture (unquoted).
4. Retopology, UV and polycount: LLM builders honor `faceBudget` (50k tested in quote; real triangle count unverified); retopo/UV unwrap steps unquoted. Meshy UV Unwrap rejects >44k faces; Tripo Smart UV 80k triangles; Tencent UV 30k.
5. Rig/animation costs are p50 only; a dry run needs a real mesh, so first mesh creation unlocks exact quotes. Rig format returns as GLB or FBX unannounced; clips arrive as separate GLBs for Meshy.
6. Worlds are Gaussian splats (.spz, .ply): no collision mesh, no UVs. Marble splat export to mesh/collider is mentioned in the skill but not confirmed for this tier; web splat viewer cost/weight and loading in Three.js r128 unverified; HY World carries an EU/UK/KR geo restriction tag (availability for a Swiss user UNKNOWN) and runs ~1 hour.
7. Licensing: records point to Anthropic commercial terms, OpenAI services agreement, fal/Replicate terms, Tencent terms, etc.; none states an explicit commercial-use grant for game distribution in the short description. BIO is a training-simulator prototype; owner must read each licenseTerms link before shipping. Several records have enterpriseStatus Pending (Hy3D 3.6, Seed audio, Viggle).
8. Quality Gate (Enterprise add-on) availability UNKNOWN; relax mode UNKNOWN; per-model discount none visible (discount 0).
9. Quotes used model defaults for tier-less models (Tripo, Rodin, Meshy, SFX default duration); a larger default (e.g. Mirelo 180 CU) can mean long output. Re-quote with exact parameters before launching.
10. Dry run to model_id typo: one dry-run call to a non-existent id returned 404 (no job). No job-creating call was made.
