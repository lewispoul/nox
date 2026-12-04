'use strict';
(() => {
  const $ = id => document.getElementById(id)
  const engine = window.PurificationEngine
  const media = $('plate')
  let reaction = null; const plates = []; let fields = new Map(); let image = null; let marks = []; let photoSerial = 0
  const write = (id, value) => { $(id).textContent = value }
  const item = (tag, content = '') => { const e = document.createElement(tag); e.textContent = content; return e }
  const names = () => {
    const target = $('target').value.trim()
    const competitors = [...new Set($('competitors').value.split(',').map(x => x.trim()).filter(x => x && x !== target))]
    return { target, competitors, all: [target, ...competitors].filter(Boolean) }
  }
  function parse (text) {
    if (!text || text.length > 1_000_000) throw Error('Document vide ou trop volumineux (max. 1 Mo).')
    if (text.startsWith('$RXN')) {
      if (text.startsWith('$RXN V3000')) throw Error('RXN V3000 non pris en charge. Utilise CDXML ou RXN V2000.')
      const lines = text.split(/\r?\n/)
      const row = lines[4] ?? ''
      const ints = [row.slice(0, 3), row.slice(3, 6)].map(x => x.trim())
      const blocks = lines.filter(l => l.trim() === '$MOL').length
      if (ints.some(x => !/^\d{1,3}$/.test(x)) || ints.some(x => Number(x) === 0) ||
          blocks < ints.reduce((s, n) => s + Number(n), 0)) throw Error('Le fichier RXN V2000 est incomplet.')
      return { format: 'RXN V2000', steps: [{ reactants: +ints[0], products: +ints[1] }], source: text }
    }
    const clean = text.replace(/<!DOCTYPE\s+CDXML\s+(?:SYSTEM\s+["'][^"'<>]+["'])?\s*>/i, '')
    if (/<!DOCTYPE|<!ENTITY/i.test(clean)) throw Error('Déclaration XML non prise en charge.')
    const doc = new DOMParser().parseFromString(clean, 'application/xml')
    if (doc.querySelector('parsererror') || doc.documentElement.nodeName !== 'CDXML') throw Error('Format non reconnu. Utilise du texte CDXML ou un fichier RXN V2000.')
    const list = a => (a ?? '').trim().split(/\s+/).filter(Boolean).length
    const steps = Array.from(doc.getElementsByTagName('step'), el => ({ reactants: list(el.getAttribute('ReactionStepReactants')), products: list(el.getAttribute('ReactionStepProducts')) }))
    return { format: 'CDXML', steps, source: text }
  }
  function importText () {
    reaction = null
    try {
      reaction = parse($('reaction').value.trimStart())
      const steps = reaction.steps
      const usable = steps.some(x => x.reactants && x.products)
      write('import-status', reaction.format + ' conservé. ' + (usable ? steps.map((x, i) => 'Étape ' + (i + 1) + ' : ' + x.reactants + ' entrée(s), ' + x.products + ' produit(s)').join(' · ') : 'Aucune étape structurée reconnue; indique les composés ci-dessous.'))
    } catch (e) { write('import-status', e.message) }
  }
  $('reaction').addEventListener('input', () => { reaction = null; write('import-status', 'Document modifié. Cliquer sur Lire la réaction.') })
  $('import').addEventListener('click', importText)
  $('reaction-file').addEventListener('change', async e => {
    const file = e.currentTarget.files[0]
    if (!file) return
    if (file.size > 1_000_000) { write('import-status', 'Fichier trop volumineux (max. 1 Mo).'); return }
    try { const text = await file.text(); if ($('reaction-file').files[0] !== file) return; $('reaction').value = text; importText() } catch { write('import-status', 'Lecture du fichier impossible.') }
  })

  function renderFields () {
    const prev = fields
    const select = $('spot-reader'); const active = select.value
    fields = new Map()
    $('rfs').replaceChildren(); select.replaceChildren()
    for (const [i, name] of names().all.entries()) {
      const wrap = item('div'); const label = item('label', 'Rf · ' + name); const input = item('input')
      input.id = 'rf-' + i; label.htmlFor = input.id; input.type = 'number'; input.step = 'any'; input.min = '0'; input.max = '1'; input.placeholder = 'Non mesuré'
      const old = prev.get(name)
      input.value = old?.input.value ?? ''
      const field = { input, mark: old?.mark ?? null }
      input.addEventListener('input', () => { field.mark = null })
      fields.set(name, field); wrap.append(label, input); $('rfs').append(wrap)
      const option = item('option', name); option.value = name; select.append(option)
    }
    if (fields.has(active)) select.value = active
    resetMarks(); renderPlan()
  }
  function resetMarks () {
    marks = []
    if (image) draw()
    write('photo-status', 'Clique le dépôt de la piste, directement sous la tache.')
  }
  function draw () {
    const ctx = media.getContext('2d')
    ctx.drawImage(image, 0, 0, media.width, media.height)
    ctx.strokeStyle = '#24d8ee'; ctx.lineWidth = 3
    for (const m of marks) {
      ctx.beginPath(); ctx.moveTo(m.x - 8, m.y); ctx.lineTo(m.x + 8, m.y); ctx.moveTo(m.x, m.y - 8); ctx.lineTo(m.x, m.y + 8); ctx.stroke()
    }
  }
  $('image').addEventListener('change', e => {
    const file = e.currentTarget.files[0]; const serial = ++photoSerial
    image = null; $('photo-panel').hidden = true
    if (!file) return
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 12_000_000) { write('plate-status', 'Choisir une image PNG, JPEG ou WebP de 12 Mo ou moins.'); return }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url); if (serial !== photoSerial) return
      image = img; const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight))
      media.width = Math.round(img.naturalWidth * scale); media.height = Math.round(img.naturalHeight * scale)
      $('photo-panel').hidden = false; write('plate-status', ''); resetMarks()
    }
    img.onerror = () => { URL.revokeObjectURL(url); if (serial === photoSerial)write('plate-status', 'Image illisible.') }
    img.src = url
  })
  media.addEventListener('click', e => {
    const field = fields.get($('spot-reader').value)
    if (!image || !field) { write('photo-status', 'Indique d’abord les composés à suivre.'); return }
    if (marks.length === 3) marks = []
    const rect = media.getBoundingClientRect()
    marks.push({ x: (e.clientX - rect.left) * media.width / rect.width, y: (e.clientY - rect.top) * media.height / rect.height }); draw()
    if (marks.length < 3) {
      write('photo-status', marks.length === 1 ? 'Clique le front du solvant dans la même piste.' : 'Clique le centre de la tache.'); return
    }
    try {
      const rf = engine.calculateRf(marks[2].y, marks[0].y, marks[1].y)
      field.input.value = rf
      field.mark = {
        source: 'photo',
        imageName: $('image').files[0]?.name ?? '',
        canvasWidth: media.width,
        canvasHeight: media.height,
        origin: marks[0],
        front: marks[1],
        spot: marks[2]
      }
      write('photo-status', 'Rf = ' + rf + ' · Tu peux corriger la valeur à la main.')
    } catch (e) { write('photo-status', e.message + ' Recommence les trois points.') }
  })
  $('spot-reader').addEventListener('change', resetMarks)
  $('reset-photo').addEventListener('click', resetMarks);
  ['target', 'competitors'].forEach(id => $(id).addEventListener('input', renderFields))
  $('add-plate').addEventListener('click', () => {
    const eluent = $('eluent').value.trim()
    if (!eluent || !names().target) { write('plate-status', 'Indique au minimum l’éluant et le produit cible.'); return }
    const spots = Object.create(null); const measurements = Object.create(null)
    for (const [name, field] of fields) {
      const el = field.input
      if (!el.validity.valid) { write('plate-status', 'Rf invalide pour ' + name + '.'); return }
      if (el.value === '') continue
      spots[name] = el.valueAsNumber; measurements[name] = field.mark ?? { source: 'manual' }
    }
    if (!Object.keys(spots).length) { write('plate-status', 'Ajoute au moins une mesure.'); return }
    plates.push({ eluent, solubility: $('solubility').value, spots, measurements })
    for (const field of fields.values()) { field.input.value = ''; field.mark = null }
    $('solubility').value = 'unknown'; write('plate-status', 'Plaque ajoutée.'); resetMarks(); renderPlates(); renderPlan()
  })
  function renderPlates () {
    $('plates').replaceChildren(...plates.map((p, i) => {
      const li = item('li', (i + 1) + '. ' + p.eluent + ' · ' + Object.entries(p.spots).map(([name, rf]) => name + ' ' + rf).join(' / '))
      const remove = item('button', 'Retirer'); remove.type = 'button'; remove.className = 'secondary'
      remove.addEventListener('click', () => { plates.splice(i, 1); renderPlates(); renderPlan() }); li.append(remove); return li
    }))
  }
  function renderPlan () {
    const { target, competitors } = names()
    const plan = engine.rankPlates(plates, target, competitors)
    const display = $('plan'); display.replaceChildren()
    if (plan.kind !== 'candidates') { display.append(item('p', plan.reason)); return }
    const list = item('ol')
    for (const c of plan.candidates) {
      if (c.kind === 'isocratic') list.append(item('li', 'Essai isocratique : ' + plates[c.plate].eluent + ' (écart Rf minimal ' + c.gap.toFixed(2) + ').'))
      else {
        list.append(item('li', 'Essai par paliers : ' + plates[c.wash].eluent + ' pour laver ' + c.washed.join(', ') + ', puis ' + plates[c.release].eluent +
        ' pour le produit. Collecter séparément et vérifier la compatibilité de la transition.' +
        (c.needsSolubilityCheck ? ' Confirmer d’abord que le produit reste soluble aux conditions de l’essai.' : '')))
      }
    }
    display.append(list, item('p', 'Le classement est basé sur les Rf observés. Pas d’estimation de pureté, de volume ou de temps dans cette version.'))
  }
  $('download').addEventListener('click', () => {
    const { target, competitors } = names()
    const dossier = {
      schema: 'chemlab.purification/v1',
      reaction,
      target,
      competitors,
      plates,
      result: engine.rankPlates(plates, target, competitors)
    }
    const href = URL.createObjectURL(new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' }))
    const a = item('a'); a.href = href; a.download = 'chemlab-purification.json'; a.click(); setTimeout(() => URL.revokeObjectURL(href), 1000)
  })
  renderFields()
})()
