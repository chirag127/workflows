import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixture = mkdtempSync(join(tmpdir(), "workflows-copy-"));
let handlerSource, initialThemeSource, themeToggleSource, generatedHtml, generatedTheme, generatedThemeHash;
try {
  mkdirSync(join(fixture, "scripts"));
  mkdirSync(join(fixture, ".github", "workflows"), { recursive: true });
  cpSync(join(root, "scripts", "gen-docs.mjs"), join(fixture, "scripts", "gen-docs.mjs"));
  cpSync(join(root, "README.md"), join(fixture, "README.md"));
  cpSync(join(root, "assets"), join(fixture, "assets"), { recursive: true });
  cpSync(join(root, ".github", "workflows", "ci-data-scrape-api.yml"), join(fixture, ".github", "workflows", "ci-data-scrape-api.yml"));
  assert.equal(existsSync(join(fixture, "site")), false, "fixture starts without generated output");
  execFileSync(process.execPath, [join(fixture, "scripts", "gen-docs.mjs")]);
  const html = readFileSync(join(fixture, "site", "index.html"), "utf8");
  generatedHtml = html;
  generatedTheme = readFileSync(join(fixture, "site", "assets", "oriz-design.css"));
  generatedThemeHash = readFileSync(join(fixture, "site", "assets", "oriz-design.sha256"), "utf8");
  assert.match(html, /ci-data-scrape-api/);
  handlerSource = html.split("// copy pin")[1].split("// theme toggle")[0];
  initialThemeSource = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  themeToggleSource = html.split("// theme toggle (persisted)")[1].split("</script>")[0];
} finally {
  rmSync(fixture, { recursive: true, force: true });
}

test("clean generation includes the immutable stylesheet linked by the catalog", () => {
  const hash = "41508fd15c63b339c84f26c7e3e262a3cfdd671e24c3d9b6f53cfdacfa8ba6ba";
  assert.deepEqual(generatedTheme, readFileSync(join(root, "assets", "oriz-design.css")));
  assert.equal(createHash("sha256").update(generatedTheme).digest("hex"), hash);
  assert.equal(generatedThemeHash, `${hash}  oriz-design.css\n`);
  assert.match(generatedHtml, /<link rel="stylesheet" href="assets\/oriz-design\.css"\/>/);
});

for (const saved of [null, "light", "dark", "blueprint", "ozalid", "invalid", "denied"]) {
  test(`theme preference survives system changes and storage restrictions: ${saved}`, () => {
    const classes = new Set();
    const listeners = [];
    let click, label;
    const media = { matches: true, addEventListener(_event, fn) { listeners.push(fn); } };
    const root = {
      dataset: {},
      classList: {
        contains: (value) => classes.has(value),
        toggle: (value, enabled) => enabled ? classes.add(value) : classes.delete(value),
      },
    };
    const context = vm.createContext({
      matchMedia: () => media,
      document: {
        documentElement: root,
        getElementById: () => ({
          setAttribute(_name, value) { label = value; },
          addEventListener(_event, fn) { click = fn; },
        }),
      },
      localStorage: {
        getItem() { if (saved === "denied") throw Error("denied"); return saved; },
        setItem() { if (saved === "denied") throw Error("denied"); },
      },
    });
    vm.runInContext(initialThemeSource, context);
    assert.equal(classes.has("dark"), saved !== "light" && saved !== "ozalid", "pre-paint preference");
    vm.runInContext(themeToggleSource, context);
    media.matches = false;
    for (const listener of listeners) listener();
    assert.equal(classes.has("dark"), saved === "dark" || saved === "blueprint", "explicit preference beats system");
    const wasDark = classes.has("dark");
    click();
    assert.equal(classes.has("dark"), !wasDark, "button changes theme even when storage is denied");
    assert.equal(label, wasDark ? "Switch to dark theme" : "Switch to light theme");
  });
}

for (const outcome of ["clipboard", "true", "false", "throw"]) {
  test(`copy feedback and cleanup: ${outcome}`, async () => {
    let handler, reset, attached = false, fallbackCalls = 0, payload;
    const classes = new Set();
    const button = {
      dataset: { copy: "name: synthetic-ci\non: [push]" }, textContent: "copy",
      classList: {
        add: (name) => classes.add(name), remove: (name) => classes.delete(name),
        toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
      },
    };
    const textarea = { select() {}, remove() { attached = false; } };
    vm.runInNewContext(handlerSource, {
      grid: { addEventListener(_event, fn) { handler = fn; } },
      navigator: { clipboard: { async writeText(text) { payload = text; if (outcome !== "clipboard") throw Error("denied"); } } },
      document: {
        createElement: () => textarea,
        body: { appendChild() { attached = true; } },
        execCommand(command) {
          assert.equal(command, "copy");
          fallbackCalls++;
          assert.equal(textarea.value, button.dataset.copy);
          if (outcome === "throw") throw Error("unavailable");
          return outcome === "true";
        },
      },
      setTimeout(fn) { reset = fn; },
    });
    await handler({ target: { closest: () => button } });
    const success = outcome === "clipboard" || outcome === "true";
    assert.equal(button.textContent, success ? "copied" : "copy failed");
    assert.equal(classes.has("ok"), success);
    assert.equal(payload, button.dataset.copy);
    assert.equal(fallbackCalls, outcome === "clipboard" ? 0 : 1);
    assert.equal(attached, false);
    reset();
    assert.equal(button.textContent, "copy");
    assert.equal(classes.has("ok"), false);
  });
}
