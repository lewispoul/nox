/* NOx pilot UI: no third-party resources; credentials and drafts live in memory. */
'use strict';
(function (root) {
  function makeOutbox (idFactory) {
    let pending = null
    let busy = false
    return {
      get pending () { return pending },
      get busy () { return busy },
      async send (experimentId, text, transport) {
        if (busy) throw new Error('Un envoi est déjà en cours.')
        if (!pending) {
          if (!experimentId || !text.trim()) throw new Error('Expérience et note requises.')
          pending = Object.freeze({ event_id: idFactory(), experiment_id: experimentId, text: text.trim() })
        }
        busy = true
        try {
          const result = await transport(pending)
          if (result.event_id !== pending.event_id || result.experiment_id !== pending.experiment_id ||
              result.text !== pending.text || result.status !== 'draft_local') {
            throw new Error('Confirmation inattendue : état de sauvegarde à vérifier.')
          }
          pending = null
          return result
        } finally { busy = false }
      }
    }
  }
  function apiError (status, body) {
    if (status === 401) return 'Jeton refusé. Reconnecter la session.'
    if (status === 409) return 'Identifiant déjà utilisé avec un contenu différent. Vérifier le journal avant toute nouvelle saisie.'
    if (status === 404) return 'Projet, expérience ou route introuvable. Vérifier que le pilote NOx est à jour.'
    if (status === 422) return 'Données refusées : vérifier les identifiants, les champs et leur longueur.'
    return 'Erreur API ' + status + (typeof body?.detail === 'string' ? ' : ' + body.detail.slice(0, 300) : '.')
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { makeOutbox, apiError }
  if (!root.document) return
  const $ = id => document.getElementById(id)
  const state = { token: '', connected: false, project: '', experiment: '', projects: [], experiments: [], session: 0, context: 0, projectRequest: 0, experimentRequest: 0, eventsRequest: 0 }
  const outbox = makeOutbox(() => root.crypto.randomUUID())
  const drafts = new Map()
  const uploads = new Map()
  const uploading = new Set()
  let artifactRequest = 0; let artifactCursor = null; let listingArtifacts = false
  const artifactScope = () => ({ session: state.session, context: state.context, id: state.experiment })
  const artifactCurrent = scope => scope.session === state.session && scope.context === state.context &&
    scope.id === state.experiment
  const artifactPath = id => '/experiments/' + encodeURIComponent(id) + '/artifacts'
  function rememberDraft () { if (state.experiment) { const text = $('note-text').value; if (text.trim())drafts.set(state.experiment, text); else drafts.delete(state.experiment) } }
  function restoreDraft () { $('note-text').value = drafts.get(state.experiment) || '' }
  function status (id, message, error = false) { $(id).textContent = message; $(id).className = error ? 'error' : '' }
  function controls () {
    const pending = !!outbox.pending
    $('connect').disabled = state.connected
    $('disconnect').disabled = !state.token
    $('project-select').disabled = !state.connected || pending
    $('experiment-select').disabled = !state.connected || !state.project || pending
    $('create-project').disabled = !state.connected || pending
    $('create-experiment').disabled = !state.connected || !state.project || pending
    $('note-text').disabled = !state.connected || !state.experiment || pending
    $('save-note').disabled = !state.connected || !state.experiment || outbox.busy
    $('save-note').textContent = outbox.busy ? 'Envoi en cours…' : pending ? 'Réessayer le même brouillon' : 'Enregistrer le brouillon local'
    $('refresh-events').disabled = !state.connected || !state.experiment
    $('active-experiment').textContent = state.experiment || 'Aucune expérience'
    const active = state.connected && !!state.experiment; const queued = uploads.has(state.experiment)
    const working = uploading.has(state.experiment)
    $('artifact-file').disabled = !active || queued || working
    $('save-artifact').disabled = !active || working || (!queued && !$('artifact-file').files?.length)
    $('save-artifact').textContent = working ? 'Envoi en cours…' : queued ? 'Réessayer le même fichier' : 'Joindre à l’expérience'
    $('refresh-artifacts').disabled = !active
    $('more-artifacts').hidden = artifactCursor === null
    $('more-artifacts').disabled = !active || listingArtifacts || artifactCursor === null
  }
  async function api (path, method = 'GET', data, artifact = {}) {
    const token = state.token; const session = state.session
    if (!token) throw Error('Session déconnectée.')
    let response
    try { response = await fetch(path, { method, credentials: 'omit', cache: 'no-store', headers: { Authorization: 'Bearer ' + token, ...(data ? { 'Content-Type': 'application/json' } : {}), ...artifact.headers }, body: artifact.file ?? (data ? JSON.stringify(data) : undefined) }) } catch { throw Error(artifact.file || artifact.download ? 'Connexion interrompue.' : 'Connexion interrompue. La sauvegarde peut avoir abouti : réessayer le même brouillon pour vérifier.') }
    if (artifact.download && response.ok) {
      const blob = await response.blob()
      if (state.token !== token || state.session !== session) throw Error('La session a changé pendant le téléchargement.')
      return blob
    }
    let body; try { body = await response.json() } catch { throw Error('Réponse illisible : état de sauvegarde à vérifier.') }
    if (!response.ok) {
      if (response.status === 401 && state.token === token && state.session === session) { state.connected = false; controls() }
      throw Object.assign(Error(apiError(response.status, body)), { status: response.status })
    }
    if (state.token !== token || state.session !== session) throw Error('La session a changé pendant la requête. Reconnecter et vérifier le journal.')
    return body
  }
  function options (id, items, prompt, selected) {
    const select = $(id); select.replaceChildren(); const empty = document.createElement('option'); empty.value = ''; empty.textContent = prompt; select.append(empty)
    items.forEach(item => { const option = document.createElement('option'); option.value = item.id; option.textContent = item.id + ' · ' + item.name; select.append(option) })
    select.value = selected
  }
  function clearExperiment () {
    rememberDraft(); ++state.experimentRequest; ++state.eventsRequest
    state.experiment = ''; state.experiments = []; restoreDraft()
    options('experiment-select', [], 'Choisir une expérience', ''); $('events').replaceChildren()
    status('journal-status', 'Aucune expérience sélectionnée.')
    resetArtifacts()
  }
  async function loadProjects (selected = state.project) {
    const request = ++state.projectRequest; const session = state.session; const context = state.context
    const project = state.project; const experiment = state.experiment
    const values = await api('/projects')
    if (outbox.pending) return false
    if (request !== state.projectRequest || session !== state.session || context !== state.context ||
       project !== state.project || experiment !== state.experiment) return false
    if (!Array.isArray(values)) throw Error('Liste de projets inattendue.')
    const next = values.some(p => p.id === selected) ? selected : ''
    if (next !== state.project) { clearExperiment(); ++state.context }
    state.projects = values; state.project = next
    options('project-select', values, 'Choisir un projet', state.project); controls(); return true
  }
  async function loadExperiments (selected = '') {
    if (outbox.pending) return
    clearExperiment()
    const request = state.experimentRequest; const project = state.project; const context = state.context; const session = state.session
    controls(); if (!project) return
    const values = await api('/experiments?project_id=' + encodeURIComponent(project))
    if (request !== state.experimentRequest || project !== state.project || context !== state.context || session !== state.session) return
    if (!Array.isArray(values)) throw Error('Liste d’expériences inattendue.')
    state.experiments = values; state.experiment = values.some(e => e.id === selected) ? selected : ''
    options('experiment-select', values, 'Choisir une expérience', state.experiment); restoreDraft(); controls()
    if (state.experiment) { refreshArtifacts(); await loadEvents() }
  }
  function eventNode (event) {
    const li = document.createElement('li'); li.className = 'event'; const meta = document.createElement('div'); meta.className = 'event-meta'
    const label = document.createElement('strong'); label.textContent = event.kind === 'note' ? 'Note · brouillon local' : event.source === 'simulated' ? 'Mesure simulée' : 'Événement'
    const date = document.createElement('span'); date.textContent = event.recorded_at ? new Date(event.recorded_at).toLocaleString('fr-CA') : ''
    const source = document.createElement('span'); source.textContent = event.status + ' · ' + event.event_id; meta.append(label, date, source)
    const content = document.createElement('p'); content.textContent = event.kind === 'note' ? event.text : (String(event.value) + ' ' + event.unit + ' · ' + event.device_id)
    li.append(meta, content); return li
  }
  async function loadEvents () {
    const request = ++state.eventsRequest; const experiment = state.experiment
    if (!experiment) { $('events').replaceChildren(); status('journal-status', 'Aucune expérience sélectionnée.'); return }
    status('journal-status', 'Chargement…')
    const values = await api('/events?experiment_id=' + encodeURIComponent(experiment) + '&limit=100')
    if (request !== state.eventsRequest || experiment !== state.experiment) return
    if (!Array.isArray(values)) throw Error('Journal inattendu.')
    $('events').replaceChildren(...values.map(eventNode)); status('journal-status', values.length ? values.length + ' événement(s) affiché(s), du plus récent au plus ancien.' : 'Aucun événement pour cette expérience.')
  }
  function resetArtifacts () {
    ++artifactRequest; artifactCursor = null; listingArtifacts = false
    $('artifacts').replaceChildren(); $('artifact-file').value = ''
    status('artifact-list-status', 'Choisir une expérience pour voir ses fichiers.')
    status('artifact-upload-status', uploads.has(state.experiment) ? 'Envoi non confirmé. Réessayer le même fichier.' : '')
    status('artifact-download-status', ''); controls()
  }
  function artifactNode (record, scope) {
    const row = document.createElement('li'); row.className = 'event'
    const name = document.createElement('strong'); name.textContent = record.display_name
    const metadata = document.createElement('p')
    metadata.textContent = record.byte_size.toLocaleString('fr-CA') + ' octets · SHA-256 : ' + record.sha256
    metadata.style.overflowWrap = 'anywhere'
    const button = document.createElement('button'); button.type = 'button'; button.className = 'secondary'
    button.textContent = 'Télécharger'; button.setAttribute('aria-label', 'Télécharger ' + record.display_name)
    button.onclick = async () => {
      button.disabled = true; status('artifact-download-status', 'Téléchargement…')
      try {
        const blob = await api(artifactPath(scope.id) + '/' + encodeURIComponent(record.artifact_id) + '/content', 'GET', null, { download: true })
        if (!artifactCurrent(scope) || !state.connected) return
        if (blob.size !== record.byte_size) throw Error('Taille du fichier incohérente.')
        const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }))
        const link = document.createElement('a'); link.href = url; link.download = record.display_name
        document.body.append(link); link.click(); link.remove()
        root.setTimeout(() => URL.revokeObjectURL(url), 30000)
        status('artifact-download-status', 'Téléchargement lancé.')
      } catch (error) { if (artifactCurrent(scope))status('artifact-download-status', error.message, true) } finally { button.disabled = false }
    }
    row.append(name, metadata, button); return row
  }
  async function refreshArtifacts (more = false) {
    const scope = artifactScope()
    if (!state.connected || !scope.id || (more && (listingArtifacts || artifactCursor === null))) return
    const request = ++artifactRequest; const cursor = more ? artifactCursor : 0
    listingArtifacts = true; controls(); status('artifact-list-status', 'Chargement des fichiers…')
    try {
      const page = await api(artifactPath(scope.id) + '?limit=25&cursor=' + cursor)
      if (!artifactCurrent(scope) || request !== artifactRequest || !state.connected) return
      if (!Array.isArray(page?.items) || !page.items.every(row => row.experiment_id === scope.id) ||
         !(page.next_cursor === null || (Number.isSafeInteger(page.next_cursor) && page.next_cursor > cursor))) { throw Error('Liste de fichiers inattendue.') }
      const rows = page.items.map(record => artifactNode(record, scope))
      if (more)$('artifacts').append(...rows); else $('artifacts').replaceChildren(...rows)
      artifactCursor = page.next_cursor
      status('artifact-list-status', more || rows.length ? 'Fichiers de ' + scope.id + '.' : 'Aucun fichier joint.')
    } catch (error) { if (artifactCurrent(scope) && request === artifactRequest)status('artifact-list-status', error.message, true) } finally { if (artifactCurrent(scope) && request === artifactRequest) { listingArtifacts = false; controls() } }
  }
  $('artifact-file').onchange = controls
  $('refresh-artifacts').onclick = () => refreshArtifacts()
  $('more-artifacts').onclick = () => refreshArtifacts(true)
  $('artifact-form').onsubmit = async event => {
    event.preventDefault()
    const scope = artifactScope(); const id = scope.id
    if (!state.connected || !id || uploading.has(id)) return
    let pending = uploads.get(id)
    if (!pending) {
      const file = $('artifact-file').files?.[0]; if (!file) return
      const mediaType = /^[a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+$/.test(file.type) && file.type.length <= 120
        ? file.type
        : 'application/octet-stream'
      const metadata = JSON.stringify({ display_name: file.name, media_type: mediaType, kind: 'original' })
        .replace(/[^ -~]/g, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'))
      pending = { id: root.crypto.randomUUID(), file, metadata }; uploads.set(id, pending)
    }
    uploading.add(id); controls(); status('artifact-upload-status', 'Envoi vers ' + id + '…')
    try {
      const saved = await api(artifactPath(id) + '/' + encodeURIComponent(pending.id), 'POST', null, {
        file: pending.file, headers: { 'Content-Type': 'application/octet-stream', 'X-Artifact-Metadata': pending.metadata }
      })
      if (saved.artifact_id !== pending.id || saved.experiment_id !== id || saved.display_name !== pending.file.name ||
         saved.byte_size !== pending.file.size || saved.kind !== 'original') throw Error('Confirmation de fichier inattendue.')
      uploads.delete(id)
      if (artifactCurrent(scope)) {
        $('artifact-file').value = ''; status('artifact-upload-status', 'Fichier joint : ' + saved.display_name + '.')
        await refreshArtifacts()
      } else if (state.connected && state.experiment === id) {
        status('artifact-upload-status', 'Fichier joint : ' + saved.display_name + '.'); await refreshArtifacts()
      }
    } catch (error) {
      const rejected = [404, 409, 413, 422].includes(error.status)
      if (rejected)uploads.delete(id)
      if (artifactCurrent(scope)) {
        status('artifact-upload-status',
          error.status === 413
            ? 'Fichier trop volumineux pour ce pilote.'
            : error.message + (rejected ? '' : ' L’identifiant est conservé pour réessayer le même envoi.'), true)
      }
    } finally { uploading.delete(id); controls() }
  }
  $('connection-form').addEventListener('submit', async event => {
    event.preventDefault(); const session = ++state.session; ++state.projectRequest; ++state.experimentRequest; ++state.eventsRequest
    $('connect').disabled = true; state.token = $('token').value.trim(); $('token').value = ''
    try { const health = await api('/health'); state.connected = true; status('connection-status', 'Connecté · ' + (health.mode === 'simulation_only' ? 'simulation uniquement' : 'mode ' + health.mode)); await loadProjects(); if (session === state.session && state.experiment) { resetArtifacts(); refreshArtifacts() } if (session === state.session && outbox.pending)status('note-status', 'Brouillon non confirmé conservé en mémoire. Réessayer le même envoi.') } catch (error) { if (session === state.session) { state.connected = false; status('connection-status', error.message, true) } } finally { controls() }
  })
  $('disconnect').onclick = () => { ++state.session; ++state.projectRequest; ++state.experimentRequest; ++state.eventsRequest; state.token = ''; state.connected = false; resetArtifacts(); $('events').replaceChildren(); status('connection-status', 'Déconnecté. Jeton effacé. Les brouillons restent en mémoire jusqu’à la fermeture de cette page.'); status('journal-status', 'Reconnecter pour consulter le journal.'); if (outbox.pending)status('note-status', 'Sauvegarde non confirmée : brouillon et identifiant conservés. Reconnecter puis réessayer le même envoi.'); controls() }
  $('project-form').onsubmit = async event => {
    event.preventDefault(); if (outbox.pending) return
    const context = state.context; const session = state.session; $('create-project').disabled = true
    const payload = { id: $('project-id').value.trim(), name: $('project-name').value.trim() }
    try {
      await api('/projects', 'POST', payload); status('project-status', 'Projet confirmé : ' + payload.id)
      if (context === state.context && session === state.session && !outbox.pending) { const applied = await loadProjects(payload.id); if (applied && state.project === payload.id) await loadExperiments() }
    } catch (error) { status('project-status', error.message, true) } finally { controls() }
  }
  $('experiment-form').onsubmit = async event => {
    event.preventDefault(); if (outbox.pending) { status('experiment-status', 'Confirmer le brouillon en attente avant de changer d’expérience.', true); return }
    const context = state.context; const session = state.session; $('create-experiment').disabled = true
    const payload = { id: $('experiment-id').value.trim(), project_id: state.project, name: $('experiment-name').value.trim() }
    try {
      await api('/experiments', 'POST', payload); status('experiment-status', 'Expérience confirmée : ' + payload.id)
      if (context === state.context && session === state.session && payload.project_id === state.project && !outbox.pending) await loadExperiments(payload.id)
    } catch (error) { status('experiment-status', error.message, true) } finally { controls() }
  }
  $('project-select').onchange = async () => { if (outbox.pending) return; ++state.context; state.project = $('project-select').value; try { await loadExperiments(); status('note-status', 'Choisir une expérience pour écrire une note.') } catch (error) { status('experiment-status', error.message, true) } }
  $('experiment-select').onchange = async () => { if (outbox.pending) return; ++state.context; rememberDraft(); state.experiment = $('experiment-select').value; restoreDraft(); resetArtifacts(); refreshArtifacts(); status('note-status', 'Note non enregistrée.'); try { await loadEvents() } catch (error) { status('journal-status', error.message, true) } }
  $('note-form').onsubmit = async event => {
    event.preventDefault(); if (outbox.busy) return
    if (!state.connected || !state.experiment) { status('note-status', 'Se connecter et choisir une expérience.', true); return }
    try {
      const sending = outbox.send(state.experiment, $('note-text').value, payload => api('/notes', 'POST', payload)); controls(); status('note-status', 'Envoi du brouillon…')
      const result = await sending; drafts.delete(result.experiment_id); $('note-text').value = ''; status('note-status', 'Brouillon local confirmé · ' + result.event_id + '. Aucun envoi au cahier externe.')
      try { await loadEvents() } catch (error) { status('journal-status', 'Brouillon confirmé, mais actualisation du journal impossible : ' + error.message, true) }
    } catch (error) { status('note-status', error.message + ' Le contenu et son identifiant sont conservés en mémoire pour réessayer.', true) } finally { controls() }
  }
  $('refresh-events').onclick = async () => { try { await loadEvents() } catch (error) { status('journal-status', error.message, true) } }
  root.addEventListener('beforeunload', event => { if (outbox.pending || $('note-text').value.trim() || drafts.size || uploads.size) { event.preventDefault(); event.returnValue = '' } })
  controls()
})(typeof globalThis !== 'undefined' ? globalThis : this)
