# Scenario credits — plan, approvals, ledger (single source; lead = only spending authority)

Account: team `team_rZqyHvC61ybMMLbLnE2TtMgo`, project `proj_Ch82dfZBMBZkwDq7KB7ifWS5`, plan `cu-pro-q3-25`, period 2026-12-09 → 2027-01-09.
Plan allotment / remaining balance: **UNKNOWN** (not exposed by the MCP; owner reads it in the Scenario web app).
Quotes: dry-run, discount 0, from `bio-ops/evidence/m0/scenario-audit.md` (cache `/home/bio-dev/bio-release/v5.1/scenario-cache/quotes.json`, 2026-12-09). No catalog re-audit.

## Approval status
| Phase | Scope | CU (incl. 12 % reserve) | Status |
|---|---|---|---|
| P1 | M1 WB-101 room (below) | **2,128** | APPROVED 2026-12-09 |
| P2 | M2 reactor kit + DCS (A/B pilot Opus high 300 vs Astra high 750 first) | ≈ 3,700 | APPROVED (blanket) |
| P3 | M3 five Executive Demo rooms, characters, worlds | ≈ 7,700 | APPROVED (blanket) |
| P4 | M4 Academy/full plant | ≈ 8,500 | APPROVED (blanket) |
| Ceiling | whole product (recommended plan) | 22,331 (lean 7,378 · rebalanced target ≈ 14,000–15,000 after the P2 pilot) | for information |

Owner approval 2026-12-09: "approvo tutto, muoviti, non chiedermi più permesso" = whole plan up to the 22,331 CU ceiling, no further approval requests. Still: phase by phase, assets reviewed in the game before the next batch, never above the ceiling or the plan balance, no purchases/top-ups.

## P1 — M1 WB-101 (request)
| # | Asset | Model | Unit CU × n | CU | Acceptance | Cheaper alternative |
|---|---|---|---|---|---|---|
| 1 | Concept board WB-101 room (4 views) | gpt-image-2 | 11 × 4 | 44 | matches ART_DIRECTION, no text artefacts | procedural only (0) |
| 2 | Hero: weighing terminal + platform scale WI-101 | scenario-claude-opus-5-5-3d high | 300 × 2 | 600 | named parts, PBR, ≤ 40k tris after optimisation, display face replaceable by CanvasTexture | Opus standard 100 |
| 3 | Props: supply drum, target container, label printer, material cart | Opus 3D standard | 100 × 8 (2 takes each) | 800 | real proportions, clean topology, readable label area | procedural Blender (0) |
| 4 | PBR 1K sets: epoxy floor, wall panel, stainless 316L, powder coat, rubber, polycarbonate, cardboard, HDPE, signage, door | patina-material 1K | 17 × 10 | 170 | tileable, correct roughness range | procedural textures (0) |
| 5 | World test: WB room as Marble splat (option B/C evaluation, separate collision) | worldlabs-marble-1-1 | 256 × 1 | 256 | loads in r128 or recorded as not viable | skip (0) |
| 6 | SFX: balance beep, feeder vibration, printer, extraction hum, alarm | elevenlabs-sound-effects-v3 | 2 × 15 | 30 | clean, loopable where needed | existing sounds (0) |
| | Subtotal | | | 1,900 | | |
| | Reserve 12 % (retakes only after a reviewed failure) | | | 228 | | |
| | **P1 total** | | | **2,128** | | |

Rules: one job at a time, reconcile uncertain jobs before any retry, every job logged below with job id and actual CU, generated assets reviewed in the game before acceptance, no purchases or top-ups.

