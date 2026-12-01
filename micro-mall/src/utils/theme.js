import { ref } from 'vue'

// 主题皮肤：light 经典浅色 / dark 深色模式 / system 跟随系统 / festival 新春限定
// 模块加载即应用持久化主题，避免首屏闪烁
const KEY = 'mall-theme'
export const THEME_LABELS = { light: '经典浅色', dark: '深色模式', system: '跟随系统', festival: '新春限定' }

const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null

const saved = localStorage.getItem(KEY)
// 用户选择的偏好（可能为 system）
export const theme = ref(THEME_LABELS[saved] ? saved : 'system')

// 解析实际生效主题并写入 DOM（system → 跟随系统深浅色）
const applyEffective = () => {
  const effective = theme.value === 'system' ? (mq && mq.matches ? 'dark' : 'light') : theme.value
  document.documentElement.dataset.theme = effective
}

export const applyTheme = t => {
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
