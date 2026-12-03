# Requirements traceability matrix (research lead, 2026-12-03)

Baseline: `demo/ot-review-2026-12-04` at `8e7f347`. Implementation located by reading/grepping the code, not by trusting
older status files (`docs/COVERAGE.md`, `docs/acceptance.json`, `README.md` are partly out of date; differences are noted).
Regulatory basis of the rules: `docs/SOURCES.md`.

## How to read this
- **Source**: `OWN` = owner directive 2026-12-03 (as summarised in the research brief and `docs/OWNER_SPEC.md`),
  `ARCH` = `docs/ARCH_PRODUCTION.md` (director contract derived from OWN), `V1` = `sim/LEGGIMI-v1-originale.md` (original v1 spec, section given),
  `TEAM` = `docs/TEAM.md` rules.
- **Verification evidence actually found**:
  - `GATE` = `node tools/quality-gate.js --no-browser`, run by research at `8e7f347`: **GATE PASSED** (11 Node checks pass; `browser-p0`, `browser-audio` SKIPPED).
  - `LOG:<file>` = browser run log in `/home/bio-dev/bio-release/reports/` (real CDP input, written 2026-12-03 by other agents, partly from other worktrees;
    the exact commit of each run is not recorded in the log, so these are evidence *of a nearby build*, not of `8e7f347`).
  - `SHOT:<name>` = screenshot in `/home/bio-dev/bio-release/screenshots/`.
- **Status** (strict): **Completed** = implemented AND a passing automated test or real-input browser log covers the stated behaviour;
  **Partially completed** = implemented in part, or covered only in part; **Unverified** = code exists but no test/real-input evidence;
  **Blocked** = not implemented / depends on work not landed (`sim/plant.js`, `sim/crew.js`) or on an owner action;
  **Requires SME approval** = implemented, but the content is a GMP/science claim a qualified pharmaceutical SME must sign off before it is
  shown to Lonza OT as representative. A row can carry two statuses (e.g. *Completed · Requires SME approval*).
- Nothing in this matrix is a validation statement. "Completed" means "the prototype behaves as specified in a test", not "GMP-compliant".

