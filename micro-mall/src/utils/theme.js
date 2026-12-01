import { ref } from 'vue'

// 主题皮肤：light 经典浅色 / dark 深色模式 / festival 新春限定
// 模块加载即应用持久化主题，避免首屏闪烁
const KEY = 'mall-theme'
export const THEME_LABELS = { light: '经典浅色', dark: '深色模式', festival: '新春限定' }

const saved = localStorage.getItem(KEY)
export const theme = ref(THEME_LABELS[saved] ? saved : 'light')

export const applyTheme = t => {
  theme.value = t
  localStorage.setItem(KEY, t)
  document.documentElement.dataset.theme = t
}

document.documentElement.dataset.theme = theme.value
