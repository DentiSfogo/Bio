# Sources, rule classification and content review (research lead, 2026-12-03)

Purpose: say where each GMP rule in BIO comes from, how strong that basis is, and what in the game text is wrong or overstated.
BIO is a training prototype. Nothing here claims GMP compliance, validation, or qualified-person review. Items marked **SME** need a
qualified pharmaceutical subject-matter expert before they are presented to Lonza OT as representative practice.
Traceability of requirements to code and tests: `docs/TRACEABILITY.md`.

## 1. Method
- Every clause quoted below was read in the primary document on 2026-12-03 (downloaded PDF/XML/HTML, text extracted, quote copied).
  Research did not rely on memory for clause numbers; spot checks of Q7 5.26, 6.52, 8.12, 8.13, 8.15, 8.16 were repeated against the extracted text.
- Only search queries containing regulatory terms were sent to external services. No project content left the VPS.
- "Not verified" means the primary text was not opened. Such items are not used as the basis of a game rule.

## 2. Source register
| Ref | Document | Version | URL |
|---|---|---|---|
| Q7 | ICH Q7 Good Manufacturing Practice Guide for Active Pharmaceutical Ingredients | Step 4, 10 Nov 2000 | https://database.ich.org/sites/default/files/Q7%20Guideline.pdf |
| EU-II | EudraLex Vol. 4 Part II (basic requirements for active substances) = ICH Q7 text **plus** a section 2.2 *Quality Risk Management*, so chapter-2 numbers shift (Quality Unit 2.3 = clauses 2.30–2.32, Production 2.4, Audits 2.5, PQR 2.6). Clauses 2.13, 2.14, 2.16 keep their numbers. | 13 Aug 2014, in operation 1 Sep 2014 | https://health.ec.europa.eu/medicinal-products/eudralex/eudralex-volume-4_en |
| EU-4 | EudraLex Vol. 4 Part I Chapter 4 Documentation | Jan 2011, in operation 30 Jun 2011 | https://health.ec.europa.eu/system/files/2016-11/chapter4_01-2011_en_0.pdf |
| EU-5 | EudraLex Vol. 4 Part I Chapter 5 Production | in operation 1 Mar 2015 | https://health.ec.europa.eu/system/files/2016-11/chapter_5_0.pdf |
| EU-3 | EudraLex Vol. 4 Part I Chapter 3 Premises and Equipment | in operation 1 Mar 2015 | https://health.ec.europa.eu/document/download/18d76565-137b-41d2-a602-794527f708c1_en?filename=chapter_3.pdf |
| A11 | EudraLex Vol. 4 Annex 11 Computerised Systems | Jan 2011, in operation 30 Jun 2011 | https://health.ec.europa.eu/system/files/2016-11/annex11_01-2011_en_0.pdf |
| A11-draft | Revised Chapter 4, Annex 11 and new Annex 22 — **consultation draft**, 7 Jul–7 Oct 2025, not adopted (Vol. 4 page on 2026-12-03 still lists the 2011 texts) | draft | https://health.ec.europa.eu/consultations/stakeholders-consultation-eudralex-volume-4-good-manufacturing-practice-guidelines-chapter-4-annex_en |
| CFR211 | 21 CFR Part 211 *Current Good Manufacturing Practice for **Finished** Pharmaceuticals* | eCFR as of 2026-12-01 | https://www.ecfr.gov/current/title-21/part-211 |
| CFR11 | 21 CFR Part 11 Electronic Records; Electronic Signatures | eCFR as of 2026-12-01 | https://www.ecfr.gov/current/title-21/part-11 |
| PE009 | PIC/S Guide to GMP, PE 009-18 (Part II = ICH Q7 with the same 2.2 QRM insertion as EU-II) | in force 24 Sep 2026 (PE 009-17: 25 Aug 2023) | https://picscheme.org/docview/11331 (intro), https://picscheme.org/docview/11334 (Part II) |
| PI041 | PIC/S PI 041-1 Good Practices for Data Management and Integrity | 1 Jul 2021 | https://picscheme.org/docview/4234 |
| AMBV | Arzneimittel-Bewilligungsverordnung, SR 812.212.1 | Stand 15 Mar 2025 (latest consolidated text on Fedlex, 2026-12-03) | https://www.fedlex.admin.ch/eli/cc/2018/786/de |
| PICS-members | PIC/S member list (Swissmedic: PIC May 1971, PIC Scheme Feb 1996) | 2026-12-03 | https://picscheme.org/en/members |