## 1. Learning journey (OWN)
| ID | Requirement | Source | Implementation | Verification | Status |
|---|---|---|---|---|---|
| J-01 | Onboarding before plant work | OWN; OWNER_SPEC | General prerequisites `PG_PRE` (7 items) must be *confirmed by a trainer* (`sim/progress.js` `pgState`, `pgConfirm`); title screen key card (`sim/gta.js`). The 8 onboarding quiz lessons `TR_LESSONS` (`sim/training.js`) are **no longer reachable**: `sim/deviation.js:36` replaces `trMenu` with `pgScreen`. | `regression-progress.js` (GATE); `LOG:admin-e2e.log` (trainer confirms prerequisites) | Partially completed — onboarding is an external confirmation, no in-game onboarding content |
| J-02 | Academy with trainer Alex | OWN | Alex subtitles/voice `sim/ux.js` `uxSay`/`uxSayNext`; NPC `trainer` | `LOG:demo.log` (5 subtitles spoken) | Partially completed |
| J-03 | Demonstration (Vorführung) | OWN; OWNER_SPEC stage 4 | `sim/ux.js` `uxDemoStart` (`UXD.steps`, 3 stops per module m1–m5: walk, point, explain); started by `lesson.js` button "Alex führt vor" | `sim/test/e2e/demo.js`, `LOG:demo.log` TUTTO OK (m1 only); `SHOT:demo-01-alex.png` | Partially completed — m1 only tested; walk-and-talk, Alex does not perform the operation |
| J-04 | Guided practice | OWN | Mode L0 (`gmStart(mid,0)`), guide `sim/guide.js`, objective `sim/ux.js` `uxObjective`, floor trail `sim/nav.js` | `run.js`, `field.js` (GATE, headless whole batch); `LOG:bot-m1-L0.log` **aborted at 408 s** (page closed) | Partially completed |
| J-05 | Independent practice | OWN | Mode L1; `pgRecord` sets `indep` | `regression-progress.js` | Unverified in browser |
| J-06 | Examination without hints | OWN; OWNER_SPEC stage 7 | Mode L2: `MODE==='exam'` suppresses toasts/nav aids (game.js, hud.js, ux.js…); pass requires `trAssess(e)` and `F.stats.hints===0` (`sim/lesson.js:24`) | `regression-progress.js` (exam gating); exam fail→pass **not** E2E (acceptance.json `P1-roles-progression` gaps) | Unverified (browser) |
| J-07 | Production, guided | OWN; OWNER_SPEC | `full` L0 "Geführte Produktion" (`lesson.js` `pgOperator`) | none specific | Unverified |
| J-08 | Production, autonomous | OWN | `full` L1 "Selbstständige Produktion" | none | Unverified |
| J-09 | Deviation training | OWN; OWNER_SPEC | `sim/deviation.js` `DVT_SC` (8 scenarios), `dvtPick`, report without credit | `sim/test/e2e/deviation.js`, `LOG:deviation.log` TUTTO OK (scenario "cloth" only); `SHOT:deviation-01..03` | Partially completed (COVERAGE.md "✗" is outdated) |
| J-10 | QA review | OWN | Simulated release chain OP → Meister → QA → FvP, blocked by open items: `sim/shift.js` `shiftReviewNext`, `shiftBlocks`, `shiftQuality`; review by exception `sim/steps.js` `rbe` | `regression-shift.js` ("review sequence", GATE) | Partially completed (no player-as-QA reviewer; no browser evidence) |
| J-11 | Final assessment (Abschlussprüfung) | OWN; OWNER_SPEC | `full` L2, unlocked by `pgFacility` (all mandatory modules passed) | `regression-progress.js` (unlock logic) | Unverified (browser) |
| J-12 | Debriefing | OWN | Shift report `gmReport`; supervisor feedback + "Und wie war es für dich?" `sim/corp.js` `cpFeedback`; `trReport`/`pgNote` | none for debriefing content | Unverified — no structured debriefing questions (AUDIT P4 open) |

## 2. Academy module structure — 8 stages per module (OWNER_SPEC)
Modules m1–m5 = `PG_MODS` (`sim/progress.js`), missions in `MIS`. Stage → implementation:

| ID | Stage | Implementation | Verification | Status |
|---|---|---|---|---|
| AC-1 | Lernziel | `PG_MODS[].goal`, shown in `pgOperator` | `LOG:admin-e2e.log` (operator view) | Completed (display only) |
| AC-2 | Anlagenkunde | Equipment pages in the manual `sim/manual.js` (`MAN`), not linked per module; `PG_MODS[].eq` = trainer-confirmed instruction | none | Partially completed — no in-module equipment lesson |
| AC-3 | Sicherheitsanforderungen | SiFo, PPE locker, LOTO `sim/safety.js`; LMRA `sim/corp.js` `cpLmra` | `regression-safety.js` (GATE); `sim/test/e2e/lmra.js` (no log found) | Partially completed |
| AC-4 | Vorführung (Alex) | see J-03 | `LOG:demo.log` | Partially completed |
| AC-5 | Geführte Übung | L0 | see J-04 | Partially completed |
| AC-6 | Selbstständige Übung | L1 | `regression-progress.js` | Unverified (browser) |
| AC-7 | Praktische Prüfung (no hints) | L2 | see J-06 | Unverified (browser) |
| AC-8 | Auswertung | `trReport` + `pgNote` + shift report | `LOG:admin-e2e.log` has **1 FAIL** ("Bericht nennt die Trainer-Vorschau") | Partially completed |

