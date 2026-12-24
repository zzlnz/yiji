<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import SectionHead from './SectionHead.vue'
import PriceTag from './PriceTag.vue'
import EditorialIcon from './EditorialIcon.vue'
import { splitName } from '@/constants/fashion'

const props = defineProps({
  product: { type: Object, required: true },
  index: { type: String, default: '03' }
})
const router = useRouter()

const parts = computed(() => splitName(props.product.name))

// 从 description / rich_detail 里取真实面料与版型，不编造参数
const specs = computed(() => {
  const desc = String(props.product.description || '')
  const [main = '', afterDot = ''] = desc.split('。')
  const [fabric = '', fit = ''] = main.split('·').map(s => s.trim())
  return [
    { label: '面料', value: fabric || '见详情' },
    { label: '版型', value: fit || parts.value.base },
    { label: '品牌', value: props.product.brand || afterDot.trim() || '—' }
  ]
})

const go = () => router.push(`/product/${props.product.id}`)
</script>

<template>
  <section class="feature ed-section">
    <div class="editorial-container">
      <SectionHead :index="index" en="PIECE OF THE ISSUE" title="本期单品" link-text="查看单品" @link="go" />

      <div class="feature__grid">
        <div class="feature__media" @click="go">
          <img :src="product.image" :alt="product.name" loading="lazy" decoding="async" />
          <span class="feature__tag">ISSUE SELECT</span>
        </div>

        <div class="feature__body">
          <div v-if="product.brand" class="feature__brand">{{ product.brand }}</div>
          <h3 class="feature__name font-display">{{ parts.base }}</h3>
          <p v-if="parts.color" class="feature__color">{{ parts.color }} · 当季主色</p>

          <dl class="feature__specs">
            <div v-for="s in specs" :key="s.label" class="feature__spec">
              <dt>{{ s.label }}</dt>
              <dd>{{ s.value }}</dd>
            </div>
          </dl>

          <div class="feature__buy">
            <PriceTag :value="product.price" :original="product.original_price" size="lg" />
            <button class="feature__cta" type="button" @click="go">
              <span>查看单品</span>
              <EditorialIcon name="arrow-right" :size="15" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.feature__grid {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.feature__media {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  background: var(--fill-2);
  cursor: pointer;
}
.feature__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 1s var(--ease-out);
}
.feature__media:hover img {
  transform: scale(1.03);
}
.feature__tag {
  position: absolute;
  top: 12px;
  left: 12px;
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.16em;
  color: var(--text-2);
}
.feature__brand {
  font-family: var(--font-serif);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--text-3);
}
.feature__name {
  margin: 12px 0 0;
  font-size: 28px;
  line-height: 1.25;
  letter-spacing: -0.01em;
  color: var(--text-1);
}
.feature__color {
  margin: 8px 0 0;
  font-size: 11px;
  color: var(--text-4);
  letter-spacing: 0.04em;
}
.feature__specs {
  margin: 24px 0 0;
  border-top: 1px solid var(--border-1);
}
.feature__spec {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 0;
  border-bottom: 1px solid var(--border-1);
}
.feature__spec dt {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--text-4);
}
.feature__spec dd {
  margin: 0;
  font-size: 12px;
  color: var(--text-2);
  text-align: right;
}
.feature__buy {
  margin-top: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.feature__cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 0 5px;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border-2);
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--text-1);
  cursor: pointer;
}
.feature__cta:hover {
  color: var(--accent);
  border-color: var(--accent);
}
@media (min-width: 768px) {
  .feature__grid {
    display: grid;
    grid-template-columns: 1.05fr 0.95fr;
    gap: 40px;
    align-items: center;
  }
  .feature__media {
    aspect-ratio: 4 / 5;
  }
  .feature__name {
    font-size: 32px;
  }
  .feature__specs {
    margin-top: 32px;
  }
}

@media (min-width: 1100px) {
  .feature__grid {
    grid-template-columns: 7fr 5fr;
    gap: 56px;
  }
  .feature__name {
    font-size: 40px;
  }
}
</style>