Not verified (not used as a rule basis): EU Annex 15; a Swissmedic page naming the regional inspectorates (old URLs return 404 after the site
restructure); HMG Art. 60 (only via AMBV Art. 58); ICH Q10 §3.2.2 and PIC/S PI 040-1 (cited in `sim/manual.js`, plausible, not re-read);
Ph. Eur. monograph 0049 (paywalled; values in `QSPEC` are **SME**).

## 3. Clause register (verbatim, abridged with …)
### ICH Q7 (numbering of the ICH text; EU-II/PE009 chapter 2 differ, see §2)
| Clause | Text | Used for |
|---|---|---|
| 2.13 | "There should be a quality unit(s) that is independent of production and that fulfills both quality assurance (QA) and quality control (QC) responsibilities." | QA role independent of operators |
| 2.14 | "The persons authorised to release intermediates and APIs should be specified." | release chain (`shift.js`) |
| 2.15 | "All quality related activities should be recorded at the time they are performed." | contemporaneous Visum |
| 2.16 | "Any deviation from established procedures should be documented and explained. Critical deviations should be investigated, and the investigation and its conclusions should be documented." | deviations |
| 2.22 | QU responsibilities "should not be delegated": "1. Releasing or rejecting all APIs…", "3. Reviewing completed batch production and laboratory control records of critical process steps before release…", "4. Making sure that critical deviations are investigated and resolved", "12. Making sure that effective systems are used for maintaining and calibrating critical equipment" | QA review, calibration system |
| 2.3 (unnumbered list) | Production: "Reviewing all production batch records and ensuring that these are completed and signed"; "Making sure that all production deviations are reported and evaluated…"; "Making sure that the necessary calibrations are performed and records kept" | Meister/production review |
| 3.10, 3.12 | personnel "qualified by appropriate education, training and/or experience to perform and supervise…"; "Training should be regularly conducted by qualified individuals… Records of training should be maintained. Training should be periodically assessed." | qualified verifier, refresher |
| 5.21 | "Written procedures should be established for cleaning of equipment and its subsequent release for use…" incl. "Inspection of equipment for cleanliness immediately before use, if practical" | cleaning status check before use |
| 5.26 | "Equipment should be identified as to its contents and its cleanliness status by appropriate means." | status plate |
| 5.30 | critical "Control, weighing, measuring, monitoring and test equipment… should be calibrated according to written procedures and an established schedule." | calibration |
| 5.33 | "The current calibration status of critical equipment should be known and verifiable." | **operator checks status (sticker)** |
| 5.34 | "Instruments that do not meet calibration criteria should not be used." | expired sticker blocks use |
| 5.35 | "Deviations from approved standards of calibration on critical instruments should be investigated to determine if these could have had an impact on the quality… since the last successful calibration." | impact assessment (missing in game, §5 P-4) |
| 5.43 | "…sufficient controls to prevent unauthorized access or changes to data… a record of any data change made, the previous entry, who made the change, and when…" | audit trail |
| 5.45 | "Where critical data are being entered manually, there should be an additional check on the accuracy of the entry. This can be done by a second operator or by the system itself." | v2 on manual entries |
| 6.14 | entries "made indelibly… directly after performing the activities, and should identify the person making the entry. Corrections… dated and signed and leave the original entry still readable." | GDP corrections |
| 6.18 | "If electronic signatures are used on documents, they should be authenticated and secure." | why Visum ≠ e-signature |
| 6.20 | equipment use/cleaning records "should show the date, time (if appropriate), product, and batch number… and the person who performed the cleaning and maintenance." | logbook (J6), status plate card |
| 6.52 | batch record includes "Identity of major equipment (e.g., reactors, driers…) used"; "**Signatures of the persons performing and directly supervising or checking each critical step in the operation**"; "Any deviation noted, its evaluation, investigation conducted…" | second Visum |
| 6.71–6.72 | records of critical steps "reviewed and approved by the quality unit(s) before an API batch is released"; "All deviation, investigation, and OOS reports should be reviewed as part of the batch record review…" | QA review blocks release |
| 8.12 | "Critical weighing, measuring, or subdividing operations should be witnessed or subjected to an equivalent control. Prior to use, production personnel should verify that the materials are those specified in the batch record…" | v2 on weighing |
| 8.13 | "Other critical activities should be witnessed or subjected to an equivalent control." | v2 on other critical steps |
| 8.15 | "Any deviation should be documented and explained. Any critical deviation should be investigated." | deviations |
| 8.16 | "The processing status of major units of equipment should be indicated either on the individual units of equipment or by appropriate documentation, computer control systems, or alternative means." | IN GEBRAUCH tag at Inbetriebnahme |
| 9.44 | packaging/labelling facilities "inspected immediately before use to ensure that all materials not needed for the next packaging operation have been removed… documented…" — the term "line clearance" does **not** occur in Q7 | line clearance basis (by analogy) |
| 11.15 | "Any out-of-specification result obtained should be investigated and documented according to a procedure." | OOS |
| 13.10–13.13 | "A formal change control system should be established…"; impact "should be evaluated" | (change control; not modelled) |
| 14.10 | APIs failing specifications "should be identified as such and quarantined… The final disposition of rejected materials should be recorded." | rejected lots |
| Glossary | **Signed (signature)**: "The record of the individual who performed a particular action or review. This record can be initials, full handwritten signature, personal seal, or authenticated and secure electronic signature." **Deviation**: "Departure from an approved instruction or established standard." **Calibration**: "The demonstration that a particular instrument or device produces results within specified limits by comparison with those produced by a reference or traceable standard…" | Visum = initials; calibration ≠ status check |

