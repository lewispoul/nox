'use strict'
// Run against a disposable pilot: node tests/chemlab/ui/artifacts-live.cjs URL TOKEN
const assert = require('node:assert/strict')
const { createHash, randomUUID } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm');

(async () => {
  const [base, token] = process.argv.slice(2)
  assert(base && token, 'Supply the disposable pilot URL and token.')
  const project = 'P-' + randomUUID(); const id = 'E-' + randomUUID(); const other = 'E-' + randomUUID()
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
  const post = async (route, body) => {
    const response = await fetch(base + route, { headers, method: 'POST', body: JSON.stringify(body) })
    assert(response.ok, await response.text())
  }
  await post('/projects', { id: project, name: 'Projet fictif' })
  for (const experiment of [id, other]) {
    await post('/experiments', { id: experiment, project_id: project, name: 'Essai fictif' })
  }

  const nodes = new Map(); const attempts = []
  let offeredBlob; let offeredName; let clicked = false
  function element () {
    let value = ''
    return {
      style: {},
      textContent: '',
      children: [],
      files: [],
      setAttribute () {},
      addEventListener () {},
      get value () { return value },
      set value (next) { value = next; if (next === '') this.files = [] },
      append (...children) { this.children.push(...children) },
      replaceChildren (...children) { this.children = children },
      click () { offeredName = this.download; clicked = true },
      remove () {}
    }
  }
  const document = {
    body: element(),
    createElement: element,
    getElementById (id) {
      if (!nodes.has(id))nodes.set(id, element())
      return nodes.get(id)
    }
  }
  const context = vm.createContext({
    document,
    Blob,
    crypto: { randomUUID },
    setTimeout () {},
    addEventListener () {},
    URL: { createObjectURL (blob) { offeredBlob = blob; return 'blob:simulation' } },
    async fetch (route, options) {
      const response = await fetch(base + route, options)
      if (options.method === 'POST' && route.includes('/artifacts/')) {
        attempts.push({ route, status: response.status, metadata: options.headers['X-Artifact-Metadata'] })
        if (attempts.length === 1) { await response.arrayBuffer(); throw Error('Confirmation lost') }
      }
      return response
    }
  })
  const source = fs.readFileSync(path.join(__dirname, '../../../chemlab/web/app.js'), 'utf8')
  const hooked = source.replace(/ {2}controls\(\);?\r?\n\}\)\(/,
    '  controls();\n  root.testUI={state, resetArtifacts, refreshArtifacts};\n})(')
  assert.notEqual(hooked, source)
  vm.runInContext(hooked, context)
  const { state, resetArtifacts, refreshArtifacts } = context.testUI
  Object.assign(state, { token, connected: true, project, experiment: id })
  const file = document.getElementById('artifact-file')
  const bytes = Buffer.from('signal,intensite\n10,42\n')
  const name = 'résultat-échantillon.csv'
  file.files = [new File([bytes], name, { type: 'text/csv' })]
  const submit = () => document.getElementById('artifact-form').onsubmit({ preventDefault () {} })
  await submit()
  assert.match(nodes.get('artifact-upload-status').textContent, /réessayer le même envoi/)
  await submit()
  assert.deepEqual(attempts.map(a => a.status), [201, 200])
  assert.equal(attempts[0].route, attempts[1].route)
  assert.equal(JSON.parse(attempts[0].metadata).display_name, name)
  const list = nodes.get('artifacts')
  assert.equal(list.children.length, 1)
  const [label, metadata, download] = list.children[0].children
  assert.equal(label.textContent, name)
  assert.match(metadata.textContent, new RegExp(createHash('sha256').update(bytes).digest('hex')))
  await download.onclick()
  assert(clicked)
  assert.equal(offeredName, name)
  assert.deepEqual(Buffer.from(await offeredBlob.arrayBuffer()), bytes)
  state.experiment = other; ++state.context
  resetArtifacts(); await refreshArtifacts()
  assert.equal(list.children.length, 0)
  state.experiment = id; ++state.context
  resetArtifacts(); await refreshArtifacts()
  assert.equal(list.children.length, 1)
  nodes.get('disconnect').onclick()
  assert.equal(list.children.length, 0)
  assert.equal(file.disabled, true)
  console.log('Interface JS + API en direct : envoi, réessai sans doublon, empreinte, octets et isolation OK.')
})().catch(error => { console.error(error); process.exitCode = 1 })
