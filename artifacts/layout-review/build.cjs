const fs = require('fs'); const path = require('path'); const postcss = require('postcss');
(async () => { const { build } = await import('vite');
await build({ configFile: false, resolve: { alias: { 'next/navigation': path.resolve('artifacts/layout-review/navigation.jsx'), 'next-auth/react': path.resolve('artifacts/layout-review/auth.jsx'), 'next/link': path.resolve('artifacts/layout-review/link.jsx'), 'next/image': path.resolve('artifacts/layout-review/image.jsx'), '@': process.cwd() } }, build: { outDir: 'artifacts/layout-review/bundle', emptyOutDir: false, lib: { entry: 'artifacts/layout-review/entry.jsx', name: 'Review', formats: ['iife'], fileName: () => 'review.js' } }, define: { 'process.env.NODE_ENV': JSON.stringify('production') } });
const css = await postcss([require('@tailwindcss/postcss')()]).process(fs.readFileSync('app/globals.css','utf8'), { from: 'app/globals.css' });
const js = fs.readFileSync('artifacts/layout-review/bundle/review.js','utf8');
fs.copyFileSync('public/gaar-logo.svg','artifacts/layout-review/gaar-logo.svg');
fs.writeFileSync('artifacts/layout-review/index.html','<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css.css+'</style></head><body><div id="root"></div><script>'+js+'</script></body></html>');
})();
