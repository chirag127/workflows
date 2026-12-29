import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

// Generated @chirag127/oriz-theme/static.css from the approved immutable artifact.
const expectedHash = '41508fd15c63b339c84f26c7e3e262a3cfdd671e24c3d9b6f53cfdacfa8ba6ba';
const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/sync-oriz-design.mjs <generated-static.css>');
const bytes = await readFile(source);
const hash = createHash('sha256').update(bytes).digest('hex');
if (hash !== expectedHash) throw new Error(`Unapproved stylesheet hash: ${hash}`);
const assets = new URL('../assets/', import.meta.url);
await mkdir(assets, { recursive: true });
await writeFile(new URL('oriz-design.css', assets), bytes);
await writeFile(new URL('oriz-design.sha256', assets), `${hash}  oriz-design.css\n`);
console.log(`oriz-design.css: ${hash} (${bytes.length} bytes)`);
