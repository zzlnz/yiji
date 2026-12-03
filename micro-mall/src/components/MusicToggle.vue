<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

/* 模块级单例：路由切换音乐不断播，播放状态跨页面共享 */
let audio = null
let ctx = null
let analyser = null
let freq = null
const playing = ref(false)

const ensureAudio = () => {
  if (!audio) {
    audio = new Audio('/audio/bgm.wav')
    audio.loop = true
    audio.volume = 0.4
  }
  // Web Audio 图谱只建一次：MediaElementSource → Analyser → 扬声器
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (AC) {
      ctx = new AC()
      const src = ctx.createMediaElementSource(audio)
      analyser = ctx.createAnalyser()
      analyser.fftSize = 64
      analyser.smoothingTimeConstant = 0.8
      src.connect(analyser)
      analyser.connect(ctx.destination)
      freq = new Uint8Array(analyser.frequencyBinCount)
    }
  }
}

const canvasRef = ref(null)
let raf = 0

// 环形频谱：20 根径向谱条围绕中心图标，随低频能量起伏
const draw = () => {
  raf = requestAnimationFrame(draw)
  const cv = canvasRef.value
  if (!cv || !analyser) return
  const dpr = window.devicePixelRatio || 1
  const size = 40
  if (cv.width !== size * dpr) {
    cv.width = size * dpr
    cv.height = size * dpr
  }
  const g = cv.getContext('2d')
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, size, size)
  analyser.getByteFrequencyData(freq)
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#a6532f'
  g.strokeStyle = brand
  g.lineWidth = 1.6
  g.lineCap = 'round'
  const bars = 20
  const cx = size / 2
  const cy = size / 2
  const r0 = 12
  for (let i = 0; i < bars; i++) {
    const v = freq[i + 2] / 255
    const a = (i / bars) * Math.PI * 2 - Math.PI / 2
    const len = 1.5 + v * 6
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
    g.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len))
    g.stroke()
  }
}

const startLoop = () => {
  cancelAnimationFrame(raf)
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) raf = requestAnimationFrame(draw)
}
const stopLoop = () => {
  cancelAnimationFrame(raf)
  raf = 0
  const cv = canvasRef.value
  if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height)
}

// 默认静音，用户点击后才播放（规避浏览器自动播放拦截）
const toggle = async () => {
  ensureAudio()
  if (playing.value) {
    audio.pause()
    playing.value = false
    stopLoop()
    return
  }
  try {
    if (ctx && ctx.state === 'suspended') await ctx.resume()
    await audio.play()
    playing.value = true
    startLoop()
  } catch {
    /* 播放被拦截时保持静默态 */
  }
}

onMounted(() => {
  // 单例已在其他页面开播：恢复本页可视化
  if (playing.value) startLoop()
})
onBeforeUnmount(stopLoop)
</script>

<template>
  <div class="music-toggle" :class="{ playing }" title="背景音乐开关" @click="toggle">
    <canvas ref="canvasRef" class="viz" width="40" height="40" />
    <van-icon :name="playing ? 'pause-circle-o' : 'music-o'" size="20" />
  </div>
</template>

<style scoped>
.music-toggle {
  position: fixed;
  right: 12px;
  bottom: calc(90px + env(safe-area-inset-bottom));
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--surface-glass);
  border: 1px solid var(--border-2);
  box-shadow: var(--shadow-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  cursor: pointer;
  z-index: 99;
  transition: box-shadow var(--duration-base) ease, color var(--duration-base) ease,
    border-color var(--duration-base) ease;
}
.music-toggle:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.music-toggle.playing {
  color: var(--accent);
  border-color: var(--accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 22%, transparent), var(--shadow-sm);
}
.music-toggle .van-icon {
  position: relative;
}
.viz {
  position: absolute;
  inset: 0;
  width: 40px;
  height: 40px;
  pointer-events: none;
}
@media (min-width: 768px) {
  .music-toggle {
    right: max(12px, calc((100vw - var(--container-max)) / 2 + 12px));
  }
}
</style>