### EU GMP Part I, Annex 11, PIC/S
| Clause | Text |
|---|---|
| EU-4 4.7 | "Handwritten entries should be made in clear, legible, indelible way." |
| EU-4 4.8 | "Records should be made or completed at the time each action is taken…" |
| EU-4 4.9 | "Any alteration made to the entry on a document should be signed and dated; the alteration should permit the reading of the original information. Where appropriate, the reason for the alteration should be recorded." |
| EU-5 5.50 | (packaging) "…The line-clearance should be performed according to an appropriate check-list." |
| EU-5 5.21 viii | "use of cleaning status labels on equipment and manufacturing areas" |
| EU-3 3.41 | "Measuring, weighing, recording and control equipment should be calibrated and checked at defined intervals…" |
| A11 §6 | "For critical data entered manually, there should be an additional check on the accuracy of the data. This check may be done by a second operator or by validated electronic means." |
| A11 §9 | audit trail of "all GMP-relevant changes and deletions"; "the reason should be documented"; "regularly reviewed" |
| A11 §12.1, 12.4 | access "restrict[ed]… to authorised persons"; record "the identity of operators entering, changing, confirming or deleting data including date and time" |
| A11 §14 | "Electronic signatures are expected to: a. have the same impact as hand-written signatures within the boundaries of the company, b. be permanently linked to their respective record, c. include the time and date that they were applied." |
| A11-draft §13 (not in force) | full re-authentication at signing; signature meaning (e.g. reviewer, approver); manifestation with full name, username, meaning, date/time; later change makes the record appear unsigned |
| PI041 §9.7 | "All manual data entries of critical data should be verified, either by a second operator, or by a validated computerised means." |

### US (reference only; Part 211 applies to finished pharmaceuticals, APIs are inspected against ICH Q7 guidance)
| Clause | Text |
|---|---|
| 211.101(c) | dispensed component containers "examined by a **second person** to assure that: (1) … released by the quality control unit; (2) The weight or measure is correct…; (3) … properly identified." |
| 211.101(d) | "Each component shall either be added to the batch by one person and verified by a second person or, if… automated equipment under § 211.68, only verified by one person." |
| 211.182 | equipment cleaning/use log; "The persons performing and double-checking the cleaning and maintenance… shall date and sign or initial the log" |
| 211.188(b)(11) | "Identification of the persons performing and directly supervising or checking each significant step in the operation…" |
| 11.50, 11.70, 11.100, 11.300 | signed e-records show printed name, date/time and meaning; signatures linked so they cannot be "excised, copied, or otherwise transferred"; each e-signature "unique to one individual"; unique ID/password combinations |

