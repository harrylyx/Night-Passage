#!/usr/bin/env node
'use strict'

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const GODOT_SRC = path.join(ROOT, 'godot')
const DY_DIR = path.join(ROOT, 'platforms/douyin')
const DY_OVERLAY = path.join(DY_DIR, 'overlay')
const OUT_ROOT = path.join(ROOT, 'build/douyin')
const OUT_EXPORT = path.join(OUT_ROOT, 'export')
const OUT_ZIP = path.join(OUT_ROOT, 'night-passage-douyin.zip')

const CLI = process.env.DOUYIN_CLI || path.join(os.homedir(), '.local/bin/douyin-interact-bridge-cli')
const GODOT_BIN = process.env.GODOT_BIN || '/Applications/Godot.app/Contents/MacOS/Godot'
const GODOT_PKG = process.env.GODOT_PKG || path.join(os.homedir(), '.agents/skills/douyin-interact-bridge-skill/scripts/godot_package.py')

const EXCLUDE_GODOT_TOP = new Set([
  '.godot',
  'rules-dev.txt',
  'rules.txt',
  'check.gd',
  'check.gd.uid',
  'export_presets.cfg',
  'project.godot',
])

const keepTemp = process.argv.includes('--keep-temp')
const appIdIndex = process.argv.indexOf('--app-id')
const appId = appIdIndex >= 0 && process.argv[appIdIndex + 1] ? process.argv[appIdIndex + 1].trim() : ''
if (appIdIndex >= 0 && !appId) {
  throw new Error('Missing value for --app-id')
}

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    encoding: 'utf8',
    stdio: opts.capture ? 'pipe' : 'inherit',
    env: { ...process.env, GODOT_BIN, ...(opts.env || {}) },
    cwd: opts.cwd || ROOT,
  })
  if (res.status !== 0 && !opts.allowFail) {
    const detail = opts.capture ? `\nSTDOUT:\n${res.stdout}\nSTDERR:\n${res.stderr}` : ''
    throw new Error(`Command failed (${res.status}): ${cmd} ${args.join(' ')}${detail}`)
  }
  return res
}

function copyFilteredDir(src, dst, excludeTop = null) {
  fs.mkdirSync(dst, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (excludeTop && excludeTop.has(entry.name)) continue
    const from = path.join(src, entry.name)
    const to = path.join(dst, entry.name)
    if (entry.isDirectory()) {
      copyFilteredDir(from, to, null)
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to)
    }
  }
}

function buildDouyinProjectGodot(baseText) {
  // Rewrite engine feature tag, main scene, expand stretch, orientation, touch emulation, and autoloads.
  let text = baseText
    .replace('config/features=PackedStringArray("4.6", "GL Compatibility")', 'config/features=PackedStringArray("4.5", "GL Compatibility")')
    .replace('window/stretch/aspect="keep"', 'window/stretch/aspect="expand"')

  if (!text.includes('window/handheld/orientation=')) {
    text = text.replace(
      'window/stretch/aspect="expand"',
      'window/stretch/aspect="expand"\nwindow/handheld/orientation=1'
    )
  }
  if (!text.includes('[input_devices]')) {
    text += '\n[input_devices]\npointing/emulate_mouse_from_touch=true\n'
  }
  if (!text.includes('[autoload]')) {
    text += '\n[autoload]\nDy="*res://addons/dy/dy.gd"\nGameState="*res://game_state.gd"\n'
  }
  return text
}

