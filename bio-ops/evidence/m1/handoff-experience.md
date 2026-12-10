# Experience handoff (Principal Experience Designer, Opus) — updated 2026-12-10

Scope: Tablet OS, every card/modal/menu, WB-101 screens/HMI (M1, M2); environment findings to the lead (M3, routed to Fable).
Shared-file blocks taken (presentation only): none so far. game.js/ui.js/ux.js/hud.js/gta.js untouched; all card work is a wrapper in sim/bio-ui.js.

## M1 inventory (surface · source · problem on f25c730 · M1 action)
| Surface | Source | Problem | Action |
|---|---|---|---|
| Every station/person card | game.js `card()` (+ wrappers bio-ui.js, interact.js, corp.js, art-spog.js) | smoked-glass skin (blur), 16 px radius, no context, primary/secondary mixed, X is a text glyph, centred over the subject | Card anatomy v2 (bio-ui.js `bioCardDecorate`): kind icon · context (WB-101 order line or area `#loc`) · title · why; solid chrome; secondary left, ONE primary right; standard cards dock right ≥1180 px |
| Intro "Willkommen im Betrieb" | game.js cardIntro / gta.js | oversized, keycap grid | anatomy v2 (kind intro) |
| PSA-Schrank, SiFo, LOTO, LMRA | gear.js cardPPE/cardSifo, safety.js, corp.js | generic dialogs, yellow as accent | kind safety: yellow only on the safety icon |
| WB-101 Vorkontrolle, Etikett, Abweichung, Batch Record, Ergebnis | wb101-ui.js wbPrecheckOpen/wbLabelOpen/wbDeviationOpen/wbRecordOpen/wbResultOpen | context line duplicated in body (.wbu-top), cream sheet | context moved to header, sheet = paper inset |
| Reto Ammann (OP2), Ergebnis | wb101-game.js wbgOp2Card / result | same as cards | anatomy v2 (kind person/result) |
| Legacy station cards (Bilancia, Etichetta, Cartellino, Schauglas, Campione, Carrello, DEV, OP2, Telefon, Ispettore, Schichtübergabe) | game.js 109–264, interact.js, crew.js | mixed dark-blue variants (.pu/.tq/.dv-wizard own palettes) | variants mapped to the chrome tokens |
| Decision pairs (Konform / Nicht konform) | game.js cardInsp/cardLabel (c:'ok'/'ko') | green/red buttons = answer hint | equal-weight neutral buttons (no colour hint) |
| Menü | bio-ui.js bioMenu (gmMenuBtn) | glass rows | chrome rows, accent icons |
| e-signature, phase/lot messages | ui.js dlg + bio-ui.js bioDlgDecorate | glass sheet | chrome dialog, full-bleed header/footer, signature block as paper inset |
| Toasts | bio-ui.js bioToast, ui.js toast | blur | solid chrome, priority bar + shape |
| HUD (top bar, rail, objective, prompt, subtitles) | hud.js/ux.js markup, tablet-os.css | backdrop blur (glass) | solid chrome .92, hairlines |
| Tablet shell | tablet-os.js/.css, coach.js TOS_N | cream chrome around graphite apps; dock duplicates the 10-tile launcher, labels truncated ("Batch Rec…", "Abweichu…"); fake wifi/battery; role "Operator · simuliert" hard-coded; banner covers the app header | one chrome surface; ONE app-control set (#ttabs = dock in apps, tile grid on Home; Alarme/Trends joined); no fake icons; mode chip TRAINING/PRÜFUNG from state; banner in flow; Backspace = back, 2-D arrow keys on Home |
| Title / mission menus | gta.js gtaMenu, gta.css | three oversized blue blocks | next (M1 round 2) |
| WB-101 terminal dock, booth HMI, scale display | wb101-ui.js, wb101.css | M2 | M2 |

## Design system (tokens in sim/wb101.css :root)
Rule: CHROME (HUD, tablet shell, cards, menus, dialogs) = solid graphite `--bio-chrome-0..3`, lines `--bio-chrome-line(-2)`, ink/mute/dim; DOCUMENT/PROCESS FACE = light inset (`--bio-paper*`, `--bio-hmi-*`). Accent `--bio-accent` (+`-hi` on dark, `-hover`), states alarm/warn/ok/bad (+`-hi` text shades on dark), safety yellow only for safety. Type scale `--bio-fs-*` (11/12.5/14/16/18/24), controls `--bio-ctl` 40/48 px, `--bio-elev-float`, scrims, motion `--bio-dur` 140 ms. No blur/glass/gradients (device bezel gradients removed too).
DECISION NEEDED (lead): ART_DIRECTION.md says "white panels" for tablet/cards; the implemented system is "graphite chrome + light document/process insets" (coherent with HUD, legacy app content and HMI). Please record it in docs/ART_DIRECTION.md or overrule.

## Files
sim/wb101.css (tokens), sim/tablet-os.css (chrome system, tablet, cards, dlg, HUD), sim/tablet-os.js (status bar, one app-control set, keyboard, tolerance words),
sim/bio-ui.js (card anatomy v2, action bar order, P0 Esc-from-field, focus return), sim/gta.css (title: one primary action), sim/wb101-ui.js (wbuiTol, indicator facts row, P0 terminal Esc/blur),
tests: sim/test/regression-tablet-home.js (18 checks), sim/test/regression-wb101-hmi.js (6 checks).

## P0 input-safety audit (owner P0 "Simplify and stabilize gameplay", 2026-12-10)
Fixed in my files (regressions in regression-tablet-home.js "P0 ..." + browser check experience/p0/):
- Esc typed in a card or tablet text field did nothing (world.js ignores keys from fields) -> bio-ui.js bioEscFromField runs gmEsc (top layer first); #dlg/terminal keep their own Esc.
- Docked WB terminal: Esc closed it only while it had focus -> gmEsc wrapper in wb101-ui.js closes it as the top layer (after card/dlg/menu/sight glass/DCS, before the tablet).
- Focus left on hidden controls (closed terminal, closed tablet, card opener inside a closed tablet) -> blurred / not restored (Enter/Space would press them).
- Chrome skin showed the hidden close (#cx[hidden], mandatory inspection answer) as a dead button -> stays hidden.
- "Position zurücksetzen" (lead request): the menu entry from wb101-game.js was LOST since bio-ui.js rebuilt the menu as bioMenu (it appended to the legacy `.opts`).
  Now one action bioUnstuck() -> Gameplay wbsReset() (key R): bioMenu entry (+ key note "· R"), tablet home quick action #tos-unstuck (closes the tablet first),
  help line "R: Position zurücksetzen" (hud.js gmHelp keys list, presentation only). Refusal (stairs/pose) gives a toast. Shown only while a shift runs.
- Also restored nothing else from the legacy menu: voices.js "Battute dei colleghi · Schwiizerdütsch" entry is likewise not in bioMenu (not P0, open).
- coach.js TOS_N: wb/alm/trd entries added (the WB app header read "Batch Record").
Not my files (requests to the lead):
- corp.js cpTick/cpLmra: the LMRA card opens by itself when the player walks (or is placed) into roomOf(PL)==='prod' in FP, and re-opens every CP.lmraWait=15 s while unanswered (lmraPend). This is the "safety card during a walk". Proposal: no auto-open; a door hotspot "LMRA durchführen" (E) + the existing cpRequireEntryReview gate on equipment use, objective text points to it.
- game.js gmDoomTick opens "Produkt verloren" by itself (process consequence; legitimate, but it interrupts walking without a key press).
- world.js: pointer lock is not re-acquired after a card closes (needs a click; #fplock tip shows) - acceptable, browser rule.

## Evidence
/home/bio-dev/bio-release/v5.1/experience/m1/{before,after1}/ (same script, same order: tools in /tmp/claude-1003/s/023881550824/scratchpad/exp-capture.js). Gate: experience/m1/gate-*.txt.

## Open
- QA tool tools/qa/slice-tablet.js: with no #tos-grid it now takes the dock path (taps #ttabs buttons); Alarme/Trends are #ttabs buttons with data-tt alm/trd.