### Switzerland
| Clause | Text |
|---|---|
| AMBV Art. 4 Abs. 2 | "Die Herstellung von Arzneimitteln hat nach den GMP-Regeln nach Anhang 1 oder 2 zu erfolgen." |
| AMBV Anhang 1 | applicable GMP rules include "c. Leitfaden für die gute Herstellungspraxis… der Europäischen Kommission (EudraLex, Band 4)" and "d. Grundsätze und Leitlinien der Guten Herstellungspraxis nach dem Übereinkommen vom 8. Oktober 1970 zur gegenseitigen Anerkennung von Inspektionen…" (the PIC Convention; the PIC/S Guide is not named explicitly) |
| AMBV Art. 5 Abs. 6 | the FvP "muss unabhängig von der Geschäftsleitung über die Freigabe oder Zurückweisung von Chargen entscheiden." |
| AMBV Art. 7 | "Über die technische Freigabe einer Produktcharge entscheidet die fachtechnisch verantwortliche Person." |
| AMBV Art. 56, 58 | inspectorates accredited with a QMS; Swissmedic supervises cantonal inspectorates to which inspections are delegated (HMG Art. 60) |
How Switzerland applies it: GMP for manufacture is made binding by AMBV Art. 4 via Anhang 1, which points to EudraLex Vol. 4 (whose Part II is ICH Q7)
and to the PIC Convention; Swissmedic is a PIC/S member. Whether and how AMBV Art. 7 (FvP technical release) applies to an **API** manufacturer's
batches is a legal/SME question, not verified here (**SME**). The FvP step in `sim/shift.js` is therefore a plausible Swiss illustration, not a stated legal fact.

## 4. Why the in-game "Visum" is not an electronic signature
Q7's glossary accepts **initials** as a signature on paper, which is what the game imitates. As an *electronic* record, however, Q7 6.18 requires
e-signatures to be "authenticated and secure", and A11 §14 / Part 11 §11.50–11.300 add identity, uniqueness, permanent record linkage and meaning.
BIO's Visum fails these by design: identities are self-chosen initials, PINs are a hash in editable `localStorage`, the verifier NPC's Visum is
applied by the player's click without any authentication (`sim/ux.js` `uxVerSign` → `sim/ui.js` `esign`), and records can be edited outside the program
(`pgTampered` only detects accidents). Wording rule for all agents: say **"Visum (simuliert)"** / "simuliertes Visum", never "elektronische Unterschrift".
Current UI still says "Erste Anmeldung zur elektronischen Unterschrift" — see P-1.

## 5. Classification of game rules (new production architecture, ARCH §3–§4)
Classes: (1) verified original requirement · (2) authoritative regulatory/scientific guidance · (3) general industry practice ·
(4) customer-provided operational requirement · (5) simulation assumption · (6) unverified site-specific requirement · (7) needs qualified pharmaceutical SME approval.

