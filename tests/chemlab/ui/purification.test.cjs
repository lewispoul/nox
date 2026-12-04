const assert = require('node:assert/strict')
const { test } = require('node:test')
const { calculateRf, rankPlates } = require('../../../chemlab/web/purification/engine')
const plate = (p, i, solubility = 'unknown') => ({ eluent: 'éluant', solubility, spots: { p, i } })
const rank = (...plates) => rankPlates(plates, 'p', ['i'])
test('Rf measures from origin, not from image edge', () => {
  assert.equal(calculateRf(81, 100, 20), 0.238)
  for (const triplet of [[5, 3, 3], [11, 10, 0], [-1, 10, 0], [NaN, 10, 0]]) assert.throws(() => calculateRf(...triplet))
})
test('supports a well-separated isocratic candidate', () => {
  const result = rank(plate(0.27, 0.60))
  assert.equal(result.candidates[0].kind, 'isocratic')
  assert.ok(Math.abs(result.candidates[0].gap - 0.33) < 1e-9)
})
test('wash and then release with separate analysis and solubility check', () => {
  const res = rank(plate(0.02, 0.42), plate(0.3, undefined))
  assert.deepEqual(res.candidates, [{ kind: 'wash-release', wash: 0, release: 1, washed: ['i'], needsSolubilityCheck: true }])
  assert.equal(rank(plate(0.02, 0.42, 'no'), plate(0.3, 0.31)).kind, 'screen')
})
test('rejects missing Rf and low selectivity', () => {
  assert.equal(rank(plate(0.29, undefined)).kind, 'need-data')
  assert.equal(rank(plate(0.29, 0.32), plate(0.25, 0.28)).kind, 'screen')
})
test('a second retained impurity cannot be ignored during release', () => {
  const a = plate(0.02, 0.42); a.spots.other = 0.03
  const b = plate(0.25, undefined); b.spots.other = 0.27
  assert.equal(rankPlates([a, b], 'p', ['i', 'other']).kind, 'screen')
})
