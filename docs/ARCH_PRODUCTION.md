# Production simulation architecture — contract (v1, director)

Problem being fixed: phase A of the batch record (`sim/steps.js` rows A2 line clearance, A3 calibration, A5 safety devices) is organised
by *check category across all Anlagen*, so the guided route sends the player to every Anlage once per category, across 4 floors.
The player does every task alone; OP2 "verifies" by auto-signing (`sim/ux.js` `gmVerify`/`uxVerSign`).

Target: **equipment-centric, state-driven, collaborative** preparation. One visit per Anlage completes all checks that are applicable
at that moment; colleagues do part of the work in parallel; independent verification (Vier-Augen-Prinzip) is a real evidence review.

## 1. Modules and ownership
| Module | Owner | Responsibility |
|---|---|---|
| `sim/plant.js` (new, pure logic, Node-testable) | production-core | Equipment registry, check templates, persistent equipment state, task board, records + audit trail, Visum rules, readiness, Inbetriebnahme gate, save/restore |
| `sim/crew.js` (new) | crew | NPC operators (identity, role, qualifications, location, task queue, availability), deterministic scheduler, movement via `npcGo`, visible work, radio/messages, verification performed BY colleagues |
| UI: Anlagen-Panel (equipment card) | production-core | One coherent in-world panel per Anlage (see §6) |
| Batch record phase A | production-core | Equipment list row with "Durchgeführt / Geprüft" per Anlage, derived from plant state |

Both register in `build.js` after `field.js` and before `ux.js` (plant before crew).

## 2. Domain model (`PLANT`, persisted inside the existing save)
```
EQ[id]      static: {id, type, cls, name, fl, area, instruments:[{tag, name}], templates:[tplId...]}
            reuse E (engine units), PLACES, LCEQ, CALPT, INSP, tagInfo from field.js — do not duplicate their truth.
TPL[tplId]  check template = one procedure: {id, name, applies(eqId), items:[{k, name, evidence:fn(eqId)->facts, truth:fn(eqId)->{ok,why}}], v2:bool, qual:'prep-reac'|...}
            Equivalence: two Anlagen are equivalent for a template when they share cls AND template AND parameter set.
            Visually identical ≠ equivalent: equivalence is declared in data, never inferred from the mesh.
EQS[id]     dynamic: {status:'unknown'|'in-check'|'checked'|'verified'|'rejected'|'blocked'|'ready'|'in-use'|'to-clean',
             items:{k:{st:'open'|'ok'|'ko', by, t, value}}, rec:recId|null, ver:recId|null, restrictions:[...], deviations:[...]}
REC[]       append-only records: {id, eq, tpl, by, t, values:{k:{recorded, observed?}}, sig1:{by,t}, status:'awaiting-v2'|'verified'|'rejected'|'superseded', corrects:recId?}
VER[]       append-only verification acts: {id, rec, by, t, inspected:[k...], result:'confirmed'|'rejected', discrepancies:[{k, recorded, observed, note}], sig2:{by,t}|null}
TASK[]      shared task board: {id, kind:'prep'|'verify'|'correct'|'commission', eq, tpl, assignee:opId|null, reservedBy, state:'open'|'reserved'|'active'|'done'|'cancelled', deps:[taskId], prio}
AUDIT       existing `audit()` + PLANT entries; nothing is overwritten, corrections reference the superseded record.
```
Operators: `OPS[opId] = {id, name, initials, role:'operator'|'shift-lead'|'qa', quals:[...], player:bool}` — the player is an operator
(`F.sig.op`). NPC names are fictional Swiss names. Qualification gates assignment (no NPC gets a task it is not qualified for).

## 3. Rules (enforced in plant.js, unit-tested)
- **Readiness is derived**, never a percentage: an Anlage is *ready* when every applicable template item is `ok`, the record is
  verified where `v2` is required, there is no open deviation/restriction, and validity (cleaning `valid`, calibration sticker) covers TODAY.
- **No unnecessary repetition:** a verified, still-valid check is not re-requested. It re-opens only on: expiry, equipment state change
  (tag → DA PULIRE, maintenance/LOTO, repair of an anomaly that touched it), new deviation, or a scenario-specified repeat.
- **One visit:** all items of all applicable templates for one Anlage are offered together in its panel; the guide/orchestrator orders
  Anlagen by floor and dependency (finish one floor before the next where procedure allows), never by check category.
