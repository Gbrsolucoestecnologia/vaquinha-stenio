import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vite'

// BASE_PATH é definido só na publicação do GitHub Pages (ex.: /vaquinha-stenio/).
// Localmente o site fica na raiz.
// "npm run build:html" gera um único arquivo HTML (dist-html/index.html) para abrir direto no navegador.
export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss(), ...(mode === 'html' ? [viteSingleFile()] : [])],
}))