## 3. Progression, roles, trainer/admin (OWNER_SPEC)
| ID | Requirement | Implementation | Verification | Status |
|---|---|---|---|---|
| PR-01 | 9 progression states | `PG_STATES`, `pgState` | `regression-progress.js` (40 checks, GATE) | Completed |
| PR-02 | Prerequisites confirmed by trainer, no self-approval | `pgConfirm` (`actor===target` refused), `pgAllowed` | `regression-progress.js`; `LOG:admin-e2e.log`; `SHOT:roles-05-operator-no-self-approval.png` | Completed |
| PR-03 | Exam only after guided + independent; re-practise after fail | `pgCanStart` | `regression-progress.js` | Completed (logic) · browser fail→pass Unverified |
| PR-04 | Refresher (Auffrischung) | `pgState` `refreshDays` (365, simulated) | `regression-progress.js` | Completed · interval is a simulation assumption |
| PR-05 | Facility modes unlocked after all mandatory modules | `pgFacility` | `regression-progress.js` | Completed (logic) |
| RO-01 | Operator / Trainer / Admin (simulated) | `PG_ROLES`, `PG_SEED`, `PGPIN` ("2026", prototype only) | `sim/test/e2e/roles.js`; `SHOT:roles-01..07` | Completed (simulated; no real authentication — by design) |
| RO-02 | Admin edits curriculum, users; changes logged | `pgSetCfg` (cycle check), `pgAddUser`, `pgLog`, `pgLogView` | `regression-progress.js`; `LOG:admin-e2e.log` ("Trainer sieht Lehrplan und Protokoll nicht") | Partially completed — admin UI itself not driven in browser |
| RO-03 | Trainer preview creates no operator result | `lesson.js` `GM.pg.preview` | `LOG:admin-e2e.log`: result not stored ✓, report text ✗ | Partially completed |
| RO-04 | Tamper detection of local records | `pgTampered` (hash, not security) | `regression-progress.js` | Completed (as stated: protection against accidents only) |

## 4. Equipment-centric preparation (OWN; ARCH §2–§4, §6)
Current code organises phase A **by check category across all Anlagen** (`sim/steps.js` A2/A3/A5, `sim/field.js` `FTASK.A2/A3/A5`);
the real-input bot log confirms a floor-by-floor walk per category (`LOG:bot-m1-L0.log`, A2: HY1 floor 2 → F0 floor 1 → … R3 floor 2 → N1 floor 1).
`sim/plant.js` has **not landed** (branch `worktree-agent-ac3eff84c8aa19f93` has no commits beyond `8e7f347` at the time of writing; an uncommitted
work-in-progress file implements EQ-01, EQ-05, EQ-10–EQ-12 and VA-02–VA-04 in code — reviewed in `docs/SOURCES.md` §7 — but nothing is merged or tested on the base branch,
so these rows stay **Blocked** until it lands with its Node test).

| ID | Requirement | Source | Current implementation | Verification | Status |
|---|---|---|---|---|---|
| EQ-01 | All applicable checks for one Anlage in one visit | OWN; ARCH §3 "One visit" | none (category-wise A2/A3/A5) | bot log shows the opposite | Blocked (plant.js) |
| EQ-02 | Anlagenidentifikation | OWN | Status plate card `cardTag` (`sim/game.js`), nameplates `sim/decor.js` | bot log shows card "Statusetikette · R2" | Partially completed (no explicit identification item) |
| EQ-03 | Cleaning status + validity date | OWN; V1 §7 | `tagInfo{clean,valid}`, `tagTruth` (`sim/field.js`) — expired or DA PULIRE → not ok; scenario `tagExp` | `field.js` test (GATE); bot log reads the card | Completed (rule) · one-visit grouping Blocked |
| EQ-04 | Calibration status + validity; status check ≠ calibration | OWN | `CALPT`, `INSP['cal:*']` sticker vs `TODAY`; recalibration only by E&I via phone `REQ['cal:*']` | `field.js` ("bollino scaduto…", "dopo la ritaratura…") | Completed for 4 instruments · row A3 wording ambiguous (see SOURCES §4, corrected) |
| EQ-05 | Readiness (derived, not a %), before Inbetriebnahme | OWN; ARCH §3 | none as derived state; tag set to IN USO during A2 without a readiness gate | none | Blocked (plant.js) |
| EQ-06 | Safety checks per Anlage | OWN | Only HY1 has a safety inspection (`INSP['saf:HY1']`); others none | `regression-safety.js` partially | Partially completed |
| EQ-07 | Documentation check | OWN | `INSP.doc` (order vs batch record version) | `field.js`; `DVT_SC.docVer` | Completed (one global doc check, not per Anlage) |
| EQ-08 | Connections (grounding, valve line-up) | OWN | `GND`, `LINEUP`, `ftGnd`, `ftMV` (live prerequisites) | `field.js` (drain loss test) | Completed (per transfer, not per preparation visit) |
| EQ-09 | Open deviations block the Anlage | OWN | `anomOn`, `openReq` block signature of the current row; no per-Anlage deviation status | `field.js` | Partially completed |
| EQ-10 | Validity re-check on expiry | OWN; ARCH §3 | `tagTruth` compares with fixed `TODAY='02.12.2026'`; no time-based expiry during a shift | none | Blocked (plant.js `expired` event) |
| EQ-11 | No unnecessary repetition of valid checks | ARCH §3 | n/a | none | Blocked |
| EQ-12 | Inbetriebnahme only when ready, blocked attempt explains why | OWN; ARCH §3 | `tagSet(id,'U')` has no gate | none | Blocked (plant.js `eqCommission`) |

