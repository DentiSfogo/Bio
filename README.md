# Pharma Simulator — API training

Offline educational simulator of a generic API manufacturing department. Open the generated index.html in a WebGL-capable desktop browser; no backend or network is needed. Italian and German. The CDN variant needs internet access.

- Academy: eight introductory scenario questions, five mission packages with guided, supervised and exam stages, then the full batch challenge. Local per-operator progress and anonymous CSV.
- Free practice: any mission, no qualification credit.
- Process engine, field tasks, batch records, laboratory samples, events and inspection remain based on the existing simulator.
- On-the-job safety (`sim/safety.js`): a SiFo (Sicherheitsvorschrift) sign hangs next to every equipment status tag and opens before each activity; the operator chooses the clothing in the locker (standard set, disposable suit, FFP3 or powered respirator, double gloves, face shield, chemical gloves, apron, portable O₂/H₂ detector) and the activity does not start with the wrong set. The 3D operator shows what is worn.
- LOTO and work permit: repairs that open equipment (centrifuge cloth, filter cartridge, Nutsche plate, flange gasket) start only after the operator has isolated, locked, tried and gas-tested in the right order.
- Labels can be wrong: weighed containers and samples are labelled by picking one of three printed labels; a wrong one blocks charging, is refused by the laboratory and is caught by the second-person check.
- Sight glasses: the camera goes inside the vessel; the observation recorded in the batch record is compared with what was really there.
- Colleagues on the radio know the current step and warn about a visit; a visitor may walk up behind the operator unannounced.
- State-driven procedural sound is not a field recording and is not an alarm-system reference.
- All equipment, batch values, timing, identities and operating instructions are educational assumptions unless explicitly sourced in the manual. Not a validated training system, real SOP, electronic signature, release record or digital twin. The role structure and award thresholds are illustrative; real qualifications require authorized review. Local storage is editable by the user and is not an LMS or regulated record.

See `docs/AUDIT.md` for a severe review from five viewpoints (process chemists, game studio, human factors, simulator design, shop-floor user) with what was fixed and what is still open.

## Build and verify

    node sim/test/run.js
    node sim/test/field.js
    node sim/test/regression-training.js
    node sim/test/regression-safety.js
    node build.js

## Data: measured versus assumed

- Measured and cited in the in-app manual: paracetamol solubility in water 0–30 °C (Granberg and Rasmuson 1999) and 40–80 °C (de Souza et al. 2017, NIST ThermoML), product limits checked against Ph. Eur. monograph 0049 (7th ed.), hydrogen flammability and ignition data, acetic anhydride flash point, harmonised classification of 4-aminophenol, ICH Q7 / EU GMP clause numbers (checked against the primary texts).
- Assumed for teaching: solubility above 80 °C (van 't Hoff extrapolation), the 7 K metastable zone, hydrogen detector set points, kinetics, heat-transfer coefficients, batch size, tag numbers, alarm limits and all timings. The in-app manual page "Cosa è vero e cosa è semplificato" lists them. A one-to-one copy of a real plant needs that plant's own data, which this project deliberately does not contain.

## Regulatory references

- ICH Q7, especially sections 2, 3, 5, 6, 8 and 11: https://www.fda.gov/regulatory-information/search-fda-guidance-documents/q7a-good-manufacturing-practice-guidance-active-pharmaceutical-ingredients
- FDA OOS guidance (May 2022): https://www.fda.gov/regulatory-information/search-fda-guidance-documents/investigating-out-specification-oos-test-results-pharmaceutical-production-level-2-revision

Independent QA review is represented as a hold, not an automatic simulated legal release. API release responsibilities depend on authorization and the site quality system.

## Remaining acceptance criteria

Site-validated SOPs, CAD/layout, authentic licensed audio, real trainer demonstrations, configurable roles and site training records, multi-user LMS, complete deviation investigation/QA approval, customer audit and evidence-based inspector interaction, visual/hardware review on target devices. Do not represent these as complete.
