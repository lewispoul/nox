# NOx local consolidation — 25 November 2026

## Canonical source and review branch

- Windows: `C:\Users\pouli\source\nox`
- WSL: `/mnt/c/Users/pouli/source/nox` — the same files, not another clone.
- Local branch: `consolidate/local-20261125`.
- Upstream: `https://github.com/lewispoul/nox.git`.
- This consolidation remains local. No branch was pushed and no PR was opened.

The root `AGENTS.md`, `CLAUDE.md`, and `.github/copilot-instructions.md` define
one laptop checkout and coordinated writes. Conditional NOx instructions were
also added to the Windows and WSL Codex/Claude user instruction files. The two
saved Codex NOx project roots were changed through the local app-server project
API and its saved desktop cache; reopen Codex if the sidebar still shows C:\.

## Sources inspected and integrated

Eleven original Git working directories were inspected: the pilot, artifact,
Graphify, legacy Windows clone, Codex Chemistry Hub clone, WSL clone, WSL
OpenClaw shared clone, Orca main, Orca brittlestar, and two Orca Copilot worktrees.
The Windows OpenClaw shared-project folder was also inspected: it was an
incomplete stub with no unique source. `pinox` is a different upstream repository
and was deliberately left alone.

| Source | Integration decision |
|---|---|
| nox-pilot-fix / gascalc-parr | Retained all Stull catalogue data, warned extrapolation, redesigned/sidebar UI, Parr and additional calculators, reference tests, configured Stull PDF route. |
| nox-artifacts | Merged authenticated immutable experiment-artifact API/storage, ownership, limits, conflict handling and tests. |
| nox-graphify | Merged optional isolated developer graph tooling, exclusions and policy test. |
| Codex Chemistry Hub | Merged committed Hub/chromatography work and uncommitted persistent SQLite jobs, library and spectra APIs/UI, engine status, expanded calculators, 3D viewer, local launcher and xTB output parsing. |
| WSL NOx | Integrated the private local launcher, shared compatibility entry points, explicit local/Redis dispatch selection, no ambiguous-enqueue local fallback, chromatography scientific fallbacks, updated request contracts and runtime tests. |
| C:\Dev legacy Windows | Documentation moves were already in the Hub ancestry; remaining shell differences were executable-mode/line-ending noise. Historical branch refs remain imported for recovery. |
| Orca main | ChemLab changes were identical or formatting-equivalent to newer merged fixes. Kept the optional-semicolon test instrumentation improvement while retaining LF/CRLF coverage. |
| Orca brittlestar and Copilot checkouts | Older baselines or shell executable-mode changes; no additional current application feature. |
| OpenClaw WSL/shared stub | Older baseline and two environment-probe text files; retained in backups rather than adding probes to active source. |

The untracked Orca `.github/github-app.yml` enabling automated sessions was
preserved in its original and snapshot, not activated as part of consolidation.
Older dependency/feature branch histories are preserved as `import-*` refs;
obsolete branch versions were not allowed to overwrite newer code blindly.
Remote origin refs were refreshed read-only; current foundation/artifact-contract
merge ancestry was incorporated.

## Overlap resolutions

- Combined the artifact router and configured Stull PDF route in `chemlab/app.py`.
- Preserved the WSL local/Redis storage-and-dispatch contract and the Hub SQLite
  backend. SQLite selection and state-database changes are regression-tested.
- Kept chromatography and the library enabled in the full API; the minimal
  runtime disables both RDKit-dependent modules explicitly.
- Removed conflicting duplicated scientific pins and used versions observed in
  the working Hub environment. `requirements-all.txt` is the current complete
  install; `requirements-dev.txt` contains developer tools, and the historical
  `dev-requirements.txt` forwards to it. Phase-2 requirement documents remain
  historical and are not combined into the current installation.
- Fixed quoting of the native Python dependency probe in the Windows launcher;
  it checks the complete API import and native xTB before choosing that runtime.
  WSL API startup now binds loopback. Added direct NOx/GasCalc launchers.