## 5. Collaboration and Vier-Augen-Prinzip (OWN; ARCH §3–§5)
| ID | Requirement | Current implementation | Verification | Status |
|---|---|---|---|---|
| CO-01 | Several operators work in parallel | Only NPC OP2 (verifier) and trainer; no task board | none | Blocked (crew.js / plant.js) |
| CO-02 | Equivalent equipment distributed by competency (data-driven equivalence) | none | none | Blocked |
| CO-03 | Mandatory assessment items never delegated | n/a | none | Blocked |
| CO-04 | Radio lines reference real records/tasks | Colleague radio `shiftRadio`, `sim/voices.js` (generic lines) | none | Blocked for record-referencing lines |
| VA-01 | Verifier ≠ performer (no self-approval) | `sim/steps.js` `sign('ver')` compares `opBy`/`verBy`; `sim/ui.js` `esign` refuses same initials | **no Node test found** (grep for `verBy`/`sign('ver'` in `sim/test`: none) | Unverified |
| VA-02 | No blind approval (verifier inspects evidence) | `VCHK` (`sim/field.js`) checks visible facts for **8 of 20** `ver` rows (A1, A2, A5, B1, B3, B4, IDR3, J2). The other 12 (B5, IDR4, IDR12, D7, E3, E4, E6, F2, G2, H7, J4, J6) are signed by OP2 without any check. The player triggers OP2's signature (`uxVerSign` → `esign` with `F.sig.ver`, no code entry). | none | Partially completed — known gap, target of ARCH §3 |
| VA-03 | Reject / escalate → Anlage blocked; correction task; fresh verification | OP2 can refuse ("Così non firmo") for the 8 VCHK rows; no rejection record, no correction task | none | Blocked (plant.js `eqVerify`) |
| VA-04 | Second Visum by a *qualified* distinct operator | No qualification model for verifiers | none | Blocked (crew.js `quals`) |
| VA-05 | Simulated audit trail, append-only, corrections reference originals | `audit()`/`esignAudit` (`sim/ui.js`), GDP corrections `F.corr` keep original (`rbe`), N/A with justification (`naItem`) | `field.js`/`run.js` exercise parts; correction flow per V1 §9 manual test only | Partially completed — localStorage is editable (declared in README) |
| VA-06 | Signatures labelled as simulated, not Part 11 / Annex 11 | README, `sim/manual.js` "Cosa è vero…" last item, training disclaimers. **But** the signing dialog title is "Erste Anmeldung zur elektronischen Unterschrift" (`sim/ui.js` `esign`) | i18n check | Partially completed — wording to change (SOURCES §5, pending) |

