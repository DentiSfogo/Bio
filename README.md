# Pharma Simulator — API training

Offline educational simulator of a generic API manufacturing department. Open the generated index.html in a WebGL-capable desktop browser; no backend or network is needed. Italian and German. The CDN variant needs internet access.

- Academy: eight introductory scenario questions, five mission packages with guided, supervised and exam stages, then the full batch challenge. Local per-operator progress and anonymous CSV.
- Free practice: any mission, no qualification credit.
- Process engine, field tasks, batch records, laboratory samples, events and inspection remain based on the existing simulator.
- State-driven procedural sound is not a field recording and is not an alarm-system reference.
- All equipment, batch values, timing, identities and operating instructions are educational assumptions unless explicitly sourced in the manual. Not a validated training system, real SOP, electronic signature, release record or digital twin. The role structure and award thresholds are illustrative; real qualifications require authorized review. Local storage is editable by the user and is not an LMS or regulated record.

## Build and verify

    node sim/test/run.js
    node sim/test/field.js
    node sim/test/regression-training.js
    node build.js

## Regulatory references

- ICH Q7, especially sections 2, 3, 5, 6, 8 and 11: https://www.fda.gov/regulatory-information/search-fda-guidance-documents/q7a-good-manufacturing-practice-guidance-active-pharmaceutical-ingredients
- FDA OOS guidance (May 2022): https://www.fda.gov/regulatory-information/search-fda-guidance-documents/investigating-out-specification-oos-test-results-pharmaceutical-production-level-2-revision

Independent QA review is represented as a hold, not an automatic simulated legal release. API release responsibilities depend on authorization and the site quality system.

## Remaining acceptance criteria

Site-validated SOPs, CAD/layout, authentic licensed audio, real trainer demonstrations, configurable roles and site training records, multi-user LMS, complete deviation investigation/QA approval, customer audit and evidence-based inspector interaction, visual/hardware review on target devices. Do not represent these as complete.
