# Roadmap for a complete open chemistry suite

The goal is a local-first, reproducible suite built around open tools and explicit scientific provenance. “Complete” should mean coherent workflows with validation and applicability limits, not a collection of unlabelled predictors.

## Priority 0 — make the current foundation dependable

1. Add an in-app engine-status page showing RDKit, XTB, Psi4, Cantera, Redis and worker versions and availability.
2. Version every API request/result schema and persist complete calculation provenance.
3. Add durable project, molecule, calculation and artifact records with export/import and backup.
4. Add a unified job dashboard with progress, logs, cancellation, retry and artifact preview.
5. Finish the CJ implementation or remove it from production navigation until scientifically validated.
6. Mount and test authentication only when multi-user mode is actually required; keep local single-user mode simple.
7. Add numerical regression fixtures, reference molecules and method-specific acceptance tolerances.

## Priority 1 — cheminformatics workbench

RDKit already supplies the natural core for descriptors, fingerprints, reactions and similarity; its official documentation also covers descriptor calculation and fingerprint generators: https://www.rdkit.org/docs/

1. Structure import/export for SMILES, SMARTS, InChI, MOL/SDF, RXN, XYZ, PDB and common quantum-chemistry formats.
2. Structure validation, sanitization report, salts/mixtures separation, charge normalization, tautomer handling, stereochemistry enumeration and protonation-state variants.
3. Molecular formula, exact/average mass, elemental analysis, DBE, fragments, Lipinski/Veber-style descriptors, alerts and configurable descriptor panels.
4. Fingerprints, pairwise similarity, substructure/SMARTS search, maximum common substructure, clustering and diversity selection.
5. Batch molecule tables with CSV/SDF import, calculated columns, filters, duplicate detection and provenance-preserving export.
6. 2D depiction and 3D conformer generation with RMSD/energy tables. Open Babel can complement RDKit for file conversion, force fields and conformer search: https://openbabel.org/docs/
7. Reaction balancing, atom mapping, stoichiometric tables, theoretical yield, reagent equivalents and reaction-difference fingerprints.

## Priority 2 — computational chemistry workflows

1. Complete XTB installation and expose GFN0/1/2-xTB, GFN-FF, optimization, single point, frequencies where supported, charges, orbitals, dipole, solvation and batch conformer refinement.
2. Add CREST conformer/rotamer ensemble sampling, energy windows, clustering, Boltzmann populations and ensemble export. CREST is designed as a driver for xTB conformational sampling: https://crest-lab.github.io/crest-docs/
3. Expand Psi4 into guided single-point, geometry optimization, frequency/thermochemistry, counterpoise, SAPT and property workflows. Psi4's Python API supports optimization, frequency calculations and SAPT: https://psi4.github.io/psi4docs/
4. Add method/basis/dispersion/solvent presets with applicability notes rather than exposing raw keywords first.
5. Add potential-energy scans, conformer comparison, reaction-energy diagrams, transition-state/IRC workflow and frequency validation.
6. Add NMR shielding, IR/Raman spectra, UV/visible excited-state results where supported, with scaling/calibration and export.
7. Add cube, electrostatic-potential, density, orbital and geometry visualization in a general 3D viewer.
8. Use QCSchema-style structured records and an engine-neutral adapter layer. ASE is a strong orchestration option because it provides a central atom object and calculator interfaces for multiple codes: https://ase-lib.org/

## Priority 3 — property models and analytical chemistry

1. Curated, versioned QSPR models for logP/logD, pKa, solubility, boiling point, vapor pressure and chromatographic retention, each with applicability domain and uncertainty.
2. Chromatography expansion to reverse-phase LC, HPLC gradients, GC retention and user-specific active-learning calibration.
3. Spectral workspace for JCAMP-DX, CSV and vendor-neutral NMR/IR/UV/LC-MS data, peak tables, overlays, baseline/integration metadata and links to structures.
4. qNMR workflow with standard records, purity/dilution tracking, uncertainty propagation and duplicate-safe solvent-specific references.
5. Unit-aware uncertainty propagation across every calculator and result export.

## Priority 4 — molecular mechanics and dynamics

1. Small-molecule force-field setup, energy minimization and conformer refinement.
2. OpenMM workflows for force evaluation, integration, minimization and simulation through its Python application layer: https://docs.openmm.org/latest/api-python/
3. Trajectory upload/inspection, RMSD/RMSF, radius of gyration, distances, angles, hydrogen bonds, clustering and principal-component analysis with MDAnalysis: https://docs.mdanalysis.org/
4. Explicit warnings and validation around protonation, parameters, periodic boundaries, equilibration, convergence and sampling.

## Priority 5 — laboratory and knowledge integration

1. Project/sample/reaction notebook linking structures, calculations, spectra, TLC observations and files.
2. Solvent/reagent inventory, SDS links, compatibility flags and waste-stream metadata without pretending to replace approved EHS systems.
3. Reusable calculation templates and method cards with citations, version locks and validation status.
4. Searchable local knowledge base across molecules, jobs, experimental observations and literature notes.
5. Signed result bundles containing inputs, software versions, logs, checksums and human approval state.

## Suggested implementation order

1. Engine status, durable projects and unified jobs.
2. Structure conversion/validation and batch molecule table.
3. XTB + CREST guided workflows and a 3D viewer.
4. Expanded Psi4 workflows and provenance records.
5. Spectra/qNMR and chromatography learning loops.
6. Molecular dynamics only after molecule identity, parameterization and artifact handling are mature.