## 6. Deviations, QA/QC, release dependencies (OWN; V1 §1, §6)
| ID | Requirement | Implementation | Verification | Status |
|---|---|---|---|---|
| DQ-01 | Deviation recorded, described, escalated to the right function | `sim/events.js` `dvOpen`, `dvSubmit` (DVM models, points for calling the right function); phone `callFor` routes by competence | `field.js` ("modelli di deviazione completi", "reparto sbagliato al telefono") | Completed (logic) · Requires SME approval (classification texts) |
| DQ-02 | IPC / QC samples physically taken, labelled, delivered; wrong label rejected | `smpTake`, `smpLabel`, `smpDeliver` | `field.js` | Completed |
| DQ-03 | Product limits vs Ph. Eur. 0049 | `QSPEC` (`sim/steps.js`) | `regression-science.js` (GATE) | Completed · Requires SME approval (edition check, see SOURCES §6) |
| DQ-04 | Release only after production review, QA review, FvP; blocked by open items | `shiftReviewNext`, `shiftBlocks` | `regression-shift.js` (GATE) | Completed (logic, simulated release) |
| DQ-05 | Material status: only released lots usable | `ACT.weigh`, `lotScan`, `lotZone` | `field.js` ("lotto in quarantena bloccato al prelievo") | Completed |
| DQ-06 | LOTO / permit before opening equipment | `sim/safety.js` `cardLoto`, `callFor` with `LOTOEQ` | `regression-safety.js` | Completed |
| DQ-07 | Review by exception; manual entry vs instrument | `rbe`, `ENT` | `run.js` (GATE) | Completed |

## 7. Competency assessment (OWN)
| ID | Requirement | Implementation | Verification | Status |
|---|---|---|---|---|
| AS-01 | Explicit pass criteria (safety, GDP, faked ticks, missed checks, open deviations, quality) | `trAssess` (`sim/training.js`), hints=0 in exam (`lesson.js`) | `regression-training.js` ("unsafe/incomplete results", GATE) | Completed · thresholds Require SME approval |
| AS-02 | Competency record per operator, exportable | `pgRecord`, `trRecords` CSV (anonymous) | `regression-progress.js` | Partially completed (CSV path from old Academy UI, now unreachable) |
| AS-03 | Results never claimed as workplace qualification | Disclaimers `pgDisc`, `pgNote`, build footer `ux.js` | `LOG:admin-e2e.log` partial | Completed (texts present) |

## 8. Language (OWN; CLAUDE.md; TEAM rule 2)
| ID | Requirement | Implementation | Verification | Status |
|---|---|---|---|---|
| L-01 | German (Swiss Standard, no ß) by default | `LANG` default, `i18n.js`/`i18n2.js` (2118 DE entries) | `regression-i18n.js`, `tools/i18n-audit.js` (GATE: 0 candidates) | Partially completed — static checks pass, runtime leak below |
| L-02 | No Italian visible | — | **Defect found**: real-input bot log shows the HUD objective in Italian in German mode: "HY1 · Piano 2: controlla cartellino e area, poi metti IN USO" (`LOG:bot-m1-L0.log` lines 14, 20). Cause: `FTASK` texts in `sim/field.js` are built with `tf()` at load time, before the language is applied (also `FLOORN` "Piano n"). Static i18n tests cannot see this. | bot log | Partially completed (defect open; owner: field.js / production-core) |
| L-03 | No Italian audible; 3D signage German | `cpSpeak` uses DE voice; `sim/decor.js` | acceptance.json `P0-german`: spoken audio not audio-verified | Unverified |