## Reconciliation 2026-12-09 22:30 UTC (owner: dashboard 3,863 CU remaining)
- Scenario usage API (team scope, period 2026-12-09 21:06 → 2027-01-09 21:06 UTC): **1,141 CU consumed**, 1 user, project "Default Project" only, discount 0, refunds 0.
- Ledger total 1,140 CU; difference **1 CU** = FLUX.1 Schnell job_LR8LuRx6XiRj5kbmPZxvN1rK (22:16 UTC), not submitted by the lead (an agent session; agents are now restricted to dry_run).
- Plan allotment per period = 5,000 CU (dashboard 3,863 remaining was read at 1,137 consumed). **Verified remaining now: 3,859 CU.** Pending/reserved: 0 (all jobs finished; Scenario charges at submission).
- The 22,331 CU figure is the whole-product plan ceiling across phases, not this period's balance. Binding limit until 2027-01-09 21:06 UTC: **3,859 CU**.

## Plan within the verified balance (3,859 CU), visual impact first
| Order | Asset | Model | CU | Condition |
|---|---|---|---|---|
| 1 | WB1 downflow weighing booth | Opus 3D high | 300 | now |
| 2 | Blue drum + stainless trolley, label printer, vibratory feeder | Opus 3D standard | 3 × 100 = 300 | now |
| 3 | Interior reflection panoramas (stainless PMREM) | skybox | 2 × 32 = 64 | now |
| 4 | M2 reactor vessel with sight glass + agitator drive | Opus 3D high + standard | 300 + 100 = 400 | after WB1 props pass review |
| 5 | Character rigging + 4 motions (idle, walk, point, approve) for Alex (reused approved model) | cheapest of rigging/motion models with equal quality | ≤ 1,000 | after dry-run quotes |
| 6 | Alex 26 WB-101 lines | elevenlabs-tts-v4 | 416 | only if the approved voice identity is available |
| 7 | Second Scenario World (M2 control room / reactor hall establishing shot) | Marble 1.1 | 256 | only if the WB1 World renders in the build |
| 8 | M2 PBR sets | patina 1K | 6 × 17 = 102 | M2 |
| 9 | UI visual direction (owner: up to 200 CU, more if needed): 2 tablet concepts, icon sheet + SVG vectorization, 2 HMI references | gpt-image-2 / sc-vectorizer | ≈ 24 + 47 + 36 + 24 = 131 | running; direction A approved |
| — | Retakes / failed outputs reserve | — | 974 | released to items 4–7 as they pass |
| | **Total** | | **3,859** | |
Tablet OS and HMI/DCS realism are built in code (0 CU); DCS console reuses the approved Tripo dcsconsole.glb.

## Visual-first reallocation (superseded by the reconciliation above) (owner 2026-12-09 "VISUAL IMPACT FIRST")
Quotes are dry-run CU (2026-12-09). Plan concurrency limit: 7 parallel jobs (cu-pro-q3-25). Member/project cap: none; team plan balance not readable via API (generation stops by itself when it runs out; no top-ups).
| Order | Asset | Model | CU | Measured/est. duration | Status |
|---|---|---|---|---|---|
| 1 | 10 PBR sets (room + equipment) | patina-material 1K | 10 × 17 = 170 | 25–45 s each (measured) | DONE |
| 2 | Hero weighing terminal + bench scale | Opus 5.5 3D high | 2 × 300 = 600 | running | RUNNING |
| 3 | Key art WB1 + Garderobe (World input, art reference) | gpt-image-2 high 1536×1024 | 2 × 47 = 94 | running | RUNNING |
| 4 | Station SFX (16) | ElevenLabs SFX v3 | ≈ 16 × 1–4 ≈ 45 | 5–10 s each (measured) | 7 done/running |
| 5 | Scenario World test from WB1 key art | Marble 1.1 (full splat) | 256 | est. 5–15 min | next |
| 6 | Interior reflection panoramas (stainless PMREM) | scenario-skybox-gpt | 2 × 32 = 64 | est. 1 min | after World brief |
| 7 | WB1 props: downflow booth (high), feeder, label printer, drum, trolley, container set | Opus 3D | 300 + 5 × 100 = 800 | est. 5–15 min each | after hero review |
| 8 | Characters: Alex reuse (approved Tripo GLB) + 2 simulated colleagues | Opus 3D high | 2 × 300 = 600 | est. 10 min | after reuse check |
| 9 | Rigging (3 characters) | meshy/uthana/cartwheel rigging | quote after upload | — | pending quote |
| 10 | Motions: idle, walk, point, check tablet, nod, stop | uthana text-to-motion 3.0 | 6 × 208 = 1,248 (upper bound; cheaper model if equal quality) | est. 2–5 min each | pending |
| 11 | Alex WB-101 lines (only if approved voice identity selectable) | elevenlabs-tts-v4 | 26 × 16 = 416 | est. 10 s each | pending voice check |
| 12 | M2 reactor A/B pilot | Opus high 300 vs Astra high 750 | 1,050 | est. 10–20 min | M2 |
| 13 | M2 reactor kit (agitator drive, manway + Schauglas, jacket skid, DCS console) | winner of 12 | 4 × 300 = 1,200 | — | M2 |
| 14 | M2 PBR + key art + control-room World | patina / gpt-image-2 / Marble | 170 + 94 + 256 = 520 | — | M2 |
| 15 | Tablet OS key visual + signage | gpt-image-2 / ideogram | 94 + 120 = 214 | — | UI request |
| 16 | Marble Plus establishing worlds (only if item 5 renders in the build) | Marble 1.1 Plus 500k | 4 × 496 = 1,984 | est. 10–20 min | conditional |
Visual-first total ≈ 9,500 CU of the 22,331 approved ceiling; the rest stays for M3/M4 rooms after these are reviewed in the game.

