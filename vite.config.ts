import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-pixi',
              test: /node_modules[\\/]pixi\.js/,
            },
            {
              name: 'vendor-firebase',
              test: /node_modules[\\/](?:@?firebase|@grpc)/,
            },
            {
              name: 'vendor-motion',
              test: /node_modules[\\/](?:framer-motion|motion-dom|motion-utils)/,
            },
            {
              name: 'vendor-icons',
              test: /node_modules[\\/]lucide-react/,
            },
          ],
        },
      },
    },
  },
})
