import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: 6100,
    host: true,
    proxy: {
      '/api': 'http://localhost:3030',
      '/uploads': 'http://localhost:3030'
    }
  },
  build: {
    // 分包：将大型第三方库拆成独立 chunk，便于浏览器缓存与并行加载
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('element-plus')) return 'element-plus'
          if (id.includes('echarts')) return 'echarts'
          if (id.includes('vant')) return 'vant'
          if (/\/(vue|vue-router|pinia|@vue)\//.test(id) || id.includes('vue')) return 'vue-vendor'
        }
      }
    }
  }
})