## Ledger
| Date (UTC) | Job id | Model | Asset | Quoted CU | Actual CU | Result | Running total |
|---|---|---|---|---|---|---|---|
| 2026-12-09 22:12 | job_ibwjM8GcZ88D7KEdo5GNV8VE | patina-material 1K | P1#4 floor_epoxy (5 PBR maps) | 17 | 17 | success | 17 |
| 2026-12-09 22:12 | job_KJ4zoVZ8Dr3rKTHa1g9vRBnT | patina-material 1K | P1#4 wall_panel (5 PBR maps) | 17 | 17 | success | 34 |
| 2026-12-09 22:12 | job_u2ensUqUyqFhSjrHL4BZUnFb | patina-material 1K | P1#4 stainless_brushed (5 PBR maps) | 17 | 17 | success | 51 |
| 2026-12-09 22:12 | job_k3r21HRxX2y6Uqe76rxjUFHT | patina-material 1K | P1#4 powdercoat_grey (5 PBR maps) | 17 | 17 | success | 68 |
| 2026-12-09 22:12 | job_yFgS4g8o32GwJBpqZPcyuuSc | patina-material 1K | P1#4 rubber_black (5 PBR maps) | 17 | 17 | success | 85 |
| 2026-12-09 22:12 | job_MEeuKyvuevKUjyiv2FjzHMKG | patina-material 1K | P1#4 hdpe_white (5 PBR maps) | 17 | 17 | success | 102 |
| 2026-12-09 22:12 | job_E51WBYj7Qbvm9U9HthgdKBUL | patina-material 1K | P1#4 drum_blue (5 PBR maps) | 17 | 17 | success | 119 |
| 2026-12-09 22:12 | job_Fb1KhvYq56mjZUMHNsyLUhhu | patina-material 1K | P1#4 ceiling_panel (5 PBR maps) | 17 | 17 | success | 136 |
| 2026-12-09 22:12 | job_1N953FMAmu723LcSe8fBRFHT | patina-material 1K | P1#4 grille_perforated (5 PBR maps) | 17 | 17 | success | 153 |
| 2026-12-09 22:12 | job_p21rN934eSS6FPZTn9gVxvub | patina-material 1K | P1#4 door_laminate (5 PBR maps) | 17 | 17 | success | 170 |
| 2026-12-09 22:15 | job_gc6TDTh2ovv9hEfXaHmMMjz1 | Opus 5.5 3D high | P1#2 weighing terminal GLB (14,140 tris, 7 named parts) | 300 | 300 | success 3.6 min | 470 |
| 2026-12-09 22:15 | job_urVMdz72BMy3v1V1HRWCocFw | Opus 5.5 3D high | P1#2 bench scale GLB (11,664 tris, 6 named parts) | 300 | 300 | success 4.4 min | 770 |
| 2026-12-09 22:15 | job_9d25yaYnXzKaRB6X4QsBJ5PZ job_pXBoMXExA1xiT2p8cz6xnkUL job_tSWH3DX3Jx5XVjATGbWmnPBs job_28RttbyHL5MUCbMKcv4bqbE9 job_xfMLqd8pyd19wMdTzfTkAarR | ElevenLabs SFX v3 | feeder fine/coarse loops, booth downflow loop, stable beep, label printer | ≈10 | 13 | success | 783 |
| 2026-12-09 22:20 | job_HSZ5EZv5gBnmBN8ehDuKrjHP job_Eoh3qpaUgSAjqxvPnhLNsKn5 | gpt-image-2 high 1536×1024 | key art WB1, Garderobe | 94 | 94 | success 75 s | 877 |
| 2026-12-09 22:20 | job_Y3c27DS5frZWc4EWyT2Y5Mzp job_mFdmZargJckytxxQksuC92TX | ElevenLabs SFX v3 | alarm loop, container place | ≈5 | 3 | success | 880 |
| 2026-12-09 22:20 | job_aG4RN2rmqNkaJQ7QPoi2qwHj | Marble 1.1 (500k splats) | Scenario World WB1 from key art | 256 | 256 (pre-charged) | success 5.4 min (454,004 splats, 7.47 MB) | 1,136 |
| 2026-12-09 22:21 | job_JYbnznKWQBExArqneWexKEkb job_9Tb9QnYpufZGHKoNz1DfmXvY job_PgotBPC8uRX555CZYBqBDdZY job_fdC33gxmQ3kHFoCkohRMA5Bk | ElevenLabs SFX v3 | key press, alarm ack, input rejected, container lift | ≈5 | 4 | success | 1,140 |
| 2026-12-09 22:16 | job_LR8LuRx6XiRj5kbmPZxvN1rK | FLUX.1 Schnell | not lead-submitted (agent session) | — | 1 | success | 1,141 |
| 2026-12-09 22:31 | job_gbccQSyyta1KEgjHrLgtgPxx | Opus 5.5 3D high | WB1 downflow weighing booth | 300 | 300 | success 5.3 min | 1,441 |
| 2026-12-09 22:31 | job_t2SpdKzEd3ZtMTbDNWU2bSCD | Opus 5.5 3D standard | blue drum + stainless trolley | 100 | 100 | success 3.3 min | 1,541 |
| 2026-12-09 22:31 | job_Cs3SiWDEyVDFyZquGWqpk7MG | Opus 5.5 3D standard | label printer | 100 | 100 | success 1.9 min | 1,641 |
| 2026-12-09 22:31 | job_NoSmEa25j3NTi6Cpf6dShFGC | Opus 5.5 3D standard | vibratory feeder | 100 | 100 | success 3.0 min | 1,741 |
| 2026-12-09 22:32 | job_rjLaMBf8DQ6tThSuoKEjDS4U | scenario-skybox-gpt high 2048×1024 + key-art reference | WB1 reflection panorama | 32 | 32 | success 60 s | 1,773 |
| 2026-12-09 22:36 | job_5RiuCW2Fed4JWpFkimGJFFQG | gpt-image-2 medium 1536×1024 | Tablet OS concept A (light, Swiss precision) | 12 | 12 | success 32 s | 1,785 |
| 2026-12-09 22:36 | job_8wFyrTUFwN3Ng1Ud7PnJ6FCk | gpt-image-2 medium 1536×1024 | Tablet OS concept B (graphite) | 12 | 12 | success 30 s | 1,797 |
| 2026-12-09 22:40 | job_VhVXU99MxJ6wUimaW8yPnMQp | Cartwheel text-to-motion 3 s | Alex "point at label" pilot (reused approved Alex GLB) | 72 | 72 | running | 1,869 |
| 2026-12-09 22:40 | job_nMY2uhVGbr1NGsmSn7Et4FVy | Meshy Animation action 25 | Alex "agree/approve" pilot | 32 | 32 | success 54 s | 1,901 |
| 2026-12-09 22:42 | job_tefuXuam2hJSXBFZuwqLebMg | gpt-image-2 high 1536×1024 | Tablet app icon sheet (12 glyphs, direction A) | 47 | 47 | success 64 s | 1,948 |
| 2026-12-09 22:42 | job_ErRyh5hdgKhnjHSmzkBFHiSn | gpt-image-2 medium | HMI reference: ISA-101 reactor DCS overview | 12 | 12 | success 42 s | 1,960 |
| 2026-12-09 22:42 | job_cCLuJ5m8neeLAPeX2fmbQBHj | gpt-image-2 medium | HMI reference: weighing station terminal | 12 | 12 | success 28 s | 1,972 |
| 2026-12-09 22:43 | job_ECYCR5hJBgLYCJaYps8aVR7o, job_ki4WQXnLRDgteGkUBF23v2Gn | ElevenLabs SFX v3 | scanner chirp (asset_LEn4NmWoZZy1ApWEKnLxRpHJ), draft-shield sash (asset_jJ4HMcyrB4bdt4vfhFm2pjwk) | 2 | 2 | success 5 s | 1,974 |
| 2026-12-09 22:48 | job_6aGwcmqj1XymtYG6a4H8JwNW | Uthana Text to Motion 3.0, 4 s, on Alex | Alex walk loop (asset_CtsY99jhgXi5rCqm4hdpFfKp) | 124 | 124 | success 2.5 min | 2,098 |
| 2026-12-09 22:48 | job_CgsTJ1PbQksJTZzEF4mAUBNt | Uthana Text to Motion 3.0, 4 s, on Alex | Alex idle, weight shift (asset_XJEr3h6cKALZRFP9uZnVGQNx) | 124 | 124 | success 3.0 min | 2,222 |
| 2026-12-09 22:48 | job_atZLmK67g75GM7VnmDjB3jNF | Uthana Text to Motion 3.0, 4 s, on Alex | Alex explaining gesture (asset_ZzLLJobbPAbqtJorJDpHxD97) | 124 | 124 | success 2.3 min | 2,346 |
| 2026-12-09 22:52 | job_yh8hG4GK2gpRYmcg1zJQ8Kvz | gpt-image-2 high 1536×1024 | UI kit design board (HUD, dialogs, alarms, radio, buttons) asset_UX1UeVPkpUBbkYie1wBfbRXZ | 47 | 47 | success 77 s | 2,393 |
| 2026-12-09 23:03 | job_6X5KfHppB9Hng8vorFxzQfve, job_kiBzpCEoxZ19zVfnzMSBVeBB, job_oL2fiqLdNyiZqv1yPb2Ea54G, job_mthHnDbWWerbZ7EejX4EyNqc, job_rgTndWcLxpPwigWC8ynCzdhx, job_PMZr22UTT3dwNQ5xkewPDTwF, job_dRgumGadNBvD4e7CSf4YKYsN | gpt-image-2 high 1536×864 with own in-game frame as reference | Slice target stills T1–T7 (docs/SLICE.md) | 7 × 46 | 322 | success ≈ 1 min | 2,715 |
| 2026-12-09 23:09 | job_4zscoU9qRt7jnsjRUDi6ehxB, job_m2UUawUsu4RD3bcy4iT6rNQH, job_8ZU4F4gPy1EJVRLwQxfUBY1N, job_7jphtZf2Rq32HqiUv2AHmsNE | ElevenLabs SFX v3 (via Scenario) | Slice sounds: interlock_buzz asset_mRphYHCKcfL3Ue9bina6LEcN, helmet_on asset_ssKca6LEtNGr3V7Z9vk47Vny, garderobe_hvac_loop asset_sR9zz7YKsDBhwLwaeGLAyrPF, step_epoxy asset_4tNhohKg7TxNwwcpu4oVff9B | 1+1+4+1 | 7 | success ≈ 7 s | 2,722 |
| 2026-12-09 23:46 | job_UR4yWzThJQTMZSqNvW4Kh11A | Marble 1.1 (500k, isPano) | WB1 world v2 from our own 360° WB1 panorama (asset_KNpdUmMD4TkNM84vep3btv5G, job_rjLaMBf8): full closed room instead of the single-view world (east side empty, floaters) | 256 | 256 (pre-charged) | success 5.1 min (asset_HJWHxCj13J7GdgatCx5yMyBg) | 2,978 |
| 2026-12-10 03:48 | job_8n2Tdajx4kxp8rug9WmwTu48 | gpt-image-2 high 3072x1152, 1 output | Alex body pilot (Fable, lead-approved cap 190 CU): 4-view A-pose turnaround restyled to the owner BIO character sheet (asset_3NJ5h8FMogcCTHnfEJjmqxVx) | 57 | 57 | success | 3,035 |
| 2026-12-10 ~03:50 | job_KneD714dbP8duvktceeFziiE | Tripo H3.5 multiview-to-3D, texture+pbr, detailed, faceLimit 60k | Alex body pilot mesh from the 4 views (uploads 0 CU); rig, face, hands and clips stay Rocketbox (MIT) | 130 | 130 | success 03:52–03:54 (asset_sQW1dEpXNAbbDwUgXP5u9MSv, 59,760 tris) | 3,165 |
| 2026-12-10 08:33 | job_rsayrvFBGtqoHBV2jJcNEo2m | gpt-image-2 high 3072x1152, 1 output | Machinery: reactor 4-view reference sheet (generic, synthetic; asset_ANWBsXoxt9uWGikVMRHdNstM; crops uploaded as 4 image assets) | 56 | 56 | success | 3,221 |
| 2026-12-10 08:38 | job_EawxtguxLZtr9votJxUDd8uQ | Claude Opus 5.5 3D, buildEffort high, 4 images, faceBudget 20k, glb triangles | Machinery: jacketed reactor with named parts and pivots (agitator, manway, bottom valve, gauge) for HY1/R1-R3 and hall vessels; dry-run Astra high same inputs 950; result asset_xLvZhJfXSt7QnmGrpP8tZA8b: all 26 requested named parts, 19,760 tris, 6 materials, GLB + .blend in bio-release/v5.1/m2/reactor-gen | 400 | 400 | success 08:48 | 3,621 |

