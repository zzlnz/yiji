<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

defineProps({ inline: { type: Boolean, default: false } })

/* 模块级单例：路由切换音乐不断播，播放状态跨页面共享 */
let audio = null
let ctx = null
let analyser = null
let freq = null
const playing = ref(false)

const ensureAudio = () => {
  if (!audio) {
    audio = new Audio('/audio/cloud-dance.mp3')
    audio.loop = true
    audio.volume = 0.6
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

// 环形频谱：30 根径向谱条围绕中心图标，随低频能量起伏
const draw = () => {
  raf = requestAnimationFrame(draw)
  const cv = canvasRef.value
  if (!cv || !analyser) return
  const dpr = window.devicePixelRatio || 1
  // 浮层 40px、页头内联 32px：绘制尺寸必须跟随当前容器，否则频谱环会偏到右下
  const size = cv.clientWidth || 40
  const px = Math.round(size * dpr)
  if (cv.width !== px || cv.height !== px) {
    cv.width = px
    cv.height = px
  }
  const g = cv.getContext('2d')
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, size, size)
  analyser.getByteFrequencyData(freq)
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#a6532f'
  const scale = size / 35

  const t = performance.now() / 1000
  g.strokeStyle = brand
  g.lineWidth = 1 * scale
  g.lineCap = 'round'
  const bars = 30
  const cx = size / 2
  const cy = size / 2
  const r0 = 12 * scale
  for (let i = 0; i < bars; i++) {
    // 保留音频能量，同时叠加轻微呼吸感，避免安静段落看起来像静止图标
    const idle = 0.26 + 0.18 * Math.sin(t * 4 + i * 0.75)
    const v = Math.max(freq[i + 2] / 255, idle)
    const a = (i / bars) * Math.PI * 2 - Math.PI / 2
    const len = (1.4 + v * 5.4) * scale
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
  playing.value = true
  startLoop()
  try {
    if (ctx && ctx.state === 'suspended') await ctx.resume()
    await audio.play()
  } catch {
    playing.value = false
    stopLoop()
  }
}

onMounted(() => {
  // 单例已在其他页面开播：恢复本页可视化
  if (playing.value) startLoop()
})
onBeforeUnmount(stopLoop)
</script>

<template>
  <div class="music-toggle" :class="{ playing, inline }" title="背景音乐开关" @click="toggle">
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
.music-toggle.playing .van-icon {
  animation: musicBeat 1.2s ease-in-out infinite;
}
@keyframes musicBeat {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}
.viz {
  position: absolute;
  inset: 0;
  width: 40px;
  height: 40px;
  pointer-events: none;
}
/* 内联在顶部导航里：32px 细线图标，无浮层 */
.music-toggle.inline {
  position: relative;
  right: auto;
  bottom: auto;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}
.music-toggle.inline.playing {
  box-shadow: none;
  color: var(--accent);
}
.music-toggle.inline .viz {
  width: 32px;
  height: 32px;
}
@media (prefers-reduced-motion: reduce) {
  .music-toggle.playing .van-icon { animation: none; }
}
@media (min-width: 768px) {
  .music-toggle:not(.inline) {
    right: max(12px, calc((100vw - var(--container-max)) / 2 + 12px));
  }
}
</style>
