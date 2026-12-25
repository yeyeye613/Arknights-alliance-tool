import { createApp } from "vue"
import "@/app/styles/base.css"
import App from "@/app/App.vue"
import { initServiceWorker } from "@/infrastructure/pwa/usePwaUpdate"
import { TimelineReader } from "@/features/research"

const replay = location.search === '?replay=1' || location.hash.startsWith('#strategy1=')
createApp(replay ? TimelineReader : App).mount('#app')

// 生产构建下注册 Service Worker（预缓存 + 图片缓存 + 新版本提示）
initServiceWorker()
