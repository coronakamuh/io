import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Situs berjalan di https://coronakamuh.github.io/io/
export default defineConfig({
  base: '/io/',
  plugins: [react(), tailwindcss()],
})
