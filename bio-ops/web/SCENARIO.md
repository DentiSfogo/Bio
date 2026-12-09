# Scenario | production asset pipeline

Scenario is the only default creative generation platform. No separate Atlas/Tripo/Meshy subscription or second API provider. Reuse approved older models/voices if licensed; they are assets, not active providers. Blender is local asset cleanup and deterministic modeling; use it for simple precise geometry or fixing AI output, not an extra cloud subscription. HMI, typography and process diagrams are authored as UI/code, not generated fake screenshots. No CAD from a customer is necessary to build a clearly generic demonstrator; never claim it is a replica.

## Connect once: native Scenario MCP, not a new orchestrator
Claude Code is the sole development lead. It can author Three.js/TypeScript, deterministic Blender scripts, UI and tests and call Scenario for paid creative generation. Scenario Astra 3D and Scenario Claude Fable/Opus 3D are generation models within the same Scenario account, not alternative coding agents and not separate subscriptions. Claude Code's own subscription does not pay for Scenario runs. Keep the existing Claude plan/model; choose the available model suited to the code task. No parallel Scenario Genie director or OpenAI account required.

First reuse any existing Scenario connection (`claude mcp list`). If absent, add the documented native MCP in the authorized BIO checkout:

```bash
claude mcp add --transport http scenario https://mcp.scenario.com/mcp
```

In Claude, request Scenario team/project inventory; authenticate through OAuth, select the authorized BIO workspace, check current model catalog and usage/permissions. Use the normal client authentication flow on the VPS/remote browser as supported; never copy credentials into the conversation, Git, frontend, shell history or logs. If OAuth is unavailable, use only the approved scoped key/secret in the client's secure local configuration; REST for a proven MCP gap, following current official schema. Manual export is a fallback if authorized. No unattended job before access, recovery and spend checks. Official setup: https://help.scenario.com/articles/2664328768-getting-started-with-the-scenario-mcp-server ; https://docs.scenario.com/get-started/mcp/mcp . Use FOUNDATIONS.md for official `scenario-threejs-game-world` and Built to Move Agent Skills and selective core skills from scenario-labs/skills. Inspect the actual downloaded instructions, license, scripts and pinned revision before use; no blanket install. Prefer existing Scenario MCP. Blender expert skills are optional, local-version dependent and not another creative provider.

## Select the right model for the asset, not the coding agent
Public documentation checked 2026-12-07 (model catalog and prices may change; account access is unverified). Use the MCP live catalog for exact current inputs, quotes and entitlement. Start with local scripted geometry for precise pipes, standardized connectors, primitive vessels, displays and fixtures. Reuse good existing meshes. For a missing hero machine, try one bounded Astra or Fable job; review actual output before choosing a default. Do not run an expensive model comparison unless the first result is inadequate or the difference matters.

| Candidate | Best initial use | Standard / High CU from references (documented, not live quote) |
|---|---|---:|
| GPT-6.2 Astra 3D (`model_scenario-gpt6-2-astra-3d`) | detailed hard-surface hero machine, named parts, reference fidelity | 300 / 950 |
| Claude Fable 5.2 3D (`model_scenario-claude-fable-5-2-3d`) | alternative for complex props, edits and rigs | 425 / 1400 |
| Claude Opus 5.5 3D (`model_scenario-claude-opus-5-5-3d`) | cheaper simple props/repairs, compare actual geometry | 200 / 400 |
| Kimi K3.1 Pro 3D | alternative for lighter/stylized/animated props when appropriate | 350 / 450 |

Astra rigging (`model_scenario-gpt6-2-astra-3d-rigging`) is a separate optional job, not mandatory for rigid parts rotated by Three.js. Verify actual skeleton/clip deformation and pivot positions. For humanoids use a proven compatible character/rig/animations; select documented Scenario models only for missing assets. For voices, use existing approved audio first, test exact Alex voice availability in Scenario before generation. No automatic direct ElevenLabs/Atlas/Tripo/Meshy API fallback; report missing voice. Character consistency, text/technical signs and actual licensed images matter more than quantity.

