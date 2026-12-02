import { ref } from 'vue'

// 主题皮肤：light 经典浅色 / dark 深色模式 / system 跟随系统 / festival 新春限定
//              ocean 海洋蓝 / forest 森林绿 / minimal 极简灰
// 模块加载即应用持久化主题，避免首屏闪烁
const KEY = 'mall-theme'
export const THEME_LABELS = {
  light: '经典浅色', dark: '深色模式', system: '跟随系统', festival: '新春限定',
  ocean: '海洋蓝', forest: '森林绿', minimal: '极简灰'
}

// 主题缩略色（主题切换页用）
export const THEME_SWATCHES = {
  light:   { primary: '#ee0a24', bg: '#ffffff', text: '#171717' },
  dark:    { primary: '#ff4d5e', bg: '#1c1c1e', text: '#f2f2f7' },
  festival:{ primary: '#c8102e', bg: '#fffdf7', text: '#2b2118' },
  ocean:   { primary: '#1989fa', bg: '#ffffff', text: '#0f1d2d' },
  forest:  { primary: '#07c160', bg: '#ffffff', text: '#0d2818' },
  minimal: { primary: '#323233', bg: '#ffffff', text: '#171717' }
}

const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null

const saved = localStorage.getItem(KEY)
// 用户选择的偏好（可能为 system）
export const theme = ref(THEME_LABELS[saved] ? saved : 'system')

// 解析实际生效主题并写入 DOM（system → 跟随系统深浅色，其他主题原样应用）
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