| # | Rule | Class | Basis and limits |
|---|---|---|---|
| G-1 | **One visit per Anlage**: all applicable checks offered together; route by floor/dependency, not by check category | **(4)** + (5) | Owner directive. No regulation prescribes the order of preparation checks. The grouping is a workflow/ergonomics choice; it must not drop any check that the category-wise A2/A3/A5 rows contained. |
| G-2 | **Which checks need a second Visum (v2)** | **(2)** for the principle, **(5)+(7)** for the list | Q7 6.52 (signatures of persons "performing and directly supervising or checking each critical step"), 8.12 (critical weighing/measuring/subdividing witnessed or equivalent control), 8.13 (other critical activities), 5.45 / A11 §6 / PI041 §9.7 (manual entry of critical data), CFR 211.101(c)(d). *Which* steps are critical is defined by each site's master production instructions → the BIO list is a simulation assumption; an SME should confirm it before OT presentation. Recommended minimum v2 set: material identity/status + weighing (B1, B3–B5), charging of materials (IDR3/4, E3/4/6, G2 seed), line clearance/cleaning status release, manual entries of critical values (ENT rows). Calibration-sticker and safety-device checks: v2 is defensible (3) but not required by Q7 → keep as (5). |
| G-3 | **Validity re-check on expiry** (cleaning valid-until, calibration sticker) | **(2)** + (5) | Q7 5.33 (status "known and verifiable"), 5.34 ("should not be used"), 5.21 (cleaning release, inspection before use). The validity periods themselves (BIO: cleaning valid 7 days, `tagInit`) are (5)/(6) — real clean-hold times come from site cleaning validation. |
| G-4 | **Readiness before Inbetriebnahme**; IN GEBRAUCH tag only when ready | **(2)** + (5) | Q7 5.21 (cleaning and release for use), 5.26 (cleanliness status), 5.34, 8.16 (processing status indicated on the unit). The derived "ready" state and the exact list of blockers are (5). |
| G-5 | **Verifier ≠ performer** (no self-approval) | **(1)** + **(2)** | V1 §6 ("verifica con un clic e sigla diversa"); Q7 6.52 and 8.12 ("witnessed"), CFR 211.101(c)(d) ("second person"). Note: Q7 also allows an "equivalent control" (e.g. a validated system) instead of a second person — BIO does not model that alternative (5). |
| G-6 | **No blind approval**: verifier must inspect each evidence item before the Visum is enabled | **(2)** for "checking" · **(5)** for the mechanic | 6.52 "checking", 8.12 "witnessed". The requirement that every item be *opened* in the panel is a teaching mechanic; real verification may be by direct observation of the operation (witnessing) rather than after-the-fact evidence review — an SME should state which BIO intends per step **(7)**. |
| G-7 | **Reject → Anlage blocked**, correction by original operator, fresh verification | **(3)** + (2) partial | Q7 5.34 (do not use non-conforming instruments), 2.16/8.15 (document deviations), 6.14 / EU-4 4.9 / A11 §9 (corrections keep the original, reason recorded). Blocking the whole Anlage on a rejected record is common practice (3); the correct/re-verify loop is (5). Whether a rejected verification must also open a deviation is site-specific **(6)**. |
| G-8 | **Verifier must be qualified** for the template | **(2)** + (6) | Q7 3.10, 3.12. The qualification matrix (who may verify what) is site-specific (6); BIO's `quals` are (5). |
| G-9 | **Calibration status check ≠ performing calibration** (operator reads sticker; E&I calibrates) | **(2)** + (3) | Q7 glossary "Calibration" (comparison with a traceable standard) vs 5.33 (status known and verifiable); 2.3 production "Making sure that the necessary calibrations are performed". Role split operator/E&I is (3)/(6). |
| G-10 | Expired calibration found → instrument not used **and impact since last good calibration assessed** | **(2)** | Q7 5.34 + 5.35. BIO implements only the first half (P-4). |
| G-11 | **Equipment equivalence declared in data** (HY1 not equivalent to R1–R3) | **(5)** | Design rule of ARCH §4; scientifically sensible (hydrogenation adds H₂ detection, inertisation), not a regulatory concept. |
| G-12 | **Equivalent work distributed to qualified colleagues**; player verifies their records | **(4)** + (5) | Owner directive; allocation rule (first instance by learner, then delegated) is a pedagogical assumption. |
| G-13 | **Mandatory assessment items never delegated** | **(4)** + (5) | Owner directive on competency assessment; consistent with Q7 3.12 "Training should be periodically assessed". |
| G-14 | **Line clearance before use** | **(3)** | Term not in Q7; regulatory text exists only for packaging (Q7 9.44, EU-5 5.50). For API equipment, the basis is Q7 5.21 (inspection for cleanliness before use) and 8.16. |
| G-15 | **Equipment logbook entry** (use, batch, date, person) | **(2)** | Q7 6.20, 6.21; CFR 211.182. |
| G-16 | **Release chain** OP → Meister → QA → FvP; open items block | **(2)** + (6) | Q7 2.14, 2.22, 6.71, 6.72; AMBV Art. 5 Abs. 6, Art. 7. Role names (Meister, FvP for API) and sequence are (6)/(7). |
| G-17 | **Deviation classes** minor/major/critical | **(3)** | Q7 only distinguishes "critical" deviations (2.16, 8.15); the three-level scale is industry practice (already stated in `sim/manual.js`). |
| G-18 | **Simulated Visum labelled as not an e-signature** | **(2)** | Q7 6.18, A11 §14, Part 11 — see §4. |
| G-19 | Audit trail append-only; corrections reference superseded record | **(2)** | Q7 5.43, 6.14; EU-4 4.9; A11 §9, §12.4. BIO's trail is not tamper-proof (5), stated in README. |

## 6. Content review of existing game text (manual.js, training.js, field.js, steps.js)
Applied in this commit (Italian source and German translation changed together; i18n tests pass):
| ID | Where | Problem | Correction |
|---|---|---|---|
| A-1 | `sim/steps.js` A3 op | "Controllare la taratura degli strumenti" / "Kalibrierung der Instrumente prüfen" reads as *performing* calibration; the operator only checks status (Q7 glossary vs 5.33) | "Controllare lo stato di taratura degli strumenti" / "Kalibrierstatus der Instrumente prüfen" |
| A-2 | `sim/steps.js` ENT J4, `sim/ui.js` report | theoretical yield shown as **69,3 kg**; code computes `YTH` = 63,7 / 139,11 × 151,16 = **69,22 kg** (the J4 limit text already said 69,2) | 69,2 kg everywhere (ENT label, report line, i18n keys) |
| A-3 | `sim/steps.js` PH E and G chemistry texts | hot-water solubility "oltre 250 g/kg a 95 °C" and "circa 200 g/kg a 90 °C" were presented as facts; they are the model's van 't Hoff **extrapolation** (measured data end at 80 °C, `sim/manual.js` already declares this) | marked "secondo il modello, valore estrapolato" / "laut Modell… extrapolierter Wert"; 8 g/kg at 5 °C marked as measured (Granberg & Rasmuson 1999: 8,21 g/kg) |
| A-4 | `sim/field.js` PPE `gasdet` | norm EN 60079-29-1 covers flammable-gas detectors only; the item is an O₂/H₂ detector | "EN 60079-29-1 · EN 50104" (EN 50104: oxygen detection) |
| A-5 | `sim/training.js` lesson `quality` ref | "ICH Q7 §§2, 6, 11, 13" — §13 is change control, unrelated to OOS/deviations | "ICH Q7 §§2.16, 6.72, 8.15, 11.15 · FDA OOS 2022" |
| A-6 | `sim/training.js` lesson `gdp` ref | "ICH Q7 §6" too broad | "ICH Q7 §6.14" |

