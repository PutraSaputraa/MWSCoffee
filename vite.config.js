import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (/\/node_modules\/(?:@firebase|firebase)\/firestore\//.test(id)) return 'firebase-firestore'
          if (/\/node_modules\/(?:@firebase|firebase)\/auth\//.test(id)) return 'firebase-auth'
          if (id.includes('/node_modules/@firebase/') || id.includes('/node_modules/firebase/')) {
            return 'firebase-core'
          }
        },
      },
    },
  },
})
