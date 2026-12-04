/* Deterministic advisory planner; no external calls. */
'use strict';
(function (root) {
  const limits = Object.freeze({ targetMin: 0.15, targetMax: 0.40, gap: 0.10, pinned: 0.05, wash: 0.32 })
  const validRf = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1
  function calculateRf (point, origin, front) {
    if (![point, origin, front].every(Number.isFinite) || origin <= front ||
        point < front || point > origin) throw Error('Le dépôt doit être sous le front et la tache entre les deux.')
    return Math.round(1000 * (origin - point) / (origin - front)) / 1000
  }
  const smallGap = gap => Math.round(gap * 1e6) / 1e6 < limits.gap
  function rankPlates (plates, target, competitors) {
    const peers = [...new Set(competitors)].filter(x => x && x !== target)
    if (!target || !peers.length) return { kind: 'need-data', reason: 'Indique le produit cible et au moins une impureté ou tache à suivre.', candidates: [] }
    const rows = plates.map((p, i) => {
      const rf = p.spots[target]
      const missing = peers.filter(id => !validRf(p.spots[id]))
      const distances = peers.filter(id => validRf(p.spots[id])).map(id => Math.abs(rf - p.spots[id]))
      const gap = validRf(rf) && distances.length ? Math.min(...distances) : null
      return { i, rf, missing, gap, complete: validRf(rf) && !missing.length }
    })
    const useful = r => validRf(r.rf) && r.rf >= limits.targetMin && r.rf <= limits.targetMax
    const candidates = []
    for (const row of rows) {
      if (row.complete && plates[row.i].solubility !== 'no' && useful(row) && !smallGap(row.gap)) {
        candidates.push({ kind: 'isocratic', plate: row.i, gap: row.gap })
      }
      if (!row.complete || row.rf > limits.pinned || plates[row.i].solubility === 'no') continue
      const washed = peers.filter(id => plates[row.i].spots[id] >= limits.wash)
      if (!washed.length) continue
      const retained = peers.filter(id => !washed.includes(id))
      for (const release of rows) {
        if (release.i === row.i || !useful(release) || plates[release.i].solubility === 'no') continue
        const stop = retained.some(id => !validRf(plates[release.i].spots[id]) ||
          smallGap(Math.abs(release.rf - plates[release.i].spots[id])))
        if (!stop) {
          candidates.push({
            kind: 'wash-release',
            wash: row.i,
            release: release.i,
            washed,
            needsSolubilityCheck: plates[row.i].solubility !== 'yes' || plates[release.i].solubility !== 'yes'
          })
        }
      }
    }
    candidates.sort((a, b) => Number(a.kind !== 'isocratic') - Number(b.kind !== 'isocratic') || (b.gap ?? 0) - (a.gap ?? 0))
    if (candidates.length) return { kind: 'candidates', candidates, rows }
    if (!rows.some(r => r.complete)) return { kind: 'need-data', reason: 'Aucune CCM complète : une tache non mesurée n’est pas un Rf de zéro.', candidates, rows }
    return { kind: 'screen', reason: 'Pas de séparation convaincante dans les conditions documentées. Tester une autre sélectivité si les taches restent proches; sinon compléter la série du même mélange.', candidates, rows }
  }
  const api = { limits, calculateRf, rankPlates }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.PurificationEngine = api
})(globalThis)
