# UI/UX handoff (specialist: UI/UX) — updated 2026-12-09 evening

## Done (in the working tree, gate green with BIO_PREVIEW=off, no-browser)
- WB-101 terminal (sim/wb101-ui.js, sim/wb101.css, dev page sim/dev/wb101-terminal.html): non-modal docked panel, cards (pre-check, label, deviation, Batch Record, result). Real-browser run FAILS 0 at 960x540 with key states at 1280x800 and 1920x1080 (shots /home/bio-dev/bio-release/v5.1/m1/ui/).
- Terminal canvas for the 3D hero display: wbTerminalCanvas(w,h,{style:'indicator'|'faceplate',aspect:'hero'|number}); indicator = t6-style LCD laid out by canvas height, 2048x875 fits; redrawn from wbOnFrame/bus. Not yet captured by QA.
- Tablet OS (sim/tablet-os.js, sim/tablet-os.css): status bar (clock, area, role, wifi, battery, alarm counter, back, home, close), launcher with all 8 apps (Aufgaben, Batch Record, Auftrag, Abweichungen, Proben, Handbuch, Anlagen, Einwaage), back history, persistence (bio-tos-v1: last app, home/launcher, scroll, open record), notification banner (ISA-101 shapes: diamond / triangle / square), live WB-101 widget, rugged centred device with responsive size.
- WB-101 session: the seven apps are native list/detail apps built from wbSnap/wbRecord/wbScore/WBTXT; Einwaage is the Gameplay panel #tt-wb. Outside WB-101 the apps are the legacy panels (same data and actions as fe73c3b).
- Icons: Lucide (sim/bio-icons.js, ISC; notices in assets/LICENSE.md). Components (sim/bio-ui.js): dialog semantics + focus trap + focus restore on card(), bioConfirm, bioToast, bioTabs.
- F11: legacy Batch Record shows the real operator (s.opBy) and "ausstehend" until the verifier has signed (sim/ui.js). F12: Konform in the document check now refreshes the Auftrag tab and opens a bioConfirm card (sim/game.js cardInsp).
- Dialogs/HUD: smoked graphite glass skin and enamel-blue primary (CSS block at the end of sim/tablet-os.css); yellow no longer generic primary.

## In progress / next
1. Browser verification of the tablet (QA round: tools/qa/slice-tablet.js): every app opened + one action each, P7 pose, 1280x720 / 1440x900 / 1512x982 / 1920x1080 clipping, before (fe73c3b) / after shots.
2. Menu rebuilt as the bioMenu component (command list, same actions as the legacy menu, arrow keys) and the radio hub rebuilt with bioTabs (Anfragen / Meldungen / Feedback, nodes moved so handlers stay): in the tree, gate green, NOT browser-verified. Remaining legacy white modals (dlg() e-signature, wide cards) are still the glass skin only; a bioDialog replacement for dlg() and a sheet pattern are NOT done.
3. dlg() (e-signature, phase messages, lot notes) rebuilt as a dialog component in sim/bio-ui.js (+ CSS end of tablet-os.css): header with icon, role/aria-modal/labelledby, focus trap + focus restore, assertive error line; signature dialogs show a signature block (signer, meaning, reference, simulated time via dts(SIM.t), PIN required, badge "Simulierte Signatur", note "Übungs-Visum: ohne rechtliche Wirkung"). ids/onOk/derr unchanged (tests). In the tree, gate green, browser NOT RUN.
4. Legacy apps outside WB-101 re-rendered with OS components (tablet-os.js end block): Abweichungen (renderDev), Proben (renderSmp + QC rows), Handbuch (renderMan index/detail), Auftrag (uxOrd) are list/detail/cards with badges; same data, same handlers (cardDev, gmDoc, MAN pages). Batch Record step (#phases/#step), Aufgaben (#tt-task) and Anlagen (#tt-eqp) keep their markup (ids/classes are used by tests and the guide spotlight) and are restyled as stepper list + stacked cards + rows + bio-btn variants under #brw.tos. Browser NOT RUN.
5. Deviation and inspection flows (WB-101 slice route), a68bc07 + working tree: wbDeviationOpen rebuilt on the OS surface: stepper from real flags (erkannt, beschreiben und melden, QA-Prüfung simuliert, Ersatzgebinde: WBUI_DSTEPS), required field with counter/aria-invalid/help, Textbaustein toggles (aria-pressed), inline bioConfirm-style "Abweichung gemeldet" state; ids #wbu-reason, [data-chip], reportDeviation handler unchanged. cardInsp (document check) in sim/game.js: stepper (Werte ansehen, Entscheiden, Erfasst), bioFacts rows, "Bereits geprüft" state; Konform/Nicht konform footer buttons and bioConfirm unchanged. Legacy deviation wizard cardDev: OS skin (blue step, radio-card options) + radiogroup/radio/aria-current semantics via bioWizardA11y. New components in bio-ui.js: bioStepper, bioFacts.
6. In-game HUD in the OS language (end of tablet-os.css): objective #mhud (opacity .9, 15 px/1.3), interaction prompt #prompt (graphite glass, blue key cap), subtitle cards #uxb/#spr/#crewr/#pa (opacity .95, 15 px/1.4, blue avatar, no generic yellow); #bio-comms rail transparent. Contrast target for bright WB1 walls: NOT measured in a browser.
7. Plant panels (.pu): phase rail as OS stepper (blue current, aria-current), evidence as fact cards, blue primary actions: CSS + semantics only, markup not rebuilt.
9. DCS/HMI (F05): deferred by the lead until the slice is approved.
8. Fixed on Gameplay's request: WBUI.lab (label rating result) is reset on accepted resolveDeviation and whenever the result belongs to another container (sim/wb101-ui.js); markers kept; regression-wb101-replacement passes.
10. Added Lucide arrow-left to BIOI (back button / "Alle Einträge" icons).

## Blockers / notes
- Browser jobs only through QA (a28770e13febeced2). I started none after the owner rule.
- Registrations I made: build.js MODS BIO_ICONS, BIO_UI, TABLET_OS, TABLET_OS_CSS; matching placeholders in sim/shell.html.
- Touched outside my original files (by explicit lead ownership): sim/ui.js (F11 line), sim/game.js (F12 button), assets/LICENSE.md.

## File list
sim/wb101-ui.js, sim/wb101.css, sim/dev/wb101-terminal.html, sim/tablet-os.js, sim/tablet-os.css, sim/bio-icons.js, sim/bio-ui.js, sim/ui.js (F11), sim/game.js (F12), assets/LICENSE.md, build.js, sim/shell.html (placeholders).