Checked and found correct (no change): manual "Le pesate critiche e le altre operazioni critiche…" (= Q7 8.12 + 8.13); deviation definition (= Q7 glossary);
deviation sources "ICH Q7, 2.16 e 8.15"; GDP rules (Q7 6.14, EU-4 4.7–4.9); hydrogen data, 3-cycle inertisation arithmetic (0,21 × 0,2³ ≈ 0,17 %),
H₂ consumption 30,8 Nm³ (457,9 mol × 3 × 22,414 L), CSB nitrogen bulletin (85 incidents, 80 deaths 1992–2002); purified-water limits 5,1 µS/cm and TOC 500 ppb
(Ph. Eur. bulk purified water — **SME** to confirm edition); training lessons `material` §§7, 10, `equipment` §§5, 6, 8, `roles` §§2, 3, `hygiene` §3.2.

Pending — for the director / owning agent (not trivially safe, shared file, or needs SME):
| ID | Where | Finding | Proposed correction | Class |
|---|---|---|---|---|
| P-1 | `sim/ui.js` `esign` dialog | "Primo accesso alla firma elettronica" / "Erste Anmeldung zur elektronischen Unterschrift": implies an e-signature | "Erstes Visum (simuliert): Kürzel und persönlicher Code"; replace "elektronische Unterschrift" with "Visum (simuliert)" throughout; plant.js panel should use the same term | (2) §4 |
| P-2 | `sim/ux.js` `uxVerSign`, `sim/field.js` `VCHK` | 12 of 20 `ver` rows get OP2's Visum with no check at all (blind approval); no reject record | superseded by plant.js `eqInspect`/`eqVerify`; until then document as known gap | (2) G-6 |
| P-3 | `sim/field.js` `FTASK.A2` | line clearance sets the tag to IN USO before verification or readiness (v1 behaviour); conflicts with G-4 | move IN GEBRAUCH to `eqCommission` (plant.js) | (2) G-4 |
| P-4 | `sim/field.js` `REQ['cal:*']`, `fixApply` | expired calibration is fixed by recalibration only; Q7 5.35 requires assessing impact since the last successful calibration (e.g. on weighings already done with WB1) | after E&I recalibration, open a deviation/impact question in the report when the instrument was used while expired (`FLD.flags.badBal` already counts this) | (2) G-10 |
| P-5 | `sim/steps.js` ENT rows IDR8, C5 | manual entries of critical process values have no second check (G2, D7, J2, J4 do via `ver`) | add v2 or a "system check" note; Q7 5.45 / A11 §6 / PI041 §9.7 | (2)+(7) |
| P-6 | `sim/field.js` `FTASK` texts | built with `tf()` at load time → Italian visible in German HUD objective ("HY1 · Piano 2: controlla cartellino e area, poi metti IN USO", real-input bot log) | build task texts lazily (function) or re-build on `setLang` | owner rule (no Italian) |
| P-7 | `sim/ui.js:242`, `sim/i18n.js:16` | disclaimers name the company ("non è un batch record Lonza") | neutral: "kein Batch Record eines realen Betriebs" | owner rule |
| P-8 | `sim/field.js` `tagInit` | cleaning validity 7 days is a model value not listed in the manual's assumption list | add to "Ipotesi del modello" in `sim/manual.js` | (5) |
| P-9 | `sim/manual.js` inspection page | "ispettorati regionali… linee guida GMP di PIC/S, equivalenti a quelle europee": not wrong, but the legal anchor is AMBV Art. 4/Anhang 1 (EudraLex Vol. 4 + PIC Convention); regional inspectorates not verified on a Swissmedic page | cite "AMBV (SR 812.212.1), Art. 4 und Anhang 1" in `src` | (2) |
| P-10 | `sim/i18n.js` lines 24, 26 | stale dead keys with wrong old solubility values (45 g/kg, 40 g/kg at 90–95 °C) | delete | hygiene |
| P-11 | `sim/steps.js` `QSPEC`, manual Ph. Eur. text | limits stated for Ph. Eur. 11th ed.; monograph not accessible to research (paywall) | SME check against the current edition (Ph. Eur. 11.x/12) | (7) |
| P-12 | `sim/shift.js` FvP release | Swiss FvP technical release (AMBV Art. 7) applied to an API batch | SME/legal confirmation; otherwise label "simulierte Freigabe (Rolle standortabhängig)" (already "Simulierte Freigabe") | (7) |
| P-13 | `sim/training.js` `TR_LESSONS` | 8 onboarding lessons unreachable since `trMenu=pgScreen` (`sim/deviation.js:36`) | re-use as onboarding content in the Academy or delete | journey gap |