## 9. Release, offline, MacBook (OWNER_SPEC)
| ID | Requirement | Implementation | Verification | Status |
|---|---|---|---|---|
| R-01 | Offline single file | `build.js` inlines three.js r128 and assets; fails if external scripts remain | GATE `build` | Completed |
| R-02 | Release folder with checksum | `tools/release.js` | acceptance.json `release-offline` | Partially completed |
| R-03 | MacBook Safari/Chrome, QWERTZ, trackpad | — | WebKit not installed (needs root, `docs/PROGRESS.md`); no native Mac run | Blocked (owner action) |
| R-04 | P0 interaction gate in browser | `sim/test/e2e/p0.js` | latest `LOG:p0-run.log`: **24 passed, 12 failed** (valve half-release, clamp drop/return, touch drag, PPE guide regression, m2 start timeout) | Partially completed — release-blocking per `quality-gate.json` |
| R-05 | Stairs / floor transitions | `sim/nav.js`, `regression-walk.js` | GATE `walk`; `LOG:floors-stairs.log` **crashed** (page closed) | Partially completed |

## 10. Original v1 principles (V1 §1, §4, §6) still binding
| ID | Requirement | Implementation | Verification | Status |
|---|---|---|---|---|
| V1-01 | No shortcuts: a row is signed only when the plant is really in the required state | `stepReady`, `fieldBlock`, `sign` | `run.js`, `field.js` (GATE) | Completed |
| V1-02 | Interlocks explain why | `perm()` messages in `ACT` | `run.js` | Completed |
| V1-03 | Mass balance conserved, material moves physically | `engine.js` | `run.js`, `regression-science.js` | Completed |
| V1-04 | GMP realism: signatures, 4-eyes, GDP corrections, N/A justified, audit trail, RBE, deviations | see VA-*, DQ-* | partial | Partially completed |
| V1-05 | Status tags PULITO → IN USO after line clearance → DA PULIRE after J5 | `tagSet`, `FTASK.A2`, `FTASK.J5` | bot log | Completed as v1 specified · superseded by ARCH (IN USO only at Inbetriebnahme after readiness) |
| V1-06 | Italian UI with German translation | now German default (owner change) | see L-* | superseded by OWN |
| V1-07 | Autosave and resume | `gmSave`/`gmResume`; plant state must join the save (ARCH §2) | none in this review | Unverified |

## 11. Honesty constraints (CLAUDE.md, TEAM rule 6, OWNER_SPEC)
| ID | Requirement | Evidence | Status |
|---|---|---|---|
| H-01 | No Lonza data | Codebase uses fictional tags/lots (`SIM-0001`, `PO-4471`, `MBR-SIM-APAP-001`); v1 header disclaims Lonza data. The company name appears only in two player-visible *disclaimers* (`sim/ui.js:242` batch-record document note "non è un batch record Lonza", `sim/i18n.js:16` "non sono dati Lonza"). No company data found. | Completed · recommend neutral wording ("kein Batch Record eines realen Betriebs") so the prototype carries no company name at all |
| H-02 | No claim of validation / qualification | README, `pgDisc`, `ux.js` build footer | Completed |
| H-03 | No claim of compliant e-signatures | see VA-06 | Partially completed |
| H-04 | AI review ≠ SME validation | this document and `docs/SOURCES.md` mark SME items | Completed (documentation) |

## 12. Known defects and gaps (consolidated, highest impact first)
1. Phase A organised by category, not by Anlage (EQ-01) — the core problem ARCH fixes; blocked on `sim/plant.js`.
2. Blind second signature for 12 of 20 `ver` rows (VA-02); no rejection path (VA-03).
3. Italian visible in German HUD objective for line-clearance tasks (L-02).
4. P0 browser gate 12 failures (R-04); floors E2E crash (R-05); bot L0 run aborted (J-04).
5. No test for "verifier ≠ performer" (VA-01) — add a Node test in plant.js work.
6. Old onboarding quizzes (`TR_LESSONS`) and the anonymous CSV export are unreachable after `trMenu=pgScreen` (J-01, AS-02).
7. Admin E2E: preview report text missing (RO-03, AC-8).
8. Stale i18n entries in `sim/i18n.js` lines 24/26 with old, wrong solubility values (45 g/kg, 40 g/kg) — dead keys, not shown, but misleading for reviewers.
9. No structured debriefing (J-12); no in-module equipment lesson (AC-2).
10. MacBook/WebKit unverified (R-03).