Official model documentation and references:
- https://help.scenario.com/articles/5488601378-gpt-6-astra-3d-the-essentials (updated Dec 4, 2026; CU estimates above)
- https://docs.scenario.com/get-started/generation/3d-model-generation/3d-model-generation-openai
- https://docs.scenario.com/get-started/generation/3d-model-generation/3d-model-generation-anthropic
- https://docs.scenario.com/get-started/generation/3d-model-generation/3d-model-generation-scenario
- https://www.scenario.com/explorations/astra-3d/ (vendor example of interactive Three.js, Claude Code and MCP; not proof BIO will match quality)

Spend only within actual user-approved envelope and current balance. Historical V23 CU allocations are not spend authorization or live prices. Dry-run quote before generation; record job ID and reconcile uncertain outcome before retrying. No new purchases/automatic top-ups. If no approved generation is affordable, use local geometry/approved assets and disclose creative blocker, not an extra provider. Runtime never calls Scenario or a coding LLM.

## Workflow per asset
Use the official Scenario production loop in FOUNDATIONS.md: playable greybox, visual target, assets, in-game look comparison, play loop and measurements. This is the base for the whole station; no import of the example game or unlicensed assets.
1. Inspect actual in-game screenshot and current model/manifest; rank gaps by visibility and interaction importance. Build a small queue, one station first. Check existing rights and reuse.
2. Write an asset brief: ID, real-world scale (m), reference/synthetic intent, style/material, separate movable parts and pivots, collision, target file size/poly/texture budget determined from measured performance, usage and rights. Prompt for only the needed object; no scenery baked in, no labels/logos, no image of HMI, no generic stock photo. Use only authorized references.
3. Generate one candidate in Scenario, check generation job/output ID and actual usage. Do not batch expensive variants blindly. Wait/poll with bounded retry according to official API, record failure; avoid duplicate paid jobs after uncertain responses. Download original result and verify file type/size, scan/untrusted input review; preserve raw assets outside published tree. Approve only one variant.
4. Blender/GLB: inspect geometry, dimensions, scale, orientation, topology/normals, UV, PBR maps, node names, pivots, animation clips and collision. Separate/repair interacting parts deterministically if AI output merged them. Export optimized GLB with appropriate textures/LOD/compression if supported by existing pipeline. Use analytic meshes for straight pipes, standardized connectors or surfaces when more reliable than AI. Do not claim exact CAD tolerances.
5. Import through existing asset loader. Bind part IDs to real controller events (not hardcoded decorative animations), test reachability and all states. Compare actual screenshots under game lighting from player viewpoint. Validate no obvious artifacts, clipping, texture blur, misaligned pivots, oversized assets or unreadable signage; record frame time/size delta. Reject or repair rather than integrate AI slop. Reuse generated asset across stations when appropriate.
6. Record in existing asset manifest: asset ID/path, Scenario model/job ID, date, prompt/ref provenance, rights/attribution, source hash, final hash, measured bytes/dimensions, part IDs, clips, review result, credits if known. Never record keys or private signed URLs. Unknown cost is unknown. No extra ledger/database. If model fails or quota unavailable, use existing labeled temporary asset and report blocker; do not claim visual acceptance.

Priority for WB-101: scale, cart, containers/labels, controls and workbench; reuse all approved parts first. Next reactor with separated agitator/valve/handle/sight glass/HMI housing; subsequent module priorities follow PRODUCT-SPEC.md. Correct industrial scale/cart/bins; coherent room materials/light; usable HMI housing; operator/Alex rig if needed; audio/ambient SFX only if missing. Reuse the same visual language, not many random generated objects. No AI-generated visuals used as proof of working software.

V5: apply OPERATIONS.md for asset hashes/duplicates, voice cache and FFmpeg QA, optional CadQuery fallback and cost reconciliation. The extracted historical tools are not runtime dependencies.