## 7. Review of `sim/plant.js` check templates and `v2` assumptions
Reviewed: **uncommitted work-in-progress** copy of `sim/plant.js` in worktree `agent-ac3eff84c8aa19f93` (330 lines, file time 2026-12-03 16:00;
no commit on its branch yet). Findings are **by reading the code, not by running it**; production-core should confirm each with a Node test.
`sim/crew.js` (worktree `agent-afebecb917a6008a8`) did not exist yet → colleague-line review pending.

Conforms to §5 (keep):
- Header labels the Visum as simulated, "keine elektronische Unterschrift nach 21 CFR Part 11 / EU GMP Annex 11" (§4 ✓).
- Calibration items are worded as **status** checks ("Kalibrierstatus … prüfen (Plakette)") — G-9 ✓.
- Cleaning validity is compared with a scenario date that advances with simulation time (`plDay`), so expiry can happen during the shift — G-3 ✓.
- `eqInspect`/`eqVerify` refuse the performer as verifier ("Die eigene Aufzeichnung prüft man nicht selbst"), refuse a Visum until every recorded item
  has been inspected (blind attempts counted and audited), require explicit confirm/reject, record discrepancies recorded-vs-observed — G-5, G-6 ✓.
- Rejection → status `rejected`, correction by the original operator creates a new record with `corrects` and supersedes the old one (append-only) — G-7, G-19 ✓.
- `eqSign1` lets an operator sign only the items they performed (attributable, Q7 6.14) ✓.
- Inbetriebnahme sets the tag only when `ready`, with the blocker shown — G-4, Q7 8.16 ✓.
- Equivalence is data (`cls` + template + parameter set); F0/F1 share `filt-std` but have different parameter sets, HY1 has the extra `hydro` template — G-11 ✓.
- `hydro` is `assess:true` (never delegated) — G-13 ✓.
- `FTASK.A2` texts are now built lazily (`get it()`), which removes the Italian-in-HUD defect P-6 for row A2 (other `FTASK` rows still affected).