## Owner approval 2026-12-10 ~08:35 UTC: autonomous premium product quality directive
- Exterior campus (Marble): **max 512 CU combined**, covering references, drafts and the final world. Dry-run before every job; the best quality-to-cost pipeline (reference-driven: Skybox GPT pano / image refs → Marble Draft for layout → 1.1 or 1.1 Plus only if justified). A second full world only for a demonstrated defect within the cap. Every paid job is coordinated through the lead (single ledger, no duplicate submissions).
- Self-approval of references, drafts and experiments within the authorized budget; no purchases, subscriptions or external services; the rest of the period budget is kept for other milestones.
- Executor: the Fable session (World & Environment brief); the lead logs each job here.

## ElevenLabs (owner subscription, Starter 40,000 credits/month; owner authorization 2026-12-09 ~23:35 UTC: approved voice "Lea Brandt – Explainer", within the included allowance, no overage)
| Time (UTC) | Flow | Model | Purpose | Est. | Actual | Account after |
|---|---|---|---|---|---|---|
| 2026-12-09 23:37 | 26 sessions, 1 take each (flow and session ids only in the private ledger outside the repo) | eleven_v4, voice pMrwpTuGOma7Nubxs5jo | Alex WB-101 lines (WBTXT.voice, 26 lines, 2,324 characters; no existing recording matched) | 2,324 | 2,324 | 39,211 of 40,000 used (789 left, reset ~2027-01-03); overage 0 |
| 2026-12-10 03:21 | 6 sessions, 1 take each (ids in the private ledger) | eleven_v4, voice pMrwpTuGOma7Nubxs5jo | Alex entrance lines (WBE_TXT badge, overall, shoes, helmet, glasses, gloves; 354 characters; no existing recording matched; estimate_only checked: 1 credit per character) | 354 | 354 | 39,565 of 40,000 (435 left, overage 0) |

