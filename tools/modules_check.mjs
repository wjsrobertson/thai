#!/usr/bin/env node
// The app's modules fit together (2026-12-24, when app.js was split into app/): there's no build step to
// say so, and a missing import shows only when its line runs.
//
//   node tools/modules_check.mjs
//
// Checks, over app.js and every module it reaches:
//   - each name used is declared, imported or the browser's; each import exists, and is used;
//   - nothing assigns to another module's variable (a TypeError when it runs): the module that owns it has a
//     function for that (setHeldY, foldTryNext);
//   - nothing needs another module's value while loading before that module has run. The modules import each
//     other in circles, which is fine for what's used later, so only app/state.js, which imports none of the
//     app's, is safe for that;
//   - each is in sw.js's SHELL, or the app wouldn't open offline, and in index.html's modulepreload list, or
//     it'd be fetched only once the module that imports it has been read.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boundNames, declared, freeNames, parse, withParser } from './js_scopes.mjs';

const acorn = withParser(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const problems = [];
const BROWSER = new Set(`document window location navigator history localStorage sessionStorage indexedDB caches crypto performance console CSS
  matchMedia getComputedStyle requestAnimationFrame cancelAnimationFrame setTimeout clearTimeout setInterval clearInterval queueMicrotask fetch
  addEventListener innerWidth innerHeight scrollX scrollY structuredClone Audio Blob File FileReader URL URLSearchParams Event CustomEvent EventTarget KeyboardEvent
  MessageChannel MediaRecorder AudioContext OfflineAudioContext SpeechSynthesisUtterance speechSynthesis BarcodeDetector Highlight Node Element Image Path2D DOMPoint Response
  IntersectionObserver ResizeObserver MutationObserver TextEncoder TextDecoder AbortController WebSocket CompressionStream DecompressionStream btoa atob
  ClipStore`.split(/\s+/)); // ClipStore: audio-store.js, a plain script shared with sw.js
const known = (name) => BROWSER.has(name) || name in globalThis || name === 'undefined' || name === 'arguments';

const mods = new Map();
function load(file) {
  if (mods.has(file)) return;
  const m = { file, imports: new Map(), exports: new Set(), own: new Map(), from: [], refs: [] };
  mods.set(file, m);
  const ast = parse(acorn, read(file));
  for (const s of ast.body) {
    if (s.type === 'ImportDeclaration') {
      const from = posix.join(posix.dirname(file), s.source.value);
      m.from.push(from);
      for (const x of s.specifiers) m.imports.set(x.local.name, { from, name: x.type === 'ImportSpecifier' ? x.imported.name : x.type === 'ImportDefaultSpecifier' ? 'default' : '*', line: s.loc.start.line });
      continue;
    }
    for (const n of declared(s)) m.own.set(n, s);
    if (s.type === 'ExportNamedDeclaration') [...declared(s), ...s.specifiers.map((x) => x.exported.name)].forEach((n) => m.exports.add(n));
    if (s.type === 'ExportDefaultDeclaration') m.exports.add('default');
    freeNames(s, (r) => m.refs.push(r));
  }
  m.from.forEach(load);
}
load('app.js');

for (const m of mods.values()) {
  const at = (r) => `${m.file}:${r.node.loc.start.line}`;
  const used = new Set();
  for (const r of m.refs) {
    used.add(r.name);
    if (m.imports.has(r.name)) { if (r.write) problems.push(`${at(r)}: assigns to ${r.name}, which is ${m.imports.get(r.name).from}'s`); }
    else if (!m.own.has(r.name) && !known(r.name)) problems.push(`${at(r)}: ${r.name} is neither declared nor imported`);
  }
  for (const [name, i] of m.imports) {
    if (i.name !== '*' && !mods.get(i.from).exports.has(i.name)) problems.push(`${m.file}:${i.line}: ${i.from} has no export ${i.name}`);
    if (!used.has(name)) problems.push(`${m.file}:${i.line}: ${name} is imported and not used`);
  }
}

// The order they run in: each after what it imports, but for one already being loaded (a circle).
const order = [];
const seen = new Set();
(function run(file) { if (seen.has(file)) return; seen.add(file); mods.get(file).from.forEach(run); order.push(file); })('app.js');
const place = new Map(order.map((f, i) => [f, i]));
const home = (m, name) => (m.imports.has(name) ? [mods.get(m.imports.get(name).from), m.imports.get(name).name] : m.own.has(name) ? [m, name] : null);
// What running `name` needs at once: a function's own needs, and those of what it calls.
function needs(m, name, called, out = new Map(), done = new Set()) {
  const at = home(m, name);
  if (!at || at[1] === '*' || done.has(`${at[0].file} ${at[1]}`)) return out;
  done.add(`${at[0].file} ${at[1]}`);
  const s = at[0].own.get(at[1]);
  const d = s?.type === 'ExportNamedDeclaration' ? s.declaration : s;
  if (d?.type !== 'FunctionDeclaration') out.set(at[1], at[0].file); // a function declaration is there from the start
  const fn = d?.type === 'FunctionDeclaration' ? { ...d, type: 'FunctionExpression' } : d?.type === 'VariableDeclaration' ? d.declarations.find((x) => boundNames(x.id).includes(at[1]))?.init : null;
  if (called && fn && /Function/.test(fn.type)) freeNames({ type: 'CallExpression', callee: fn, arguments: [] }, (r) => { if (!r.later) needs(at[0], r.name, r.called, out, done); });
  return out;
}
for (const m of mods.values()) {
  for (const r of m.refs) {
    if (r.later) continue;
    for (const [name, file] of needs(m, r.name, r.called)) {
      if (file !== m.file && place.get(file) > place.get(m.file)) problems.push(`${m.file}:${r.node.loc.start.line}: needs ${name} as it loads, before ${file} has run`);
    }
  }
}

const files = [...mods.keys()];
const shell = read('sw.js').match(/const SHELL = \[([\s\S]*?)\n\];/)[1];
const page = read('index.html');
const listed = readdirSync(join(ROOT, 'app')).filter((f) => f.endsWith('.js')).map((f) => `app/${f}`);
for (const f of listed) if (!mods.has(f)) problems.push(`${f}: nothing imports it`);
for (const f of files) {
  if (!shell.includes(`'${f}'`)) problems.push(`${f}: not in sw.js's SHELL`);
  if (f !== 'app.js' && !page.includes(`<link rel="modulepreload" href="${f}" />`)) problems.push(`${f}: no modulepreload in index.html`);
}
for (const [, f] of page.matchAll(/rel="modulepreload" href="([^"]+)"/g)) if (!mods.has(f)) problems.push(`index.html: modulepreload of ${f}, which nothing imports`);

problems.forEach((p) => console.log(p));
console.log(`${files.length} modules, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
