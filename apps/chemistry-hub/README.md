# Chemistry Hub

A private, local-first chemistry workspace for Windows with a Nox-powered chromatography copilot, reaction drawing, solvent references, all 118 elements, and practical lab calculators.

## Open it

Double-click **Open Chemistry Hub.cmd**. The launcher starts both local services in the background and opens http://127.0.0.1:3000. Nothing is exposed to the local network or sent to an online chemistry service.

Chemistry Hub lives inside the Nox repository at `apps/chemistry-hub`, which is the single source of truth for the interface. Its launcher resolves the Nox API from that shared repository. It never depends on OpenClaw or an external project path. When Windows application-control policy blocks RDKit native libraries, the launcher uses the isolated Nox runtime in WSL while continuing to run the source from this Codex project.

For a complete developer environment, install the root `requirements-all.txt`. The active backend/frontend inventory is documented in `docs/CHEMISTRY_HUB_INVENTORY.md`; proposed additions are prioritized in `docs/CHEMISTRY_SUITE_ROADMAP.md`.

The **System** tab reads the active Nox runtime and reports RDKit, the
chromatography model, xTB, CREST, Psi4, Cantera and Redis. On this Windows
installation, xTB is kept in an isolated WSL environment prepared by
`scripts/install_xtb_wsl.sh`; the launcher adds it to Nox automatically without
changing the user's shell configuration.

## Calculator library

The calculator tab contains 56 tools across stoichiometry, solutions, reactions, physical chemistry, acid–base chemistry, analytical chemistry, thermodynamics, kinetics, electrochemistry, spectroscopy, computational chemistry and lab operations. Calculators are unit-explicit estimates; method assumptions and experimental limits still need to be checked before use.

## Chromatography scope

- Draw a reaction with the bundled open-source Ketcher editor or enter SMILES manually.
- Review two to eight compounds and select the purification target.
- Compare hexane/ethyl acetate, DCM/methanol, and hexane/diethyl ether on normal-phase silica.
- Inspect predicted Rf, uncertainty, column-volume separation, applicability confidence, and a provisional flash gradient.
- Add a measured TLC point to recalibrate one compound within an eluent family.

The TLC model is a scouting tool trained from the Apache-2.0 `TLC_dataset.xlsx` published with DOI `10.1016/j.chempr.2022.08.008`. It is not an experimental result and does not model unknown by-products, salts, modifiers, silica activity, loading, humidity, or solubility. Confirm the recommendation by TLC and check the current SDS, waste stream, and approved SOP before scale-up.