## 2026-12-11 owner authorisation for Technical Art (relayed in the lead session: "Technical Art has 1300 existing Scenario credits authorized for machinery, characters and visible improvements"; owner instruction to Fable directly: generate the lab / missing parts with Scenario now and apply to INT)
Executor: Fable session (submitted the jobs itself under that direct owner instruction); logged by the lead. Live usage before (Fable): 3,622 CU.
| Date (UTC) | Job id | Model | Asset | Quoted CU | Actual CU | Result | Running total (period) |
|---|---|---|---|---|---|---|---|
| 2026-12-11 | job_qxH2uSSG2QqJ2bc7hTbpsbem | Claude Opus 5.5 3D (high) | HPLC stack | 300 | see reconciliation | pending review in INT | |
| 2026-12-11 | job_NBmeuTUwJ8pVYQV39MEvEFqB | Claude Opus 5.5 3D (std) | analytical balance | 100 | see reconciliation | pending review in INT | |
| 2026-12-11 | job_MvGCrW1ezoY3gMzscZs5oeWa | Claude Opus 5.5 3D (std) | lab fridge | 100 | see reconciliation | pending review in INT | |
| 2026-12-11 | job_n1qNm4aLMqtrmS4JBA2ffqvY | Claude Opus 5.5 3D (std) | process pump | 100 | see reconciliation | pending review in INT | |
| 2026-12-11 | job_XqUTSYkxwwabqKSa8Zcu7JBH | Claude Opus 5.5 3D (high) | lab casework + sink | 300 | see reconciliation | pending review in INT | 4,522 |
Reconciliation 2026-12-11 (lead, Scenario usage API, team scope, period from 2026-12-09 21:06 UTC): **4,522 CU consumed** = 3,622 + 900 (matches the five quotes), discount 0. **Remaining this period: 478 CU** (until 2027-01-09 21:06 UTC). Of the 1,300 CU authorised for Technical Art, 900 used; the remaining 400 exceed nothing but leave 78 CU of the period after them — no further jobs without the lead checking the balance first. Job list: /home/bio-dev/bio-release/v5.1/fable/scenario/jobs-2026-12-11.md.
| 2026-12-11 | job_bLyfmcmE2wNexVY4xvMgiRQu | Claude Opus 5.5 3D (std) | electrical control cabinet (hall back wall) | 100 | see reconciliation | pending review in INT | |
| 2026-12-11 | job_rWoUC4EJJKimcPjKGLc1TpFP | Claude Opus 5.5 3D (std) | lab benchtop instruments | 100 | see reconciliation | pending review in INT | |
| 2026-12-11 | job_zSRkXff9H193rXJMKKj9xmDa | Claude Opus 5.5 3D (std) | safety shower + eyewash | 100 | see reconciliation | pending review in INT | |
| 2026-12-11 | job_WN3CHxZDkVMG28Ruqt4cqW81 | Claude Opus 5.5 3D (std) | flammable-liquids safety cabinet | 100 | see reconciliation | pending review in INT | 4,922 |
Second batch: owner instruction to Fable directly ("usa i rimanenti come meglio credi … macchinari e le cose piccole"). Reconciliation 2026-12-11 (lead, usage API, team scope): **4,922 CU consumed** = 4,522 + 400, discount 0. Technical Art total today 1,300 CU = the authorised 1,300. **Remaining this period: 78 CU** (until 2027-01-09 21:06 UTC). No further Scenario jobs this period.
