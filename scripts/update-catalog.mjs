// Refresh only the public recipe catalog. Fetching this endpoint wakes Render once.
// Usage (Node.js 18+): node scripts/update-catalog.mjs
// Optional offline verification: node scripts/update-catalog.mjs --from-file /path/to/public-api.json
// Review the generated diff, then commit cocktails-cache.json. No DB writes or credentials.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const url = 'https://tipsy-server.onrender.com/api/cocktails';
const target = fileURLToPath(new URL('../cocktails-cache.json', import.meta.url));
const fields = ['_id','id','name','base','abvDisplay','abvLevel','taste','ingredients','story','method','glass','steps','img'];
let data;
if (process.argv[2] === '--from-file' && process.argv[3]) {
  data = JSON.parse(await readFile(process.argv[3], 'utf8'));
} else {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error('Catalog fetch failed: HTTP ' + response.status);
  data = await response.json();
}
if (!Array.isArray(data) || !data.length || data.some(d => !d ||
  !/^[0-9a-f]{24}$/i.test(d._id) || !Number.isSafeInteger(d.id) ||
  typeof d.name !== 'string' || typeof d.ingredients !== 'string' ||
  !Array.isArray(d.steps) || !d.steps.every(s=>typeof s==='string'))) {
  throw new Error('Invalid catalog; old cache kept.');
}
if (new Set(data.map(d=>d._id)).size !== data.length) throw new Error('Duplicate IDs; old cache kept.');
const sanitized = data.map(d => Object.fromEntries(fields.map(k=>[k,d[k]])));
await writeFile(target + '.tmp', JSON.stringify(sanitized));
await rename(target + '.tmp', target);
console.log('Updated public cache:', sanitized.length, 'recipes. Review and commit the diff.');
