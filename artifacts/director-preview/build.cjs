const fs = require('fs');

const postcss = require('postcss');
(async () => {
const { build } = await import('vite');
await build({ configFile: false, build: { outDir: 'artifacts/director-preview/bundle', emptyOutDir: false, lib: { entry: 'artifacts/director-preview/entry.tsx', name: 'Preview', formats: ['iife'], fileName: () => 'preview.js' } }, define: { 'process.env.NODE_ENV': JSON.stringify('production') } });
const css = await postcss([require('@tailwindcss/postcss')()]).process('@import "tailwindcss";', { from: 'app/preview.css' });
const js = fs.readFileSync('artifacts/director-preview/bundle/preview.js', 'utf8');
fs.writeFileSync('artifacts/director-preview/index.html', '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Director Dashboard Preview</title><style>'+css.css+' body{background:#f8fafc;font-family:Arial,sans-serif}</style></head><body><div id="root"></div><script>'+js+'</script></body></html>');
})();
