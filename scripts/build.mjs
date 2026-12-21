// Baut die App nach dist/ (esbuild, ohne weitere Werkzeuge).
// Umgebungsvariablen: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (oder VITE_SUPABASE_ANON_KEY), BUILD_ID
// Mit --serve wird dist/ danach unter http://localhost:5173 ausgeliefert.
import * as esbuild from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const serve = process.argv.includes('--serve');
const outdir = 'dist';

const url = process.env.VITE_SUPABASE_URL ?? '';
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const buildId = process.env.BUILD_ID ?? new Date().toISOString().slice(0, 16).replace('T', ' ');

await rm(outdir, { recursive: true, force: true });
await mkdir(`${outdir}/assets`, { recursive: true });

const result = await esbuild.build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: !serve,
  sourcemap: serve,
  format: 'esm',
  target: ['es2020', 'safari15', 'chrome100', 'firefox100'],
  outdir: `${outdir}/assets`,
  entryNames: 'app-[hash]',
  chunkNames: 'chunk-[hash]',
  splitting: true,
  jsx: 'automatic',
  alias: { three: './vendor/three/three.module.js' },
  // WebGPU-Renderer und TSL (nur der WebGPU-Test lädt sie): teilen sich three.core.js mit dem WebGL-Teil
  plugins: [{
    name: 'three-webgpu',
    setup(b) {
      b.onResolve({ filter: /^three\/(webgpu|tsl)$/ }, (a) => ({ path: resolve(`vendor/three/three.${a.path.slice(6)}.js`) }));
    },
  }],
  legalComments: 'none',
  metafile: true,
  logLevel: 'info',
  define: {
    __SUPABASE_URL__: JSON.stringify(url),
    __SUPABASE_KEY__: JSON.stringify(key),
    __BUILD_ID__: JSON.stringify(buildId),
    'process.env.NODE_ENV': JSON.stringify(serve ? 'development' : 'production'),
  },
});

const outputs = Object.keys(result.metafile.outputs);
// das Hauptskript: der Eintrag zu src/main.tsx (auch Chunks für import() tragen einen entryPoint – nicht der erste beste)
const js = outputs.find((f) => f.endsWith('.js') && /(^|\/)main\.tsx$/.test(result.metafile.outputs[f].entryPoint ?? ''))
  ?? outputs.find((f) => /\/app-[^/]+\.js$/.test(f));
const css = outputs.find((f) => f.endsWith('.css') && f.includes('app-'));
const rel = (p) => p.replace(`${outdir}/`, '');

// Startskript: das Hauptskript und alles, was es fest importiert (import() zählt nicht). Diese Teile stehen als
// modulepreload im Kopf von index.html – sonst findet der Browser sie erst, wenn das Hauptskript geladen ist.
const start = [js];
for (const f of start) for (const i of result.metafile.outputs[f].imports) if (i.kind === 'import-statement' && !i.external && !start.includes(i.path)) start.push(i.path);
// Dateien der Spiele (ohne Admin-Teile und ohne das, was der Start schon hat): holt die Startseite später vorab
// (app/pages.ts, prefetchGames). Reihenfolge: das erste Spiel mit der Engine zuerst.
const games = [];
for (const page of ['Zeitfahren', 'Game', 'Sprint', 'Berg', 'Garage', 'Journey']) {
  const todo = outputs.filter((f) => result.metafile.outputs[f].entryPoint === `src/pages/${page}.tsx`);
  if (!todo.length) throw new Error(`Spielseite ohne eigenen Teil: src/pages/${page}.tsx`);
  for (const f of todo) {
    if (!start.includes(f) && !games.includes(f)) games.push(f);
    for (const i of result.metafile.outputs[f].imports) if (i.kind === 'import-statement' && !i.external && !todo.includes(i.path)) todo.push(i.path);
  }
}
// Wächter: die 3D-Engine (rund 500 KB gepackt) darf nie über einen festen Import in den Start geraten
const heavy = [...new Set(start.flatMap((f) => Object.keys(result.metafile.outputs[f].inputs)))].filter((f) => /vendor\/three\/|abfahrt\/render3d\.ts$/.test(f));
if (heavy.length) throw new Error(`3D-Engine im Startskript (fester Import statt import()): ${heavy.join(', ')}`);

// Startansicht: dieselben Platzhalter wie in der App, statisch in index.html (sichtbar, bevor das Skript läuft)
await esbuild.build({
  entryPoints: ['scripts/boot.tsx'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: `${outdir}/.boot.mjs`,
  packages: 'external',
  jsx: 'automatic',
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"', __SUPABASE_URL__: JSON.stringify(url), __SUPABASE_KEY__: JSON.stringify(key), __BUILD_ID__: JSON.stringify(buildId) },
});
const { bootHtml } = await import(`../${outdir}/.boot.mjs?${Date.now()}`);
const boot = bootHtml(!url);
await rm(`${outdir}/.boot.mjs`, { force: true });

// Intro (läuft vor dem App-Skript, steht deshalb direkt in index.html): src/intro/main.ts als ein Block
const intro = await esbuild.build({
  entryPoints: ['src/intro/main.ts'],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15'],
  legalComments: 'none',
  logLevel: 'warning',
});
const introJs = intro.outputFiles[0].text.trim().replace(/<\/script/gi, '<\\/script');

let html = await readFile('index.html', 'utf8');
html = html
  .replace('<!--CSS-->', [
    // Verbindung zur Datenbank schon aufbauen, während das Skript lädt
    ...(url ? [`<link rel="preconnect" href="${new URL(url).origin}" crossorigin>`] : []),
    ...start.map((f) => `<link rel="modulepreload" href="${rel(f)}">`),
    `<meta name="gruppetto-games" content="${games.map(rel).join(' ')}">`,
    ...(css ? [`<link rel="stylesheet" href="${rel(css)}">`] : []),
  ].join('\n  '))
  .replace('<!--JS-->', `<script type="module" src="${rel(js)}"></script>`)
  .replace('<!--BOOT-->', () => boot)
  .replace('/*INTRO*/', () => introJs)
  // dezente Versionsnummer im Intro: „v56“ (Lauf-Nummer im Deploy), lokal Datum und Uhrzeit
  .replace('<!--VERSION-->', /^\d+$/.test(buildId) ? `v${buildId}` : buildId)
  .replace('/*LIVE*/false', url ? 'true' : 'false');
await writeFile(`${outdir}/index.html`, html);
await cp('public', outdir, { recursive: true });

const kb = (await Promise.all(start.map((f) => readFile(f)))).reduce((a, b) => a + gzipSync(b).length, 0) / 1024;
console.log(`\nStartskript: ${start.length} Dateien, ${Math.round(kb)} KB gepackt`);
console.log(`Build fertig (${url ? 'mit Supabase' : 'Demo-Modus, keine Supabase-Variablen'}) → ${outdir}/`);

if (serve) {
  const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.map': 'application/json',
  };
  createServer(async (req, res) => {
    try {
      const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
      const file = join(outdir, path.endsWith('/') ? `${path}index.html` : path);
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  }).listen(5173, () => console.log('→ http://localhost:5173/'));
}