function assertCleanProject(projectDir) {
  if (fs.existsSync(path.join(projectDir, 'rules-dev.txt'))) {
    throw new Error('Formal isolation failed: rules-dev.txt found in assembled project')
  }
  const forbidden = [
    { re: /JavaScriptBridge\.eval\s*\(/, label: 'JavaScriptBridge.eval()' },
    { re: /NIGHT_DEVELOPER\s*=\s*true/, label: 'NIGHT_DEVELOPER = true' },
    { re: /function\s+tryGear\s*\(/, label: 'developer tryGear()' },
    { re: /\.quit\s*\(/, label: 'SceneTree.quit()' },
    { re: /\bAcceptDialog\b/, label: 'AcceptDialog' },
    { re: /get_interface\(\s*["']document["']\s*\)/, label: 'DOM document access' },
  ]
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.godot' || entry.name === 'addons') continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name.endsWith('.gd')) {
        const content = fs.readFileSync(full, 'utf8')
          .split('\n')
          .filter(line => !line.trimStart().startsWith('#'))
          .join('\n')
        for (const rule of forbidden) {
          if (rule.re.test(content)) {
            throw new Error(`Douyin static gate failed in ${path.relative(projectDir, full)}: ${rule.label}`)
          }
        }
      }
    }
  }
  walk(projectDir)
}

function buildFormalBridgeJs() {
  const fleet = fs.readFileSync(path.join(ROOT, 'rules/fleet.js'), 'utf8')
  const journal = fs.readFileSync(path.join(ROOT, 'rules/journal.js'), 'utf8')
  const session = fs.readFileSync(path.join(ROOT, 'tools/godot/session.js'), 'utf8')
  const template = fs.readFileSync(path.join(DY_DIR, 'bridge/douyin-bridge-template.js'), 'utf8')
  const polyfills = [
    "if (!Object.hasOwn) Object.hasOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };",
    "if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value: function (n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return (n < 0 || n >= this.length) ? undefined : this[n]; }, writable: true, configurable: true });",
    "var Intl = (typeof globalThis !== 'undefined' && globalThis.Intl && typeof globalThis.Intl.NumberFormat === 'function') ? globalThis.Intl : { NumberFormat: function () { return { format: function (v) { var parts = String(v).split('.'); parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ','); return parts.join('.'); } }; } };",
  ].join('\n')
  const bundle = [
    "'use strict';",
    '(function (module, exports) {',
    polyfills,
    ';',
    fleet,
    ';',
    journal,
    ';',
    session,
    ';',
    template,
    ';',
    '})(undefined, undefined);',
    '',
  ].join('\n')

  const codeOnly = bundle
    .split('\n')
    .filter(line => !line.trimStart().startsWith('//'))
    .join('\n')
  if (/NIGHT_DEVELOPER\s*=\s*true/.test(codeOnly) || /function\s+tryGear\s*\(/.test(codeOnly)) {
    throw new Error('Formal isolation failed: developer rule code leaked into night-douyin-bridge.js')
  }
  if (/\beval\s*\(/.test(codeOnly) || /\bnew\s+Function\b/.test(codeOnly)) {
    throw new Error('Static bridge failed: eval / new Function detected in night-douyin-bridge.js')
  }
  return bundle
}

function assertValidJson(res, label) {
  let parsed
  try {
    parsed = JSON.parse(res.stdout)
  } catch {
    throw new Error(`${label} returned non-JSON output:\n${res.stdout}\n${res.stderr}`)
  }
  return parsed
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'night-passage-douyin-'))
const tmpProject = path.join(work, 'project')
const tmpExport = path.join(work, 'export')

try {
  console.log('1) Syncing rule sources...')
  run('node', ['tools/godot/assets.cjs'])

  console.log('2) Assembling isolated formal Douyin Godot 4.5 project...')
  copyFilteredDir(GODOT_SRC, tmpProject, EXCLUDE_GODOT_TOP)
  copyFilteredDir(DY_OVERLAY, tmpProject, null)
  fs.copyFileSync(path.join(DY_DIR, 'openplay.json'), path.join(tmpProject, 'openplay.json'))

  const baseProject = fs.readFileSync(path.join(GODOT_SRC, 'project.godot'), 'utf8')
  fs.writeFileSync(path.join(tmpProject, 'project.godot'), buildDouyinProjectGodot(baseProject), 'utf8')
  // Update visible footer label in the temporary Douyin copy only.
  const pagesPath = path.join(tmpProject, 'pages.gd')
  const pagesText = fs.readFileSync(pagesPath, 'utf8')
    .replaceAll('Godot 4.6.3', 'Godot 4.5')
  fs.writeFileSync(pagesPath, pagesText, 'utf8')

  assertCleanProject(tmpProject)

  console.log('3) Checking assembled Godot source project with Douyin CLI...')
  const srcCheckRes = run(CLI, ['check', tmpProject, '--json'], { capture: true, allowFail: true })
  const srcCheck = assertValidJson(srcCheckRes, 'source check')
  if (srcCheck.errors && srcCheck.errors.length > 0) {
    throw new Error(`Godot source check failed:\n${JSON.stringify(srcCheck.errors, null, 2)}`)
  }
  console.log(`   source check passed (${(srcCheck.warnings || []).length} warning(s))`)

  console.log('4) Running Godot 4.5 import on temp project...')
  run(GODOT_BIN, ['--headless', '--log-file', path.join(work, 'import.log'), '--path', tmpProject, '--import'], { capture: true })

  console.log('5) Preparing Douyin Godot export presets (ttsdk + resource_optimizer)...')
  const prepareArgs = [GODOT_PKG, 'prepare', '--project', tmpProject]
  if (appId) prepareArgs.push('--app-id', appId)
  run('python3', prepareArgs)

  console.log('6) Exporting Douyin package via Godot 4.5...')
  const exportRes = run('python3', [GODOT_PKG, 'export', '--project', tmpProject, '--output', tmpExport], { capture: true, allowFail: true })
  if (exportRes.status !== 0) {
    // Work around Douyin CLI 1.3.0 tool.py:462 bug where `validation` is unbound
    // when --pack-validation is omitted; all export outputs are already written by line 458.
    const knownBug = (exportRes.stderr || '').includes("cannot access local variable 'validation'")
    const required = ['project.config.json', 'game.json', 'game.js', 'godot-entry.js', 'douyin-scene-events.js', 'godot/godot.js', 'godot/godot.wasm.br', 'godot/main.bin']
    const complete = required.every(rel => fs.existsSync(path.join(tmpExport, rel)))
    if (knownBug && complete) {
      console.log('   (handled known Douyin CLI 1.3.0 tool.py report-stage bug; all export artifacts verified)')
    } else {
      throw new Error(`Export failed (${exportRes.status}):\nSTDOUT:\n${exportRes.stdout}\nSTDERR:\n${exportRes.stderr}`)
    }
  }

  console.log('7) Injecting static formal JS rules & dy bridge (game.js + godot.js)...')
  const bridgeJs = buildFormalBridgeJs()
  const bridgePath = path.join(tmpExport, 'night-douyin-bridge.js')
  fs.writeFileSync(bridgePath, bridgeJs, 'utf8')

  const godotJsPath = path.join(tmpExport, 'godot/godot.js')
  const godotJs = fs.readFileSync(godotJsPath, 'utf8')
  const bridgeIife = bridgeJs.replace(/^'use strict';\s*/, '')
  const mergedGodotJs = godotJs.includes('__nightDouyin') ? godotJs : `${godotJs}\n;\n${bridgeIife}`
  if (mergedGodotJs !== godotJs) {
    fs.writeFileSync(godotJsPath, mergedGodotJs, 'utf8')
  }

  // Assert CommonJS module.exports remains Godot Engine (not overwritten by Fleet / createJournal).
  const mod = { exports: {} }
  const sandbox = {
    module: mod,
    exports: mod.exports,
    console,
    setTimeout,
    clearTimeout,
    Promise,
    Object,
    Array,
    Math,
    JSON,
    Number,
    String,
    RegExp,
    Error,
    Map,
    Set,
    Date,
    Intl,
    globalThis: {},
  }
  sandbox.globalThis = sandbox
  vm.runInNewContext(mergedGodotJs, sandbox, { filename: 'godot/godot.js' })
  if (typeof mod.exports !== 'function' || typeof mod.exports.load !== 'function') {
    throw new Error(`godot/godot.js module.exports corrupted (got ${typeof mod.exports}, load=${typeof (mod.exports && mod.exports.load)})`)
  }
  if (!sandbox.__nightDouyin || typeof sandbox.__nightDouyin.callRules !== 'function') {
    throw new Error('godot/godot.js failed to mount __nightDouyin static bridge')
  }
  console.log('   verified godot/godot.js exports Engine and mounts __nightDouyin')

  const gameJsPath = path.join(tmpExport, 'game.js')
  const gameJs = fs.readFileSync(gameJsPath, 'utf8')
  if (!gameJs.includes("require('./night-douyin-bridge.js')")) {
    fs.writeFileSync(gameJsPath, `require('./night-douyin-bridge.js');\n${gameJs}`, 'utf8')
  }

  // Re-verify openplay custom button flag & portrait orientation in exported configs.
  const manifestPath = path.join(tmpExport, 'project.config.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  manifest.xBusinessConfig = manifest.xBusinessConfig || {}
  manifest.xBusinessConfig.customDetailEntryButton = { enabled: true }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')

  const gameJsonPath = path.join(tmpExport, 'game.json')
  const gameJson = JSON.parse(fs.readFileSync(gameJsonPath, 'utf8'))
  gameJson.deviceOrientation = 'portrait'
  gameJson.feedOrientation = 'portrait'
  fs.writeFileSync(gameJsonPath, JSON.stringify(gameJson, null, 2) + '\n', 'utf8')

  console.log('8) Verifying exported Douyin product with CLI check...')
  const outCheckRes = run(CLI, ['check', tmpExport, '--json'], { capture: true, allowFail: true })
  const outCheck = assertValidJson(outCheckRes, 'export check')
  if (!outCheck.ok || (outCheck.errors && outCheck.errors.length > 0)) {
    throw new Error(`Export check failed:\n${JSON.stringify(outCheck, null, 2)}`)
  }
  console.log(`   export check passed (${(outCheck.warnings || []).length} warning(s))`)

  console.log('9) Packing final ZIP...')
  const packRes = run(CLI, ['pack', tmpExport, '--json'], { capture: true })
  const pack = assertValidJson(packRes, 'pack')
  if (!pack.ok || !pack.zip || !fs.existsSync(pack.zip)) {
    throw new Error(`Pack failed:\n${JSON.stringify(pack, null, 2)}`)
  }

  console.log('10) Publishing validated artifacts to build/douyin/...')
  const statePath = path.join(OUT_EXPORT, '.douyin-interact-bridge-cli/state.json')
  const savedState = fs.existsSync(statePath) ? fs.readFileSync(statePath) : null
  fs.rmSync(OUT_EXPORT, { recursive: true, force: true })
  fs.mkdirSync(OUT_ROOT, { recursive: true })
  copyFilteredDir(tmpExport, OUT_EXPORT, null)
  if (savedState) {
    fs.mkdirSync(path.dirname(statePath), { recursive: true })
    fs.writeFileSync(statePath, savedState)
  }
  fs.copyFileSync(pack.zip, OUT_ZIP)

  const stats = fs.statSync(OUT_ZIP)
  console.log(`DONE: ${OUT_EXPORT}`)
  console.log(`ZIP:  ${OUT_ZIP} (${(stats.size / 1024 / 1024).toFixed(2)} MiB)`)
  if (pack.sha256) console.log(`SHA256: ${pack.sha256}`)
} finally {
  if (keepTemp) {
    console.log(`Kept temp workspace: ${work}`)
  } else {
    fs.rmSync(work, { recursive: true, force: true })
  }
}
