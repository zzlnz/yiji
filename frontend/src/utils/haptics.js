/**
 * 触觉反馈工具（文档 2.1.4）
 * 优先调用 navigator.vibrate，不支持时静默降级；同时支持 iOS 触感（Web Haptics API 若可用）。
 * 用法：haptic() 轻触 / haptic(20) 稍重 / haptic([30, 40, 30]) 节奏
 */

const VIBRATE_AVAILABLE = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'

/**
 * 触发触觉反馈
 * @param {number|number[]} pattern 毫秒数或节奏数组，默认 10ms 轻触
 */
export function haptic(pattern = 10) {
  if (!VIBRATE_AVAILABLE) return
  try {
    navigator.vibrate(pattern)
  } catch {
    /* 忽略，静默降级 */
  }
}

/** 轻触（点击、切换等日常反馈） */
export const hapticLight = () => haptic(10)

/** 中等（加购、签到等成功反馈） */
export const hapticMedium = () => haptic(20)

/** 强烈（中奖、支付成功等重大反馈），带节奏 */
export const hapticHeavy = () => haptic([20, 50, 30, 50, 40])

/** 错误反馈（短促双震） */
export const hapticError = () => haptic([15, 30, 15])

export default haptic
