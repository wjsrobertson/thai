// What a JavaScript module declares, uses and assigns, for tools/modules_check.mjs (2026-12-24). A small
// scope analysis over acorn's tree: names resolve through blocks, functions and parameters, so a local
// `known` isn't taken for the module's. The parser is the copy inside node, so there's nothing to install;
// it needs node's --expose-internals, which `withParser` sets by starting the script again.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

export function withParser(scriptUrl) {
  try {
    return createRequire(scriptUrl)('internal/deps/acorn/acorn/dist/acorn');
  } catch {
    if (process.execArgv.includes('--expose-internals')) throw new Error('this node has no parser of its own (tools/js_scopes.mjs)');
    const run = spawnSync(process.execPath, ['--expose-internals', ...process.argv.slice(1)], { stdio: 'inherit' });
    process.exit(run.status ?? 1);
  }
}

export const parse = (acorn, src) => acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });

// The names a pattern binds ({ a, b: [c] } = …).
export function boundNames(p) {
  if (!p) return [];
  switch (p.type) {
    case 'Identifier': return [p.name];
    case 'ObjectPattern': return p.properties.flatMap((x) => boundNames(x.type === 'RestElement' ? x.argument : x.value));
    case 'ArrayPattern': return p.elements.flatMap(boundNames);
    case 'AssignmentPattern': return boundNames(p.left);
    case 'RestElement': return boundNames(p.argument);
    default: return []; // a member (a.b = …) binds nothing
  }
}

