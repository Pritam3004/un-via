import { defineConfig, Plugin } from 'vite';
// Production builds get a strict CSP even on hosts that cannot set headers (e.g. GitHub Pages demo).
const csp: Plugin = {
  name: 'csp', apply: 'build',
  transformIndexHtml: (h) => h.replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self' blob:; child-src blob:; base-uri 'none'; form-action 'none'">`),
};
export default defineConfig({ base: process.env.VITE_BASE || '/', build: { target: 'es2022', sourcemap: false }, plugins: [csp] });