- Added cross-platform line-ending rules and retained historical README content
  under `docs/legacy` while giving the current README one set of startup paths.

## Preservation and path redirects

Windows originals: `C:\Users\pouli\source\nox-checkout-backups-20261125`.
WSL originals: `/home/pouli/nox-checkout-backups-20261125`.
History bundles, original dirty patches/files, hashes, inventory, and test logs:
`C:\Users\pouli\Downloads\Nox_Consolidation_2026-11-25`.

Eight former Windows source paths are junctions to the canonical folder; both
former WSL paths are symbolic links to it. Two Orca directory roots were held
open by Windows and could not be renamed: their contents were preserved in the
archive, and the emptied roots now contain redirect instructions and a
`current-nox` junction. They contain no independent source checkout. See
[the full mapping](consolidated-workspaces.json).

Linked Git worktree metadata was repaired in the archived repositories and
verified. The failed partial Orca directory move was recovered without dropping
files; its intermediate duplicate is also preserved as `orca-main-move-recovery`.
Original changed-file hashes were checked after archiving.

Private SQLite databases were copied with SQLite's backup API into
`.nox-data/chemistry_hub.sqlite3` and `.run/chemlab-local.sqlite3`. Original runtime
folders and credentials remain preserved in the archives. Generated dependency
and runtime files remain ignored by Git. New shell sessions must change to the
canonical directory; an already open process can retain its old working-directory
handle until it is closed or changes directory.

## Verification

| Check | Observed result |
|---|---|
| Full relevant combined Python modules in WSL, including installed xTB | 125 passed |
| Native Windows ChemLab plus merged regression tests | 63 passed |
| Native minimal and merged runtime contracts, RDKit modules explicitly disabled | 10 passed |
| Native local API/job smoke | health and synthetic echo job passed |
| Chemistry Hub npm production build/tests | 6 passed |
| GasCalc numerical suite | 44,709 points passed |
| GasCalc integration suite | existing CC, comparisons, boiling states, ideal gas, mole conversion and Parr cases passed |
| Extra GasCalc catalogue/extrapolation/reference suites | all four passed |
| ChemLab Node UI and race suites | both passed |
| Graphify optional policy test | 1 passed |
| NMR raw FID proof | 8,192 real/imaginary pairs and fixture SHA-256 verified |
| Live canonical Hub/API/GasCalc HTTP | 200 on ports 3000, 8080 and 8091 |
| Real local xTB synthetic water job | done; energy -5.06577462 hartree |

The initially skipped WSL case concerned xTB not being on the test shell PATH.
The final run with the installed xTB environment passed all 125 tests. Full native Windows scientific
test collection is blocked by Windows application control rejecting an RDKit
DLL; it is not reported as a passing Windows scientific suite. The working Hub
uses its WSL fallback. Status reports RDKit, the chromatography model, and xTB
available; CREST, Psi4, Cantera and Redis are unavailable. Redis is optional for
the selected local SQLite job mode. No Windows security controls were changed.

The Hub build still reports its existing large-bundle warning, React/Ketcher
peer dependency warnings, and dependency-owned 3Dmol eval warning. The NMR
proof verifies raw decoding only; ppm/FT/phase/integration and mobile behavior
remain unvalidated. Parr hardware limits and thermodynamic/correlation data
are not certified by software tests. This was a module-focused consolidation,
not a validation of every historical deployment or optional engine.

## Future remote work

Remote machines cannot directly use this private Windows directory. Before a
remote agent can use this exact consolidated source and policy, publish the
reviewed `consolidate/local-20261125` branch to the upstream repository. That
publication has not been performed. Remote agents should use one designated
checkout per host, set `NOX_CANONICAL_ROOT`, and return a branch/patch for
integration into the laptop's canonical folder. Orca was started for configuration; its existing NOx registration resolves
through the C:\Dev junction to this folder, and its base ref was set to
`consolidate/local-20261125`. Local agent guidance and paths
are configured now; no claim is made that unpublished files already govern
remote agents.
