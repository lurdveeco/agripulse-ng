/// <reference types="vitest/config" />
import { networkInterfaces } from 'node:os'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

/** The laptop's Wi-Fi (LAN) IPv4 address, for the "Try it on your phone" QR code in dev. */
function lanIp(): string | null {
  const all = Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal)
  const priv = all.find((n) => n && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
  return (priv ?? all[0])?.address ?? null
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
  // Only the dev server needs the laptop's address; a production build never embeds it.
  define: { __LAN_IP__: JSON.stringify(command === 'serve' ? lanIp() : null) },
  server: {
    // Listen on the LAN too, so a second phone on the same Wi-Fi can open the app.
    host: true,
  },
  test: {
    include: ['src/**/*.test.ts', 'supabase/functions/**/*.test.ts'],
    environment: 'node',
  },
}))
