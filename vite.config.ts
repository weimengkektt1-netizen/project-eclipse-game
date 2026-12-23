import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/project-eclipse-game/' : '/',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-core',
              test: /node_modules[\\/]three[\\/]build[\\/]three\.core\.js/,
              priority: 10,
            },
            {
              name: 'vendor-three',
              test: /node_modules[\\/]three/,
              priority: 8,
            },
            {
              name: 'game-ui',
              test: /src[\\/]game[\\/]ui[\\/]/,
              priority: 4,
            },
          ],
        },
      },
    },
  },
}))
