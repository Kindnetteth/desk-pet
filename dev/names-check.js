// Dev tool: node dev/names-check.js finds names that are used but never defined (each one is a crash
// waiting for its moment). Uses acorn: node_modules, or ACORN=/path/to/acorn
const fs = require("fs"), path = require("path"), acorn = require(process.env.ACORN || "acorn"), SRC = path.join(__dirname, "../src/");
const KNOWN = new Set([...Object.getOwnPropertyNames(globalThis), ..."window document navigator location localStorage sessionStorage history screen getComputedStyle requestAnimationFrame cancelAnimationFrame Image MouseEvent KeyboardEvent CustomEvent ResizeObserver IntersectionObserver MutationObserver matchMedia innerWidth innerHeight devicePixelRatio alert confirm Node Element HTMLElement DOMRect Path2D OffscreenCanvas ImageData CSS arguments undefined scrollTo module require exports".split(" ")]);
let bad = 0;
for (const page of ["index.html", "visitor.html", "settings.html"]) {
  const files = [...fs.readFileSync(SRC + page, "utf8").matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]), trees = files.map((f) => [f, acorn.parse(fs.readFileSync(SRC + f, "utf8"), { ecmaVersion: "latest", locations: true })]);
  const top = new Set(KNOWN), scope = (up) => ({ up, n: new Set() }), G = { up: null, n: top };
  const names = (p, out = []) => { if (!p) return out; if (p.type === "Identifier") out.push(p.name); else if (p.type === "ObjectPattern") p.properties.forEach((q) => names(q.value || q.argument, out)); else if (p.type === "ArrayPattern") p.elements.forEach((q) => names(q, out)); else if (p.type === "AssignmentPattern") names(p.left, out); else if (p.type === "RestElement") names(p.argument, out); return out; };
  const isFn = (n) => /Function/.test(n.type), kids = (n) => Object.entries(n).flatMap(([k, v]) => (k === "loc" ? [] : Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === "string");
  const vars = (n, s) => { for (const k of kids(n)) { if (k.type === "VariableDeclaration" && k.kind === "var") k.declarations.forEach((d) => names(d.id).forEach((x) => s.n.add(x))); if (!isFn(k)) vars(k, s); } };
  const lets = (body, s) => { for (const k of body) { if (k.type === "VariableDeclaration") k.declarations.forEach((d) => names(d.id).forEach((x) => s.n.add(x))); if (k.type === "FunctionDeclaration" || k.type === "ClassDeclaration") s.n.add(k.id.name); } };
  for (const [, t] of trees) { lets(t.body, G); vars(t, G); }
  (function globals(n) { if (n.type === "AssignmentExpression" && n.left.type === "MemberExpression" && !n.left.computed && ["window", "global"].includes(n.left.object.name)) top.add(n.left.property.name); kids(n).forEach(globals); })({ type: "All", all: trees.map((t) => t[1]) });
  for (const [f, t] of trees) {
    const has = (s, x) => { for (; s; s = s.up) if (s.n.has(x)) return true; return false; };
    (function walk(n, s) {
      if (n.type === "Identifier") { if (!has(s, n.name)) { bad++; console.log(`${page} ${f}:${n.loc.start.line} "${n.name}" is not defined`); } return; }
      if (isFn(n)) { const q = scope(s); q.n.add("arguments"); if (n.id) q.n.add(n.id.name); n.params.forEach((p) => names(p).forEach((x) => q.n.add(x))); if (n.body.type === "BlockStatement") { lets(n.body.body, q); vars(n.body, q); } n.params.forEach((p) => pat(p, q)); return n.body.type === "BlockStatement" ? n.body.body.forEach((k) => walk(k, q)) : walk(n.body, q); }
      if (n.type === "BlockStatement") { const q = scope(s); lets(n.body, q); return n.body.forEach((k) => walk(k, q)); }
      if (n.type === "SwitchStatement") { walk(n.discriminant, s); const q = scope(s); n.cases.forEach((c) => lets(c.consequent, q)); return n.cases.forEach((c) => { if (c.test) walk(c.test, q); c.consequent.forEach((k) => walk(k, q)); }); }
      if (/^For/.test(n.type)) { const q = scope(s); const d = n.init || n.left; if (d && d.type === "VariableDeclaration") lets([d], q); return kids(n).forEach((k) => walk(k, q)); }
      if (n.type === "CatchClause") { const q = scope(s); names(n.param).forEach((x) => q.n.add(x)); return walk(n.body, q); }
      if (n.type === "MemberExpression") { walk(n.object, s); if (n.computed) walk(n.property, s); return; }
      if (/^(Method|Property)Definition$/.test(n.type)) { if (n.computed) walk(n.key, s); return n.value && walk(n.value, s); }
      if (n.type === "Property") { if (n.computed) walk(n.key, s); return walk(n.value, s); }
      if (n.type === "VariableDeclarator") { pat(n.id, s); if (n.init) walk(n.init, s); return; }
      if (n.type === "LabeledStatement") return walk(n.body, s); if (n.type === "BreakStatement" || n.type === "ContinueStatement") return;
      if (n.type === "UnaryExpression" && n.operator === "typeof" && n.argument.type === "Identifier") return;
      kids(n).forEach((k) => walk(k, s));
    })({ type: "Program", body: t.body }, G);
    function pat(p, s) { if (!p) return; if (p.type === "AssignmentPattern") { pat(p.left, s); inner(p.right, s); } else if (p.type === "ObjectPattern") p.properties.forEach((q) => { if (q.computed) inner(q.key, s); pat(q.value || q.argument, s); }); else if (p.type === "ArrayPattern") p.elements.forEach((q) => pat(q, s)); }
    function inner(n, s) { (function find(m) { if (m.type === "Identifier" && !has(s, m.name)) { bad++; console.log(`${page} ${f}:${m.loc.start.line} "${m.name}" is not defined (default value)`); } if (isFn(m)) return; if (m.type === "MemberExpression") { find(m.object); if (m.computed) find(m.property); return; } if (m.type === "Property") return find(m.value); kids(m).forEach(find); })(n); }
  }
}
console.log(bad + " undefined names");
