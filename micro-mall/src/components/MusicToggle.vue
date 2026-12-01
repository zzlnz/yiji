<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const playing = ref(false)
let audio = null

onMounted(() => {
  audio = new Audio('/audio/bgm.wav')
  audio.loop = true
  audio.volume = 0.4
})

// 默认静音，用户点击后才播放（规避浏览器自动播放拦截）
const toggle = () => {
  if (!audio) return
  if (playing.value) {
    audio.pause()
    playing.value = false
  } else {
    audio.play().then(() => { playing.value = true }).catch(() => {})
  }
}

onBeforeUnmount(() => {
  audio?.pause()
  audio = null
})
</script>

<template>
  <div class="music-toggle" :class="{ playing }" title="背景音乐开关" @click="toggle">
    <van-icon :name="playing ? 'pause-circle-o' : 'music-o'" size="20" />
  </div>
</template>

<style scoped>
.music-toggle {
  position: fixed;
  right: 12px;
  bottom: 90px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ee0a24;
  cursor: pointer;
  z-index: 99;
}
.music-toggle.playing {
  animation: spin 3s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
