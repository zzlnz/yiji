<script setup>
import { computed } from 'vue'

const props = defineProps({
  type: { type: String, default: 'empty' }, // empty | error
  scene: { type: String, default: 'default' },
  description: { type: String, default: '' },
  text: { type: String, default: '' },
  actionText: { type: String, default: '' }
})
defineEmits(['action'])

// 各场景的轻量插画（内联 SVG，使用主题变量）
const sceneSvg = {
  default: `<ellipse cx="60" cy="100" rx="34" ry="6" fill="var(--fill-2)"/>
<path d="M30 52l30-14 30 14v34l-30 14-30-14z" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round"/>
<path d="M30 52l30 14 30-14M60 66v34" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round"/>
<path d="M22 40l8 8M98 40l-8 8M60 20v10" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" opacity="0.55"/>`,
  cart: `<ellipse cx="60" cy="100" rx="34" ry="6" fill="var(--fill-2)"/>
<path d="M34 40h60l-8 40H42z" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round"/>
<path d="M46 40l-8-20H22" stroke="var(--text-5)" stroke-width="3" stroke-linecap="round" fill="none"/>
<circle cx="50" cy="88" r="5" fill="var(--brand)"/><circle cx="78" cy="88" r="5" fill="var(--brand)"/>`,
  orders: `<ellipse cx="60" cy="102" rx="32" ry="5" fill="var(--fill-2)"/>
<rect x="34" y="24" width="52" height="70" rx="6" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3"/>
<path d="M44 42h32M44 56h32M44 70h20" stroke="var(--text-5)" stroke-width="3" stroke-linecap="round"/>
<path d="M64 78l8 8 14-16" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  favorites: `<ellipse cx="60" cy="100" rx="32" ry="5" fill="var(--fill-2)"/>
<path d="M60 84l-22-13a20 20 0 1 1 22-27 20 20 0 1 1 22 27z" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round"/>
<path d="M60 72l-10-6a9 9 0 1 1 10-12 9 9 0 1 1 10 12z" fill="var(--brand)" opacity="0.85"/>`,
  search: `<ellipse cx="60" cy="100" rx="32" ry="5" fill="var(--fill-2)"/>
<circle cx="54" cy="54" r="22" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3"/>
<path d="M70 70l20 20" stroke="var(--brand)" stroke-width="5" stroke-linecap="round"/>
<circle cx="54" cy="54" r="8" fill="none" stroke="var(--brand)" stroke-width="3"/>`,
  coupons: `<ellipse cx="60" cy="100" rx="34" ry="5" fill="var(--fill-2)"/>
<path d="M26 44h60v34H26z" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3"/>
<path d="M26 44c6 0 6 10 0 10s-6 24 0 24" fill="none" stroke="var(--text-5)" stroke-width="3"/>
<path d="M86 44c-6 0-6 10 0 10s6 24 0 24" fill="none" stroke="var(--text-5)" stroke-width="3"/>
<path d="M52 52l12 6-12 6z" fill="var(--brand)"/>`,
  history: `<ellipse cx="60" cy="100" rx="32" ry="5" fill="var(--fill-2)"/>
<circle cx="60" cy="58" r="26" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3"/>
<path d="M60 44v14l10 6" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" fill="none"/>
<path d="M38 30l-6 6M82 30l6 6" stroke="var(--text-5)" stroke-width="3" stroke-linecap="round"/>`,
  aftersales: `<ellipse cx="60" cy="100" rx="32" ry="5" fill="var(--fill-2)"/>
<path d="M40 58a22 22 0 1 1 6 16" fill="none" stroke="var(--text-5)" stroke-width="3" stroke-linecap="round"/>
<path d="M40 44v18h18" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<path d="M80 74l-8-8 8-8" stroke="var(--text-5)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  article: `<ellipse cx="60" cy="102" rx="32" ry="5" fill="var(--fill-2)"/>
<rect x="32" y="22" width="56" height="74" rx="5" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3"/>
<path d="M44 38h32M44 50h32M44 62h22M44 74h28" stroke="var(--text-5)" stroke-width="3" stroke-linecap="round"/>
<path d="M78 30l6 6-6 6" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  topic: `<ellipse cx="60" cy="100" rx="34" ry="6" fill="var(--fill-2)"/>
<path d="M60 24l10 24 24 8-18 16 6 24-22-12-22 12 6-24-18-16 24-8z" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round"/>
<circle cx="60" cy="64" r="9" fill="var(--brand)"/>`,
  product: `<ellipse cx="60" cy="100" rx="34" ry="6" fill="var(--fill-2)"/>
<path d="M40 36h44l8 10-30 34L32 46z" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round"/>
<path d="M40 36l-8 10 30 34 8-10" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round"/>
<circle cx="58" cy="50" r="5" fill="var(--brand)"/>`
}

const svgMarkup = computed(() => sceneSvg[props.scene] || sceneSvg.default)

const defaultText = {
  cart: '购物车还是空的', orders: '还没有相关订单', favorites: '还没有收藏商品',
  search: '没有找到相关商品', coupons: '暂无可用优惠券', history: '暂无浏览记录',
  aftersales: '暂无售后记录', article: '暂无资讯', topic: '暂无专题活动',
  product: '暂无商品', default: '这里空空如也'
}
const descText = computed(() => props.text || props.description || (props.type === 'error' ? '加载失败，请检查网络后重试' : (defaultText[props.scene] || defaultText.default)))
</script>

<template>
  <div class="page-state">
    <svg v-if="type === 'error'" class="illus" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <ellipse cx="60" cy="100" rx="30" ry="5" fill="var(--fill-2)" />
      <circle cx="60" cy="56" r="30" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3" />
      <path d="M60 40v20" stroke="var(--brand)" stroke-width="5" stroke-linecap="round" />
      <circle cx="60" cy="70" r="3.5" fill="var(--brand)" />
      <path d="M22 30l6 6M98 30l-6 6M60 12v8" stroke="var(--text-5)" stroke-width="3" stroke-linecap="round" />
    </svg>
    <svg v-else class="illus" viewBox="0 0 120 120" fill="none" aria-hidden="true" v-html="svgMarkup" />
    <p class="desc">{{ descText }}</p>
    <van-button
      v-if="actionText"
      round
      size="small"
      :type="type === 'error' ? 'danger' : 'default'"
      :plain="type !== 'error'"
      @click="$emit('action')"
    >
      {{ actionText }}
    </van-button>
  </div>
</template>

<style scoped>
.page-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 24px;
  animation: fade-up var(--duration-slow) var(--ease-out) both;
}
.illus { width: 120px; height: 120px; }
.desc {
  margin: 12px 0 16px;
  font-size: 13px;
  color: var(--text-4);
  text-align: center;
}
</style>
