import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/postcss'
import autoprefixer from 'autoprefixer'
import postcss from 'postcss'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '::',
    port: 5173,
    strictPort: true,
  },
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          content: [
            './src/**/*.{js,ts,jsx,tsx}',
            './index.html',
          ],
        }),
        autoprefixer(),
      ],
    },
  },
})