Findings for production-core:
| ID | Finding | Basis | Proposed change | Class |
|---|---|---|---|---|
| PL-1 | `opInfo` gives **any unknown operator id** the qualification `verify` (e.g. previous-shift verifier `OP5` in `plantPrevShift`). A verifier must be qualified. | Q7 3.10, 3.12; G-8 | unknown ids get `quals:[]`; add OP5 to `OPS` explicitly if the previous shift needs a verifier | (2) |
| PL-2 | The player always holds **all** qualifications (`PL_ALLQ`, incl. `prep-hydro` and `verify`) from the first minute, so a trainee gives second Visa on colleagues' records before passing any module. | Q7 3.10/3.12; owner: competency-based distribution | tie the player's `verify`/`prep-*` to the progression state (`pgState` = Bestanden) or label the player's Visum "unter Aufsicht (Training)" in Academy modes | (5)+(7) |
| PL-3 | `plRefresh` runs for every Anlage every tick, also when it is **in use** or **ZU REINIGEN**: (a) if cleaning validity passes while the Anlage is in use, the clean item reopens, the record is detached and a repeat `prep` task is created; (b) at J5 the tag change to `D` changes the clean item's signature → repeat `prep` tasks for all used equipment at the end of the batch. Cleaning validity (clean-hold time) governs the time **until use starts**; after use the equipment needs cleaning, not a re-check. | Q7 5.21 ("cleaning … and its subsequent release for use", inspection "immediately before use"); (3) clean-hold practice | skip `plRefresh` (or only refresh safety items) while status is `in-use` or `to-clean`; add a Node test that J5 creates no `prep` tasks | (2)+(3) |
| PL-4 | **All** templates have `v2:true` (comment: "angelehnt an ICH Q7 §6.52"). Defensible but stricter than Q7 for identification/area-only templates (S1, T1, Z1, F0/F1). | G-2 | keep as simulation assumption; cite Q7 6.52 **and 8.13** (other critical activities) in the comment; SME may reduce | (5)+(7) |
| PL-5 | Calibration items for HY1/R2/R3 temperature probes and D1 load cells have hard-coded evidence ("gültig bis 31.03.2027") and can never fail; only R1, WB1, N1, HY1 analysers are linked to `INSP['cal:*']`. | teaching value | fine for v1; list in the manual's assumptions | (5) |
| PL-6 | An expired calibration found during preparation blocks the Anlage until E&I recalibrates, but no **impact assessment since the last successful calibration** follows. | Q7 5.35; G-10 | same as P-4: report/deviation question when an instrument was used while out of calibration | (2) |
| PL-7 | Terminology: "Inbetriebnahme" and status "IN BETRIEB". In German GMP usage *Inbetriebnahme* also means *commissioning* (C&Q of new equipment) and *in Betrieb* means *running*; ARCH §3 itself says "IN GEBRAUCH". The owner uses "Inbetriebnahme" (keep it as customer term, class 4), but the **status tag** should read **IN GEBRAUCH** (Q7 8.16 "processing status"). | Q7 8.16; owner term | tag text "IN GEBRAUCH" (also in existing i18n for `IN USO`); define "Inbetriebnahme (für Charge SIM-0001)" once in the glossary/manual | (4) |
| PL-8 | Message "Selbstfreigabe verweigert" for a self-verification attempt: *Freigabe* in GMP German means release (QA/FvP). | Q7 2.14, 2.22; AMBV Art. 7 | "Eigene Aufzeichnung: Zweitkontrolle durch eine andere Person nötig" / audit text "Selbstkontrolle als Zweitkontrolle abgelehnt" | terminology |
| PL-9 | Line clearance item (`area`) is per Anlage and labelled "Line Clearance" | G-14 | fine; it is industry practice (3), not a Q7 term — do not cite Q7 for it | (3) |
| PL-10 | NPC verifiers (`plFallback`) always judge truthfully and never miss a defect. | — | acceptable (5); state it in the manual so trainees do not learn that a colleague's Visum guarantees correctness | (5) |

Still to review when available: `sim/crew.js` colleague lines (Swiss Standard German, no ß, reference real record/task ids, no invented regulatory
claims, no "elektronische Unterschrift"/"Freigabe" for a Visum).

## 8. `sim/crew.js` simulation assumptions (crew engineer, for research review)
All class **(5)** unless noted; labelled in the header comment of `sim/crew.js`.
| # | Assumption | Notes |
|---|---|---|
| CR-1 | NPC work durations per check item (1–2 sim-min) and 1 sim-min per evidence item on verification; walking at 1.45 m/s | Didactic pacing, not time studies. |
| CR-2 | NPCs judge truthfully from the evidence shown in `eqView` (flagged facts) | Same as PL-10; manual line added: a colleague's Visum is not a guarantee. |
| CR-3 | **One deliberate, documented colleague error** per shift (`CREW_ERR`): R3 cleaning validity set to 30.11.2026 and overlooked (recorded «konform») by the colleague who prepares R3 | Scenario device for the Vier-Augen exercise (G-5/G-6). Missed by the player → shift-lead spot check blocks R3, correction and re-verification (G-7). |
| CR-4 | Shift-lead spot check of a record the player confirmed; commissioning withdrawn if wrong | Pedagogical consequence, not a GMP requirement. |
| CR-5 | Availability events: OP2 called away after 3 check items (20 sim-min), OP3 break at 09:00 (15 sim-min); unstarted tasks re-assigned, started ones stay with the performer (Visum only for own checks, plant.js) | Deterministic for testing. |
| CR-6 | Batch-record row verification (ver:1) by a colleague on site, checking VCHK evidence and (A1) the document version | Replaces the former instant OP2 signature; principle Q7 6.52 (2), mechanic (5). |
| CR-7 | Radio lines: Swiss Standard German (no ß), each referencing a task, record or row id; never «Freigabe» or «elektronische Unterschrift» for a Visum | Per research guidance 2026-12-03. |
