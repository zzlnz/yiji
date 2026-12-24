import { ref } from 'vue'

// 顶层页面转场方向：根据路由历史栈判断前进 / 后退
export const transitionName = ref('page-forward')
const stack = []

export function trackRouteDirection(to, from) {
  if (!from || !from.name) {
    // 首次进入或刷新：默认前进
    stack.length = 0
    stack.push(to.fullPath)
    transitionName.value = 'page-forward'
    return
  }
  const idx = stack.indexOf(to.fullPath)
  if (idx !== -1 && idx === stack.length - 2) {
    // 返回上一页
    stack.length = idx + 1
    transitionName.value = 'page-back'
  } else {
    stack.push(to.fullPath)
    transitionName.value = 'page-forward'
  }
  if (stack.length > 40) stack.splice(0, stack.length - 40)
}
