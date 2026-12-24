import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixture = mkdtempSync(join(tmpdir(), "workflows-copy-"));
let handlerSource;
try {
  mkdirSync(join(fixture, "scripts"));
  mkdirSync(join(fixture, ".github", "workflows"), { recursive: true });
  cpSync(join(root, "scripts", "gen-docs.mjs"), join(fixture, "scripts", "gen-docs.mjs"));
  cpSync(join(root, "README.md"), join(fixture, "README.md"));
  cpSync(join(root, ".github", "workflows", "ci-data-scrape-api.yml"), join(fixture, ".github", "workflows", "ci-data-scrape-api.yml"));
  execFileSync(process.execPath, [join(fixture, "scripts", "gen-docs.mjs")]);
  const html = readFileSync(join(fixture, "site", "index.html"), "utf8");
  assert.match(html, /ci-data-scrape-api/);
  handlerSource = html.split("// copy pin")[1].split("// theme toggle")[0];
} finally {
  rmSync(fixture, { recursive: true, force: true });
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
