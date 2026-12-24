// 密码强度评估：返回等级 1-3 与展示元信息
export function passwordStrength(pwd) {
  if (!pwd) return { level: 0, label: '', percent: 0, color: '' }
  let score = 0
  if (pwd.length >= 6) score++
  if (pwd.length >= 10) score++
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++
  if (/\d/.test(pwd)) score++
  if (/[^A-Za-z0-9]/.test(pwd)) score++
  const level = score <= 1 ? 1 : score <= 3 ? 2 : 3
  const map = {
    1: { label: '弱', color: '#ee0a24', percent: 33 },
    2: { label: '中', color: '#ff976a', percent: 66 },
    3: { label: '强', color: '#07c160', percent: 100 }
  }
  return { level, ...map[level] }
}

// 密码复杂度提示文案
export const PASSWORD_TIP = '建议 6-20 位，包含字母与数字，可加特殊符号更安全'