const isFunction = (n) => /Function/.test(n.type) && n.type !== 'FunctionBody';
const children = (n) => Object.entries(n).filter(([k]) => k !== 'loc').flatMap(([, v]) => (Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');

// let, const, class and function declared straight in a list of statements.
const lexical = (body) => body.flatMap((s) => {
  const d = s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s;
  if (d.type === 'VariableDeclaration' && d.kind !== 'var') return d.declarations.flatMap((x) => boundNames(x.id));
  return d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration' ? [d.id.name] : [];
});
// var anywhere in a function, not in one inside it.
const vars = (n) => (isFunction(n) ? [] : [...(n.type === 'VariableDeclaration' && n.kind === 'var' ? n.declarations.flatMap((x) => boundNames(x.id)) : []), ...children(n).flatMap(vars)]);

// Functions given to these run later, not as the module loads.
const LATER = /^(addEventListener|setTimeout|setInterval|requestAnimationFrame|then|catch|finally|observe)$/;

// Calls see({ name, write, later, called, node }) for each name in `node` that isn't bound inside it.
// `later`: inside a function that doesn't run as the module loads.
export function freeNames(node, see) {
  const visit = (n, scopes, later, key, parent) => {
    const bound = (name) => scopes.some((s) => s.has(name));
    const ref = (id, write) => { if (!bound(id.name)) see({ name: id.name, write, later, called: parent?.type === 'CallExpression' && key === 'callee', node: id }); };
    const target = (p) => { // what an assignment writes to
      if (p.type === 'Identifier') ref(p, true);
      else if (p.type === 'MemberExpression') visit(p, scopes, later);
      else if (p.type === 'ObjectPattern') p.properties.forEach((x) => { if (x.computed) visit(x.key, scopes, later); target(x.type === 'RestElement' ? x.argument : x.value); });
      else if (p.type === 'ArrayPattern') p.elements.filter(Boolean).forEach(target);
      else if (p.type === 'AssignmentPattern') { target(p.left); visit(p.right, scopes, later); }
      else if (p.type === 'RestElement') target(p.argument);
    };
    const defaults = (p) => { // a declaration's own expressions: { a = f() }, [x[y]]
      if (!p) return;
      if (p.type === 'AssignmentPattern') { defaults(p.left); visit(p.right, scopes, later); }
      else if (p.type === 'ObjectPattern') p.properties.forEach((x) => { if (x.computed) visit(x.key, scopes, later); defaults(x.type === 'RestElement' ? x.argument : x.value); });
      else if (p.type === 'ArrayPattern') p.elements.forEach(defaults);
      else if (p.type === 'RestElement') defaults(p.argument);
    };
    const all = (list, into, l = later) => list.forEach((c) => visit(c, into, l, null, n));
    if (isFunction(n)) {
      const own = new Set([...n.params.flatMap(boundNames), ...(n.type === 'FunctionExpression' && n.id ? [n.id.name] : []), ...(n.type === 'ArrowFunctionExpression' ? [] : ['arguments'])]);
      const callee = parent?.type === 'CallExpression' && parent.callee;
      const now = callee && (callee === n || !LATER.test(callee.property?.name || callee.name || ''));
      const inner = [own, ...scopes], runsLater = later || !now;
      n.params.forEach((p) => { const walk = (q) => { if (!q) return; if (q.type === 'AssignmentPattern') { walk(q.left); visit(q.right, inner, runsLater); } else if (q.type === 'ObjectPattern') q.properties.forEach((x) => { if (x.computed) visit(x.key, inner, runsLater); walk(x.type === 'RestElement' ? x.argument : x.value); }); else if (q.type === 'ArrayPattern') q.elements.forEach(walk); }; walk(p); });
      if (n.body.type === 'BlockStatement') { const body = new Set([...lexical(n.body.body), ...vars(n.body)]); all(n.body.body, [body, ...inner], runsLater); } else visit(n.body, inner, runsLater, null, n);
      return;
    }
    switch (n.type) {
      case 'Identifier': return ref(n, false);
      case 'Program': return all(n.body, [new Set([...lexical(n.body), ...vars(n)]), ...scopes]);
      case 'BlockStatement': case 'StaticBlock': return all(n.body, [new Set(lexical(n.body)), ...scopes]);
      case 'SwitchStatement': visit(n.discriminant, scopes, later); return all(n.cases, [new Set(lexical(n.cases.flatMap((c) => c.consequent))), ...scopes]);
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
        const head = n.init || n.left;
        const inner = [new Set(head?.type === 'VariableDeclaration' ? head.declarations.flatMap((d) => boundNames(d.id)) : []), ...scopes];
        if (n.left && n.left.type !== 'VariableDeclaration') target(n.left);
        return all(children(n).filter((c) => c !== n.left || c.type === 'VariableDeclaration'), inner);
      }
      case 'CatchClause': return visit(n.body, [new Set(boundNames(n.param)), ...scopes], later);
      case 'VariableDeclaration': return n.declarations.forEach((d) => { defaults(d.id); if (d.init) visit(d.init, scopes, later, 'init', d); });
      case 'ClassDeclaration': case 'ClassExpression': if (n.superClass) visit(n.superClass, scopes, later); return all(n.body.body, scopes);
      case 'AssignmentExpression':
        if (n.operator !== '=' && n.left.type === 'Identifier') ref(n.left, false);
        target(n.left); return visit(n.right, scopes, later, 'right', n);
      case 'UpdateExpression': return n.argument.type === 'Identifier' ? ref(n.argument, true) : visit(n.argument, scopes, later);
      case 'MemberExpression': visit(n.object, scopes, later); if (n.computed) visit(n.property, scopes, later); return;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition': if (n.computed) visit(n.key, scopes, later); if (n.value) visit(n.value, scopes, later, 'value', n); return;
      case 'ExportNamedDeclaration': if (n.declaration) visit(n.declaration, scopes, later); else if (!n.source) n.specifiers.forEach((s) => visit(s.local, scopes, later)); return;
      case 'ExportDefaultDeclaration': return visit(n.declaration, scopes, later);
      case 'ImportDeclaration': case 'ExportAllDeclaration': case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': return;
      case 'LabeledStatement': return visit(n.body, scopes, later);
      case 'CallExpression': case 'NewExpression': visit(n.callee, scopes, later, 'callee', n); return n.arguments.forEach((a) => visit(a, scopes, later, 'argument', n));
      default: return all(children(n), scopes);
    }
  };
  visit(node, [], false);
}

// The names a statement at a module's top level declares.
export const declared = (s) => { const d = s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s; return d.type === 'VariableDeclaration' ? d.declarations.flatMap((x) => boundNames(x.id)) : (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') ? [d.id.name] : []; };
