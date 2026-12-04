// GSAP 动效工具：首页入场编排 + 滚动驱动揭示。只用 transform/opacity，移动端 60fps。
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * 入场编排：目标元素依次 rise（≤1.2s）。返回 timeline，可 .progress(1) 跳过。
 * @param {Element[]} els 依次入场的元素
 */
export function entrance(els) {
  const targets = els.filter(Boolean)
  if (reduce() || !targets.length) {
    targets.forEach(el => { el.style.opacity = 1; el.style.transform = 'none' })
    return null
  }
  gsap.set(targets, { opacity: 0, y: 20 })
  return gsap.to(targets, {
    opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.12, overwrite: 'auto'
  })
}

/**
 * 滚动揭示：用 IntersectionObserver 保证快速滚动 / 深链定位也能触发。
 * 只用 transform/opacity，移动端 60fps。
 */
const revealObservers = new Set()

export function scrollReveal(selector = '[data-reveal]', scope = document) {
  const els = [...scope.querySelectorAll(selector)].filter(el => !el.dataset.revealBound)
  if (!els.length) return
  if (reduce()) {
    els.forEach(el => { el.style.opacity = 1; el.style.transform = 'none'; el.dataset.revealBound = '1' })
    return
  }
  els.forEach(el => {
    el.dataset.revealBound = '1'
    gsap.set(el, { opacity: 0, y: 28 })
  })
  const io = new IntersectionObserver(entries => {
    const show = entries.filter(e => e.isIntersecting).map(e => e.target)
    if (!show.length) return
    gsap.to(show, {
      opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08, overwrite: 'auto'
    })
    show.forEach(el => io.unobserve(el))
  }, { threshold: 0.01, rootMargin: '0px 0px -8% 0px' })
  els.forEach(el => io.observe(el))
  revealObservers.add(io)
}

// 清理某作用域内的 ScrollTrigger（页面卸载时调用，避免泄漏）
export function killScrollTriggers(scope = document) {
  ScrollTrigger.getAll().forEach(st => {
    if (scope.contains(st.trigger)) st.kill()
  })
  revealObservers.forEach(io => io.disconnect())
  revealObservers.clear()
}

export { gsap, ScrollTrigger }