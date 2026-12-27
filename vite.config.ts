import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vite'

// "npm run build:html" gera um único arquivo HTML (dist-html/index.html) para abrir direto no navegador.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'html' ? [viteSingleFile()] : [])],
}))
