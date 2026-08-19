# Kemitek Chemistry Hub

A private, local-first chemistry workspace for Windows with a Nox-powered chromatography copilot, reaction drawing, solvent references, all 118 elements, and practical lab calculators.

## Open it

Double-click **Open Chemistry Hub.cmd**. The launcher starts both local services in the background and opens http://127.0.0.1:3000. Nothing is exposed to the local network or sent to an online chemistry service.

Chemistry Hub now lives inside the Nox repository at `apps/chemistry-hub`. Its launcher resolves the Nox API from that shared repository and uses the local Windows Python environment at `.venv`; it does not depend on OpenClaw, WSL, or an external project path.

## Chromatography scope

- Draw a reaction with the bundled open-source Ketcher editor or enter SMILES manually.
- Review two to eight compounds and select the purification target.
- Compare hexane/ethyl acetate, DCM/methanol, and hexane/diethyl ether on normal-phase silica.
- Inspect predicted Rf, uncertainty, column-volume separation, applicability confidence, and a provisional flash gradient.
- Add a measured TLC point to recalibrate one compound within an eluent family.

The TLC model is a scouting tool trained from the Apache-2.0 `TLC_dataset.xlsx` published with DOI `10.1016/j.chempr.2022.08.008`. It is not an experimental result and does not model unknown by-products, salts, modifiers, silica activity, loading, humidity, or solubility. Confirm the recommendation by TLC and check the current SDS, waste stream, and approved SOP before scale-up.
