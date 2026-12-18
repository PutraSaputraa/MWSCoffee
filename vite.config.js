import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  if (command === 'build' && !env.VITE_FIREBASE_API_KEY) {
    throw new Error('Atur VITE_FIREBASE_API_KEY sebelum menjalankan build MWSCoffee.')
  }

  return {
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
  }
})
