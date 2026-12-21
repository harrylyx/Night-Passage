'use strict'
// Artwork lives in godot/assets. Only the two rule bundles are generated.
const fs = require('node:fs')
const path = require('node:path')
const withTrials = require('../../rules/developer.cjs')
const root = path.resolve(__dirname, '../..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const fleet = read('rules/fleet.js')
const shared = [read('rules/journal.js'), read('tools/godot/session.js')]
for (const dev of [false, true]) {
  const name = dev ? 'rules-dev.txt' : 'rules.txt'
  const source = dev ? 'const NIGHT_DEVELOPER = true;\n' + withTrials(fleet) : fleet
  fs.writeFileSync(path.join(root, 'godot', name), [source, ...shared].join('\n'))
}
