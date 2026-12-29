#!/usr/bin/env node
// gen-docs.mjs — stdlib-only static-site generator.
// Reads .github/workflows/ci-*.yml headers + README repo-class table,
// emits site/index.html: a blueprint-schematic catalog of reusable
// workflow adapters with copy-paste pin snippets.
//
// No dependencies. Run: node scripts/gen-docs.mjs
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WF_DIR = join(ROOT, ".github", "workflows");
const OUT_DIR = join(ROOT, "site");
const PIN_TAG = "main"; // downstream pins @main (see README)
const THEME_HASH = "41508fd15c63b339c84f26c7e3e262a3cfdd671e24c3d9b6f53cfdacfa8ba6ba";
const theme = readFileSync(join(ROOT, "assets", "oriz-design.css"));
if (createHash("sha256").update(theme).digest("hex") !== THEME_HASH) {
	throw new Error("Unapproved Oriz theme stylesheet hash");
}

// ---- parse ci-*.yml adapters -------------------------------------------
const files = readdirSync(WF_DIR)
	.filter((f) => f.startsWith("ci-") && f.endsWith(".yml"))
	.sort();

function parseAdapter(file) {
	const raw = readFileSync(join(WF_DIR, file), "utf8");
	const lines = raw.split(/\r?\n/);

	// leading `#` comment block = human description
	const comments = [];
	for (const l of lines) {
		if (l.startsWith("#")) comments.push(l.replace(/^#\s?/, "").trim());
		else if (l.trim() === "") continue;
		else break;
	}

	const name = (raw.match(/^name:\s*(.+)$/m) || [])[1]?.trim() || file;
	const call = (raw.match(/call:\s*(.+)$/m) || [])[1]?.trim() || null;

	// secrets under workflow_call.secrets
	const secrets = [];
	const secMatch = raw.match(/secrets:\s*\n([\s\S]*?)(?:\njobs:|\n\S)/);
	if (secMatch) {
		for (const m of secMatch[1].matchAll(/^\s{4,6}([A-Z0-9_]+):/gm))
			secrets.push(m[1]);
	}

	// description = first comment line that is not a "Downstream:"/"Cache:" note
	const desc =
		comments.find(
			(c) => !/^Downstream:|^Cache:|^Direct pnpm/i.test(c) && c.length > 4,
		) ||
		comments[0] ||
		"";

	return { file, name, desc, call, secrets, comments };
}

const adapters = files.map(parseAdapter);

// ---- parse README repo-class table -------------------------------------
const readme = readFileSync(join(ROOT, "README.md"), "utf8");
const repoClass = {}; // filename -> "for repo class" text
for (const m of readme.matchAll(
	/\|\s*`\.github\/workflows\/(ci-[\w-]+\.yml)`\s*\|\s*([^|]+?)\s*\|/g,
)) {
	repoClass[m[1]] = m[2].trim();
}
for (const a of adapters) a.repoClass = repoClass[a.file] || "";

// ---- html helpers -------------------------------------------------------
const esc = (s) =>
	String(s).replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);

const pinSnippet = (a) =>
	`name: ci\non: [push, pull_request]\njobs:\n  ci:\n    uses: chirag127/workflows/.github/workflows/${a.file}@${PIN_TAG}\n    secrets: inherit`;

// registration-tick corner marks (drafting signature) reused per card
const TICKS = ["tl", "tr", "bl", "br"]
	.map((p) => `<span class="tick tick-${p}" aria-hidden="true"></span>`)
	.join("");

const card = (a, i) => `
  <article class="sheet" data-name="${esc(a.name)} ${esc(a.repoClass)} ${esc(a.file)}" tabindex="-1">
    ${TICKS}
    <header class="sheet-hd">
      <span class="ref">A${String(i + 1).padStart(2, "0")}</span>
      <h3>${esc(a.name)}</h3>
      <span class="engine engine-pnpm">github actions</span>
    </header>
    ${a.repoClass ? `<p class="klass"><span>for</span> ${esc(a.repoClass)}</p>` : ""}
    ${a.desc ? `<p class="desc">${esc(a.desc)}</p>` : ""}
    <dl class="specs">
      <dt>file</dt><dd><code>${esc(a.file)}</code></dd>
      ${a.call ? `<dt>call</dt><dd><code>${esc(a.call)}</code></dd>` : ""}
      <dt>secrets</dt><dd>${
				a.secrets.length
					? a.secrets
							.map((s) => `<span class="secret">${esc(s)}</span>`)
							.join(" ")
					: `<span class="secret none">none</span>`
			}</dd>
    </dl>
    <div class="pin">
      <div class="pin-bar">
        <span>downstream pin — <code>ci.yml</code></span>
        <button class="copy" type="button" data-copy="${esc(pinSnippet(a))}">copy</button>
      </div>
      <pre><code>${esc(pinSnippet(a))}</code></pre>
    </div>
  </article>`;

const now = new Date().toISOString().slice(0, 10);

// signature: schematic pipeline flow diagram (hairline SVG)
const flowSvg = `
<svg class="flow" viewBox="0 0 920 120" role="img" aria-label="Pipeline: downstream repo calls a workflow adapter, which installs dependencies and runs lint, typecheck and build.">
  <defs>
    <marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L6,3 L0,6 Z" fill="var(--amber)"/>
    </marker>
  </defs>
  ${[
		{ x: 8, label: "downstream", sub: "ci.yml pin" },
		{ x: 240, label: "adapter", sub: "ci-*.yml" },
		{ x: 472, label: "install", sub: "pnpm / toolchain" },
		{ x: 704, label: "verify", sub: "lint, typecheck, build" },
	]
		.map(
			(n) => `
    <g class="node">
      <rect x="${n.x}" y="34" width="200" height="52" rx="3"/>
      <text x="${n.x + 100}" y="58" class="n-label">${n.label}</text>
      <text x="${n.x + 100}" y="76" class="n-sub">${n.sub}</text>
    </g>`,
		)
		.join("")}
  ${[228, 460, 692]
		.map(
			(x) =>
				`<line x1="${x - 20}" y1="60" x2="${x + 12}" y2="60" class="wire" marker-end="url(#ah)"/>`,
		)
		.join("")}
</svg>`;

const cards = adapters.map(card).join("\n");

const html = `<!doctype html>
<html lang="en" class="oriz-static">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>workflows — reusable CI adapter catalog</title>
<meta name="description" content="Blueprint catalog of ${adapters.length} reusable GitHub Actions workflow adapters for the chirag127 fleet. Copy-paste pin snippets."/>
<meta name="color-scheme" content="light dark"/>
<link rel="stylesheet" href="assets/oriz-design.css"/>
<script>
const systemTheme=matchMedia('(prefers-color-scheme: dark)');
let savedTheme;try{savedTheme=localStorage.getItem('wf-theme');}catch{}
const preference=savedTheme==='blueprint'?'dark':savedTheme==='ozalid'?'light':savedTheme;
if(preference==='light'||preference==='dark')document.documentElement.dataset.theme=preference;
const applyTheme=()=>document.documentElement.classList.toggle('dark',document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&systemTheme.matches));
applyTheme();systemTheme.addEventListener('change',applyTheme);
</script>
<style>
:root{
  --cyanotype:var(--muted); --cyan:var(--primary); --amber:var(--primary);
  --grid:color-mix(in srgb,var(--primary) 7%,transparent); --grid-strong:color-mix(in srgb,var(--primary) 13%,transparent);
  --bg:var(--background); --panel:var(--card); --fg:var(--foreground);
  --line:var(--border); --accent:var(--primary); --link:var(--primary);
  --disp:var(--font-sans); --body:var(--font-sans); --mono:ui-monospace,monospace;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important;animation:none!important}}
body{
  margin:0; font-family:var(--body); color:var(--fg); background:var(--bg);
  line-height:1.5; -webkit-font-smoothing:antialiased;
  background-image:
    linear-gradient(var(--grid) 1px,transparent 1px),
    linear-gradient(90deg,var(--grid) 1px,transparent 1px),
    linear-gradient(var(--grid-strong) 1px,transparent 1px),
    linear-gradient(90deg,var(--grid-strong) 1px,transparent 1px);
  background-size:24px 24px,24px 24px,120px 120px,120px 120px;
}
a{color:var(--link)}
code{font-family:var(--mono)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:2px}
.wrap{max-width:1100px;margin:0 auto;padding:0 20px}

/* frame — the drawing sheet border */
.frame{border:1px solid var(--line);margin:16px;min-height:calc(100vh - 32px);position:relative;background:linear-gradient(var(--panel),transparent 240px)}

header.top{padding:40px 0 24px}
.kicker{font-family:var(--mono);font-size:12px;letter-spacing:.28em;text-transform:uppercase;color:var(--accent);margin:0 0 10px}
h1{font-family:var(--disp);font-weight:700;font-size:clamp(2.4rem,7vw,4.6rem);line-height:.95;margin:0;letter-spacing:.02em}
h1 .u{color:var(--cyan)}
.lede{max-width:60ch;color:var(--muted-foreground);margin:16px 0 0;font-size:1.05rem}
.meta-row{display:flex;flex-wrap:wrap;gap:22px;margin-top:22px;font-family:var(--mono);font-size:12.5px;color:var(--muted-foreground)}
.meta-row b{color:var(--fg);font-weight:500}

.flow{width:100%;height:auto;margin:30px 0 6px;max-width:920px}
.flow rect{fill:none;stroke:var(--line);stroke-width:1}
.flow .n-label{fill:var(--fg);font-family:var(--disp);font-weight:600;font-size:15px;text-anchor:middle}
.flow .n-sub{fill:var(--muted-foreground);font-family:var(--mono);font-size:10.5px;text-anchor:middle;letter-spacing:.04em}
.flow .wire{stroke:var(--amber);stroke-width:1.4}

.toolbar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:26px 0 6px}
.search{flex:1 1 18rem;min-width:220px;display:flex;align-items:center;gap:8px;border:1px solid var(--line);padding:9px 12px;background:var(--panel)}
.search span{flex-shrink:0;white-space:nowrap;font-family:var(--mono);font-size:12px;color:var(--muted-foreground)}
.search input{flex:1;background:transparent;border:0;color:var(--fg);font-family:var(--mono);font-size:14px;outline:none}
.count{font-family:var(--mono);font-size:12px;color:var(--muted-foreground)}
.btn{font-family:var(--mono);font-size:12px;letter-spacing:.06em;text-transform:uppercase;background:transparent;color:var(--fg);border:1px solid var(--line);padding:9px 14px;cursor:pointer}
.btn:hover{border-color:var(--accent);color:var(--accent)}

main{padding:8px 0 40px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:18px;margin-top:18px}

.sheet{position:relative;border:1px solid var(--line);background:var(--panel);padding:20px 18px 18px}
.sheet[hidden]{display:none}
.tick{position:absolute;width:9px;height:9px;pointer-events:none}
.tick::before,.tick::after{content:"";position:absolute;background:var(--accent)}
.tick::before{width:9px;height:1px;top:0}.tick::after{height:9px;width:1px;left:0}
.tick-tl{top:-1px;left:-1px}.tick-tr{top:-1px;right:-1px;transform:scaleX(-1)}
.tick-bl{bottom:-1px;left:-1px;transform:scaleY(-1)}.tick-br{bottom:-1px;right:-1px;transform:scale(-1)}
.sheet-hd{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.ref{font-family:var(--mono);font-size:11px;color:var(--accent);border:1px solid var(--line);padding:1px 6px}
.sheet-hd h3{font-family:var(--disp);font-weight:600;font-size:1.2rem;margin:0;flex:1;letter-spacing:.01em}
.engine{font-family:var(--mono);font-size:10.5px;letter-spacing:.05em;padding:2px 7px;border:1px solid var(--line);color:var(--muted-foreground)}
.engine-pnpm{color:var(--amber);border-color:var(--amber)}
.klass{margin:12px 0 0;font-size:.92rem}
.klass span{font-family:var(--mono);font-size:11px;color:var(--muted-foreground);text-transform:uppercase;letter-spacing:.1em}
.desc{margin:8px 0 0;color:var(--muted-foreground);font-size:.9rem}
.specs{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:14px 0 0;font-size:.82rem}
.specs dt{font-family:var(--mono);font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted-foreground);padding-top:2px}
.specs dd{margin:0}
.specs code{font-size:.8rem;color:var(--fg);word-break:break-all}
.secret{font-family:var(--mono);font-size:11px;background:var(--cyanotype);color:var(--cyan);padding:1px 6px;border-radius:2px}
.secret.none{background:transparent;border:1px dashed var(--line);color:var(--muted-foreground)}
.pin{margin-top:16px;border:1px solid var(--line)}
.pin-bar{display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--panel) 60%,var(--bg))}
.pin-bar span{font-family:var(--mono);font-size:11px;color:var(--muted-foreground)}
.copy{font-family:var(--mono);font-size:11px;text-transform:uppercase;letter-spacing:.06em;background:transparent;border:1px solid var(--line);color:var(--fg);padding:3px 10px;cursor:pointer}
.copy:hover{border-color:var(--accent);color:var(--accent)}
.copy.ok{border-color:var(--cyan);color:var(--cyan)}
.pin pre{margin:0;padding:12px;overflow-x:auto;font-family:var(--mono);font-size:12px;line-height:1.55;color:var(--fg)}

/* title-block cartouche — bottom-right, like an engineering drawing */
.cartouche{position:fixed;right:16px;bottom:16px;z-index:5;border:1px solid var(--line);background:var(--panel);font-family:var(--mono);font-size:10.5px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));max-width:340px;box-shadow:0 4px 24px rgba(0,0,0,.28)}
.cartouche div{padding:6px 9px;border-right:1px solid var(--line);border-top:1px solid var(--line)}
.cartouche div:nth-child(-n+3){border-top:0}
.cartouche div:nth-child(3n){border-right:0}
.cartouche b{display:block;color:var(--muted-foreground);font-size:8.5px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:2px}
.cartouche .val{color:var(--fg)}
@media (max-width:560px){.cartouche{display:none}}

footer{padding:26px 0 40px;border-top:1px solid var(--line);margin-top:20px;font-family:var(--mono);font-size:12px;color:var(--muted-foreground);display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between}
footer a{text-decoration:none}
footer a:hover{color:var(--accent)}
.kicker,.meta-row,.search span,.count,.btn,.ref,.engine,.klass span,.specs,.specs dt,.specs code,.secret,.pin-bar span,.copy,.pin pre,.cartouche,.cartouche b,footer{font-size:.875rem}
.desc,.klass{font-size:1rem}
.btn,.copy,.search input{min-height:44px}
.search{min-width:0;max-width:100%}.search input{min-width:0;width:100%}
.sheet,.pin,.sheet-hd>*{min-width:0}
a{text-decoration:underline;text-underline-offset:.2em}
.search:focus-within{outline:3px solid var(--ring);outline-offset:3px}
@media(max-width:560px){.frame{margin:8px}.wrap{padding-inline:12px}.search{flex-basis:100%}}
</style>
</head>
<body>
<a class="oriz-skip" href="#main">Skip to content</a>
<div class="frame">
<div class="wrap">
  <header class="top">
    <p class="kicker">Reusable CI Plumbing · chirag127 fleet</p>
    <h1>WORK<span class="u">FLOWS</span></h1>
    <p class="lede">A catalog of reusable GitHub Actions workflows. Each one is a 5-line pin in a downstream repo running native GitHub Actions steps. Copy a pin, drop it in, done.</p>
    <div class="meta-row">
      <span><b>${adapters.length}</b> workflow adapters</span>
      <span>pin ref <b>@${PIN_TAG}</b></span>
      <span>rev <b>${now}</b></span>
    </div>
    ${flowSvg}
    <div class="toolbar">
      <label class="search">
        <span>filter</span>
        <input id="q" type="search" placeholder="repo class, name, file…" aria-label="Filter workflow adapters"/>
      </label>
      <span class="count" id="count">${adapters.length} shown</span>
      <button class="btn" id="theme" type="button" aria-label="Switch to dark theme">theme</button>
      <a class="btn" href="https://github.com/chirag127/workflows" style="text-decoration:none">repo ↗</a>
    </div>
  </header>

  <main id="main" tabindex="-1">
    <div class="grid" id="grid">
${cards}
    </div>
  </main>

  <footer>
    <span>chirag127/workflows · MIT · GitHub Actions CI adapters</span>
    <span>generated by <code>scripts/gen-docs.mjs</code> — stdlib, zero deps</span>
  </footer>
</div>
</div>

<aside class="cartouche" aria-label="drawing title block">
  <div><b>Project</b><span class="val">workflows</span></div>
  <div><b>Sheet</b><span class="val">1 / 1</span></div>
  <div><b>Rev</b><span class="val">${now}</span></div>
  <div><b>Drawn</b><span class="val">gen-docs</span></div>
  <div><b>Scale</b><span class="val">1:1</span></div>
  <div><b>Units</b><span class="val">adapters</span></div>
</aside>

<script>
// filter
const q=document.getElementById('q'),grid=document.getElementById('grid'),count=document.getElementById('count');
const cards=[...grid.querySelectorAll('.sheet')];
q.addEventListener('input',()=>{
  const t=q.value.trim().toLowerCase();let n=0;
  for(const c of cards){const hit=c.dataset.name.toLowerCase().includes(t);c.hidden=!hit;if(hit)n++;}
  count.textContent=n+' shown';
});
// copy pin
grid.addEventListener('click',async e=>{
  const b=e.target.closest('.copy');if(!b)return;
  let copied=false;
  try{await navigator.clipboard.writeText(b.dataset.copy);copied=true;}
  catch{
    const ta=document.createElement('textarea');ta.value=b.dataset.copy;
    try{document.body.appendChild(ta);ta.select();copied=document.execCommand('copy');}
    catch{copied=false;}
    finally{ta.remove();}
  }
  const o=b.textContent;b.textContent=copied?'copied':'copy failed';b.classList.toggle('ok',copied);
  setTimeout(()=>{b.textContent=o;b.classList.remove('ok');},1400);
});
// theme toggle (persisted)
const root=document.documentElement,tb=document.getElementById('theme');
const updateTheme=()=>{applyTheme();tb.setAttribute('aria-label',root.classList.contains('dark')?'Switch to light theme':'Switch to dark theme');};
updateTheme();systemTheme.addEventListener('change',updateTheme);
tb.addEventListener('click',()=>{const t=root.classList.contains('dark')?'light':'dark';root.dataset.theme=t;try{localStorage.setItem('wf-theme',t);}catch{}updateTheme();});
</script>
</body>
</html>`;

mkdirSync(join(OUT_DIR, "assets"), { recursive: true });
writeFileSync(join(OUT_DIR, "assets", "oriz-design.css"), theme);
writeFileSync(join(OUT_DIR, "assets", "oriz-design.sha256"), `${THEME_HASH}  oriz-design.css\n`);
writeFileSync(join(OUT_DIR, "index.html"), html);
// Pages: disable Jekyll so paths with _ are served verbatim
writeFileSync(join(OUT_DIR, ".nojekyll"), "");
console.log(
	`gen-docs: wrote site/index.html — ${adapters.length} adapters`,
);
