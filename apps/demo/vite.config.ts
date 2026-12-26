import { defineConfig } from 'vite'

// Project Pages live at /<repo>/; local `vite` / `vite preview` stay at `/`.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  server: { port: 5193, strictPort: true },
})
