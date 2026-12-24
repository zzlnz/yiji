// 保存/恢复页面滚动位置（用于内部滚动容器，如分类页右侧列表）
// 路由切换时组件会卸载重建，用模块级 Map 跨实例暂存；take 后即删除，仅恢复一次。
const map = new Map()

export function saveScrollPos(key, top) {
  map.set(key, top)
}

export function takeScrollPos(key) {
  const v = map.get(key)
  map.delete(key)
  return v
}
