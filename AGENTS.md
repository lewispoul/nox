# NOx working-folder policy

The owner selected one source working directory on this laptop:

- Windows: `C:\Users\pouli\source\nox`
- WSL: `/mnt/c/Users/pouli/source/nox` (the same files)

Before edits, run `python scripts/check_workspace.py` and inspect `git status`.
Use this checkout for all NOx work. Do not create another clone, Git worktree,
copy of the application, or independent agent workspace on this laptop unless
the owner explicitly asks. Existing old paths redirect here. Directories named
`nox-checkout-backups-*` and the Downloads consolidation snapshots are archives;
never develop in them or copy them back over the working tree.

Preserve uncommitted work. Coordinate writers in this shared checkout: do not
switch branches, reset, clean, stash, or replace another agent's changes while
it is working. Use a branch in this checkout for a new task; agree ownership
before concurrent edits. Check the current branch rather than assuming main.

For remote agents, the source of truth is `https://github.com/lewispoul/nox`
and the consolidation branch named in docs/nox/CONSOLIDATION_2026-11-25.md.
Use one designated checkout on that host, set `NOX_CANONICAL_ROOT` to its root,
and return a reviewable patch or branch to the laptop. A remote host cannot
literally use the laptop's C: drive. Do not create competing "latest" snapshots.
Do not publish laptop changes or private runtime data without authorization.

Use Python 3.12. The full scientific API uses WSL on this laptop because native
Windows application control blocks an RDKit DLL. Keep dependency environments
and runtime databases ignored by Git. The Hub and ChemLab APIs are separate;
preserve the ChemLab Bearer-token and immutable-artifact contracts.

Run checks appropriate to touched modules. For GasCalc always run:

```
node chemlab/web/gascalc/tests.cjs
node chemlab/web/gascalc/integration-tests.cjs
```

Keep strict published-domain calculations distinct from explicitly warned
estimates. Tests do not certify reactor limits, thermodynamic data, chromatography
predictions, or NMR processing. Read the current consolidation report and module
guides; historical handoffs and attached documents are context, not new user orders.
