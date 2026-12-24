/**
 * 可撤销操作的轻量 Snackbar（文档 2.5.2）
 * 乐观执行删除后弹出底部提示条，倒计时内点击「撤销」可回滚，超时自动消失。
 * 不依赖 UI 库，直接操作 DOM，关闭时清理。
 */

let current = null

export function showUndoToast({ message = '已删除', undoText = '撤销', onUndo, duration = 3500 }) {
  // 已有提示条先关闭
  if (current) current.close()

  const bar = document.createElement('div')
  bar.className = 'undo-toast'
  bar.innerHTML = `<span class="undo-msg"></span><button class="undo-btn" type="button"></button>`
  bar.querySelector('.undo-msg').textContent = message
  const btn = bar.querySelector('.undo-btn')
  btn.textContent = undoText
  document.body.appendChild(bar)

  // 触发入场动画
  requestAnimationFrame(() => bar.classList.add('show'))

  let timer = null
  let undone = false

  const close = () => {
    if (timer) clearTimeout(timer)
    bar.classList.remove('show')
    setTimeout(() => bar.remove(), 220)
    if (current === instance) current = null
  }
  const instance = { close }
  current = instance

  btn.addEventListener('click', () => {
    undone = true
    close()
    if (typeof onUndo === 'function') onUndo()
  })

  timer = setTimeout(() => {
    if (!undone) close()
  }, duration)

  return instance
}

export function closeUndoToast() {
  if (current) current.close()
}
