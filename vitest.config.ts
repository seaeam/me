import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  assetsInclude: ['**/*.md'],
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@content': fileURLToPath(new URL('./content', import.meta.url)),
    },
  },
  test: {
    include: ['**/__SPEC__/**/*.{test,spec}.{ts,tsx,mts,cts}'],
    // 多份校园交通和室内模型同时构建时会争用 CPU，保留单条用例的超时检查。
    maxWorkers: availableParallelism() > 4 ? 4 : undefined,
    restoreMocks: true,
    unstubGlobals: true,
  },
})
