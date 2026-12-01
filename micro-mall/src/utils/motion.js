import { ref, nextTick } from 'vue'

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/* ===== 共享元素转场：商品卡片图 → 详情页主图（View Transitions API，不支持时降级为普通跳转） ===== */
// 转场进行中置 true：ShopLayout 据此关闭 CSS 页面过渡，避免与浏览器快照动画叠加
export const vtActive = ref(false)

export function pushWithSharedElement(router, to, imgEl) {
  if (!document.startViewTransition || !imgEl || reduceMotion() || vtActive.value) {
    router.push(to)
    return
  }
  vtActive.value = true
  imgEl.style.viewTransitionName = 'product-hero'
  const done = () => {
    vtActive.value = false
    imgEl.style.viewTransitionName = ''
  }
  const transition = document.startViewTransition(async () => {
    await router.push(to)
    await nextTick()
  })
  transition.finished.then(done, done)
}

/* ===== 加购抛物线飞入 + 购物车角标弹跳 ===== */
// 目标优先取详情页底部操作栏购物车，其次底部 tabbar 购物车
function cartTarget() {
  const inBar = document.querySelector('.van-action-bar .van-icon-cart-o')
  if (inBar) return inBar.closest('.van-action-bar-icon')
  const inTab = document.querySelector('.van-tabbar .van-icon-cart-o')
  return inTab ? inTab.closest('.van-tabbar-item') : null
}

function popCart(target) {
  if (!target) return
  target.classList.remove('cart-pop')
  void target.offsetWidth // 强制回流，允许连续加购重复触发
  target.classList.add('cart-pop')
  setTimeout(() => target.classList.remove('cart-pop'), 500)
}

/**
 * 从 sourceRect（加购瞬间源图位置）抛物线飞入购物车图标
 * 外层元素水平匀速、内层元素垂直先减速上升再加速下落，合成抛物线
 */
export function flyToCart(sourceRect, imageUrl) {
  const target = cartTarget()
  if (!sourceRect || !sourceRect.width || !target || reduceMotion() || !Element.prototype.animate) {
    popCart(target)
    return
  }
  const r1 = target.getBoundingClientRect()
  const size = 48
  const x0 = sourceRect.left + sourceRect.width / 2 - size / 2
  const y0 = sourceRect.top + sourceRect.height / 2 - size / 2
  const dx = r1.left + r1.width / 2 - (x0 + size / 2)
  const dy = r1.top + r1.height / 2 - (y0 + size / 2)
  const peak = Math.min(0, dy) - 70 // 弧线顶点：至少高于起点 70px

  const outer = document.createElement('div')
  outer.style.cssText = `position:fixed;left:${x0}px;top:${y0}px;z-index:3000;pointer-events:none;`
  const inner = document.createElement('div')
  inner.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;box-shadow:var(--shadow-md);`
  const img = document.createElement('img')
  img.src = imageUrl
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;'
  inner.appendChild(img)
  outer.appendChild(inner)
  document.body.appendChild(outer)

  const duration = 620
  const flyX = outer.animate(
    [{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }],
    { duration, easing: 'linear', fill: 'forwards' }
  )
  inner.animate(
    [
      { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0, easing: 'cubic-bezier(0.3, 0.6, 0.6, 1)' },
      { transform: `translateY(${peak}px) scale(0.85)`, opacity: 1, offset: 0.45, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: `translateY(${dy}px) scale(0.25)`, opacity: 0.6, offset: 1 }
    ],
    { duration, fill: 'forwards' }
  )
  flyX.onfinish = () => {
    outer.remove()
    popCart(target)
  }
}
