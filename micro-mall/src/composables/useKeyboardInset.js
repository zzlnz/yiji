import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * 软键盘弹起时，visualViewport 会比布局视口矮。
 * 把差值暴露给聊天输入区，让输入条跟着键盘上移，而不是被键盘盖住或悬在半空。
 */
export function useKeyboardInset(threshold = 120) {
  const inset = ref(0)
  let viewport = null

  const sync = () => {
    const vv = window.visualViewport
    const active = document.activeElement
    const typing = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable ||
      active.closest?.('[data-keyboard-region]')
    )
    if (!vv || !typing) {
      inset.value = 0
      return
    }
    const value = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
    inset.value = value > threshold ? value : 0
  }

  onMounted(() => {
    viewport = window.visualViewport
    sync()
    viewport?.addEventListener('resize', sync)
    viewport?.addEventListener('scroll', sync)
    document.addEventListener('focusin', sync)
    document.addEventListener('focusout', sync)
    window.addEventListener('orientationchange', sync)
  })

  onBeforeUnmount(() => {
    viewport?.removeEventListener('resize', sync)
    viewport?.removeEventListener('scroll', sync)
    document.removeEventListener('focusin', sync)
    document.removeEventListener('focusout', sync)
    window.removeEventListener('orientationchange', sync)
  })

  return inset
}
