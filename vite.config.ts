import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// https://vite.dev/config/
export default defineConfig({
  base: "/static/widget",
  plugins: [tailwindcss(), svelte()],
  esbuild: {
    target: "es2024"
  },
})