- **Vier-Augen:** `sig2.by !== rec.sig1.by` (no self-approval); `sig2` only after the verifier has *inspected* every evidence item
  (opened/looked at in the world or panel: status plate, calibration sticker, safety device…) — otherwise the Visum control is disabled
  with the reason shown (no blind approval). Verifier compares recorded vs observed and must actively **confirm** or **reject**.
  Reject → `discrepancies` recorded, EQS `rejected` (Anlage blocked, Inbetriebnahme impossible), a `correct` task goes back to the
  original operator, then a fresh verification. Verification ≠ repeating the operation: the verifier checks evidence and recorded values.
- **Inbetriebnahme** (status tag → IN GEBRAUCH via existing `tagSet(id,'U')`) only when ready; blocked attempts explain why.
- **Signatures are simulated** ("Visum", initials + time) and labelled as such; not Part 11 / Annex 11 e-signatures.
- Which templates need `v2` is a documented **simulation assumption** (ICH Q7 §6.52 "persons performing and directly supervising or
  checking each critical step"); see `docs/SOURCES.md`.

## 4. Equipment equivalence in this plant (data, not hard-coded flow)
Reactors HY1, R1, R2, R3 share the stirred-vessel preparation template (`reac-std`: identification, cleaning status + validity,
temperature probe calibration, rupture disc / PSV, grounding, agitator seal). HY1 adds `hydro` (H₂ detectors, inertisation readiness)
and is therefore NOT fully equivalent. Filters F0/F1, centrifuge Z1, nutsche N1, dryer T1, sieve S1, weighing booth WB1, dosing tank D1
have their own templates. Distribution rule (data-driven, not 50/50): the player performs the first instance(s) of a template they have not
yet demonstrated; once demonstrated (or in modes where it is not the learning objective), equivalent instances go to qualified colleagues
and the player verifies their records; colleagues verify the player's records. Mandatory assessment items are never delegated.

## 5. Public API (stable names — both agents code against these)
```
plantInit(scenario)            plantTick(dt)                 plantSave()->obj   plantLoad(obj)
eqView(eqId)        -> {eq, status, why[], items[], record, verification, tasks[], canCommission, blockers[]}   // panel + HUD
eqCheck(eqId, k, opId, value)  -> {ok, msg}                   // perform one item (player or NPC)
eqSign1(eqId, opId)            -> {ok, msg, recId}            // first Visum, creates verify task if v2
eqInspect(recId, k, opId)      -> marks evidence item inspected by verifier
eqVerify(recId, opId, result, discrepancies[]) -> {ok, msg}   // confirm/reject + second Visum
eqCommission(eqId, opId)       -> {ok, msg}                   // Inbetriebnahme
taskBoard(filter)              taskReserve(taskId, opId)      taskRelease(taskId, opId)     taskDone(taskId, opId)
plantOn(evt, fn)               // events: 'record','verify-request','verified','rejected','blocked','ready','commissioned','expired'
```
crew.js consumes these; plant.js never imports crew.js (events only). Radio lines are emitted by crew.js on plant events and must
reference real records/tasks ("Die R2 habe ich kontrolliert. Kannst du die Zweitkontrolle übernehmen?").

## 6. Anlagen-Panel (one coherent interface per Anlage)
Opened by interacting with the Anlage status plate / equipment (existing hotspot system `HSI`/`hsReach`) or from the tablet list.
Shows: Anlage ID + name + why it is needed for order PO-4471; status badge; checklist of applicable items (done by whom/when, open,
discrepancy); who performed, which verification is required; Inbetriebnahme button (enabled/disabled with reason); for verification:
recorded vs observed side by side, per-item "angesehen" state, Bestätigen / Ablehnen with discrepancy note, Visum.
Style must follow the design-system tokens in `sim/ux.css` (ux-design agent will polish).

## 7. Measures (before/after, from real play)
Equipment visits per Anlage in phase A, floor transitions, walking time vs task time, number of tasks done by colleagues,
verifications performed by the player (confirm/reject correctness), blind-sign attempts blocked.

## 8. Implementation status (production-core)
API skeleton + logic: commit `4c6e167` on branch `worktree-agent-ac3eff84c8aa19f93` (based on `8e7f347`). Module `sim/plant.js`,
registered in `build.js` MODS after `FIELD` (shell slot `/*PLANT*/`). All §5 names exist with the documented signatures.
- **State:** `FLD.plant` (plain data) → saved/restored by the existing `gmSave`/`gmResume` and the row checkpoint; `plantSave()`/`plantLoad(o)` return/accept a deep copy.
- **Registry:** `EQ` (12 Anlagen: LCEQ + WB1 + D1), `TPL` (`reac-std` HY1/R1/R2/R3, `hydro` HY1 only, `filt-std` F0/F1 with different parameter sets → not equivalent, `cent-std`, `nut-std`, `dry-std`, `sieve-std`, `wb-std`, `dose-std`), `OPS` (OP2 Reto Ammann, OP3 Sandra Keller, OP4 Luca Brunner, SL1 Monika Frei shift-lead, QA1 Daniel Huber qa; player = `F.sig.op`, see `opInfo(id)`), `PLROUTE` (floor, then aisle order).
- **Item keys** are `'<tpl>.<k>'` (e.g. `reac-std.clean`, `hydro.h2det`); `eqCheck` also accepts the bare `k`. Values `'ok'|'ko'`.
- **Events** (`plantOn(evt,fn)` → returns unsubscribe): `record`, `verify-request` {eq,rec,by,task,assignee}, `verified`, `rejected` {disc}, `blocked`, `ready`, `commissioned`, `expired` {items}, plus `assigned` {task,eq,op} (NPC prep task assigned).
- **Crew hook:** call `plantCrew(true)` once crew.js is active; this disables the built-in fallback colleague (`plFallback`: no 3D movement, inspects evidence truthfully, can reject). Helpers for crew: `plantNext(eqId,opId)` → `{act:'prep'|'sign'|'verify'|'correct'|'commission'|'wait'|'blocked'|'done', who, why}`, `opInfo`, `opName`, `plItems`.
- **Distribution:** prep tasks of templates the player has not demonstrated stay with the player (first instance in route order); equivalent instances wait (`deps`) until the player's record is verified, then go to qualified NPCs (operators before shift lead, least loaded). `scn.assess` (default `['hydro']`, exam: all templates) is never delegated.
- **Batch record:** row `A2` = "Anlagenkontrolle gemäss Ausrüstungsliste" (req: each Anlage ready and in use); former A3/A5 folded into the Anlage templates; A4 now runs before A2. `crewVerifyRow(s)` hook for `ver:1` rows: `sim/plantui.js` wraps `gmVerify(s)`; if crew.js defines `crewVerifyRow(s)` and it returns `true`/`false`, that decides (true = colleague present and satisfied, sign now); any other return falls back to the old OP2 flow.
- **Review fixes (SOURCES §7, commit `4ca397c`):** no refresh while in use / ZU REINIGEN (PL-3); unknown ids have no quals, OP5 = previous-shift verifier (PL-1); player not `Bestanden` in Academy module m1 → `scn.qualified=false` → records/verifications carry `sup:'SL1'` and «unter Aufsicht (Training)» (PL-2, hook `plantQualified()` in plantui.js); expired calibration → restriction `impact` answered with `eqImpact(eqId,opId,choice)` (choice 0 correct; ICH Q7 5.35, PL-6); tag text «IN GEBRAUCH», action «Inbetriebnahme für Charge SIM-0001» (PL-7); «Eigene Aufzeichnung: Zweitkontrolle durch eine andere Person nötig» (PL-8). `plantNext` may also return `act:'impact'`.
- **UI:** `sim/plantui.js` (MODS after DEVTRAIN) + `sim/plant.css`: Anlagen-Panel `plantPanel(eqId, from)` opened by E at `tag:<id>` (also `cal:*`, `saf:HY1`) outside phase J, tablet tab «Anlagen», A2 row as equipment table. Checks/Visa only on site (≤5 m from the plate, same floor).
- **Static route analysis** (`node tools/route-analysis.js`, guide code in Node, no walking times): old 8e7f347 phase A = 15 Anlage visits for 11 Anlagen (HY1×3, R1×2, N1×2), 5 floor changes; new = 12 visits for 12 Anlagen (each once, WB1 and D1 now included), 3 floor changes (0→1→2→3, commit `2f808bc`: stay on the floor while colleagues work there). Whole mission m1 (`PHASES=AB`): old 8 floor changes / 11 levels → new 6 / 9 = per-row lower bound (`sim/test/regression-floors.js`; the two remaining reversals are forced by row order).
