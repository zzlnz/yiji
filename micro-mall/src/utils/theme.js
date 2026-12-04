import { ref } from 'vue'

// 主题皮肤：只保留 A 静页的暖调家族 —— 暖纸（light）/ 暖墨夜读（dark）/ 跟随系统
// 旧版本保存的 festival / ocean / forest / minimal 会自然回落到「跟随系统」
const KEY = 'mall-theme'
export const THEME_LABELS = {
  light: '暖纸',
  dark: '暖墨',
  system: '跟随系统'
}

// 主题缩略色（主题切换页用）
export const THEME_SWATCHES = {
  light: { primary: '#a6532f', bg: '#f7f5f1', text: '#1a1815' },
  dark: { primary: '#cf8a63', bg: '#17150f', text: '#f2efe9' },
  system: { primary: '#a6532f', bg: '#f7f5f1', text: '#1a1815' }
}

const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null

const saved = localStorage.getItem(KEY)
// 用户选择的偏好（可能为 system）
export const theme = ref(THEME_LABELS[saved] ? saved : 'system')
// 当前实际生效的主题（system 解析后的 light / dark）
export const effectiveTheme = ref('light')

// 解析实际生效主题并写入 DOM（system → 跟随系统深浅色）
const applyEffective = () => {
  const effective = theme.value === 'system' ? (mq && mq.matches ? 'dark' : 'light') : theme.value
  effectiveTheme.value = effective
  document.documentElement.dataset.theme = effective
}

export const applyTheme = t => {
  if (!THEME_LABELS[t]) return
  theme.value = t
  localStorage.setItem(KEY, t)
  applyEffective()
}

// 系统外观变化时，仅当用户选择「跟随系统」才同步切换
if (mq) {
  const handler = () => {
    if (theme.value === 'system') applyEffective()
  }
  if (mq.addEventListener) mq.addEventListener('change', handler)
  else if (mq.addListener) mq.addListener(handler)
}

applyEffective()
