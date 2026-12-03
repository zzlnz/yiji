<script setup>
import { computed, ref, watch } from 'vue'
import { getProductFilters } from '@/api/shop'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  filters: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue', 'apply', 'reset'])

const show = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const options = ref({ categories: [], brands: [] })
const loaded = ref(false)

const draft = ref(newDraft())

function newDraft() {
  return {
    categoryIds: [...(props.filters.categoryIds || [])],
    brands: [...(props.filters.brands || [])],
    priceMin: props.filters.priceMin || '',
    priceMax: props.filters.priceMax || '',
    inStock: !!props.filters.inStock
  }
}

// 按一级分组展示分类
const groups = computed(() => {
  const tops = options.value.categories.filter(c => !c.parent_id)
  const subsByParent = {}
  options.value.categories.forEach(c => {
    if (c.parent_id) { (subsByParent[c.parent_id] ||= []).push(c) }
  })
  return tops.map(t => ({ ...t, children: subsByParent[t.id] || [] }))
})

const toggle = (arr, val) => {
  const i = arr.indexOf(val)
  if (i >= 0) arr.splice(i, 1)
  else arr.push(val)
}

const PRICE_BANDS = [
  { label: '¥300 以下', min: '', max: 300 },
  { label: '¥300-600', min: 300, max: 600 },
  { label: '¥600-1000', min: 600, max: 1000 },
  { label: '¥1000 以上', min: 1000, max: '' }
]
const bandActive = b => String(draft.value.priceMin) === String(b.min) && String(draft.value.priceMax) === String(b.max)
const applyBand = b => { draft.value.priceMin = b.min; draft.value.priceMax = b.max }

const hasDraft = computed(() =>
  draft.value.categoryIds.length || draft.value.brands.length ||
  draft.value.priceMin !== '' || draft.value.priceMax !== '' || draft.value.inStock
)

const onReset = () => {
  draft.value = { categoryIds: [], brands: [], priceMin: '', priceMax: '', inStock: false }
  emit('reset')
  show.value = false
}
const onApply = () => {
  emit('apply', { ...draft.value })
  show.value = false
}

watch(() => props.modelValue, v => {
  if (v) {
    draft.value = newDraft()
    if (!loaded.value) {
      loaded.value = true
      getProductFilters().then(d => { options.value = d }).catch(() => {})
    }
  }
})
</script>

<template>
  <van-popup v-model:show="show" position="bottom" round :style="{ height: '78%' }" closeable>
    <div class="filter">
      <div class="filter-scroll">
        <section class="block">
          <div class="block-title">分类</div>
          <div v-for="g in groups" :key="g.id" class="cat-group">
            <div class="cat-top">{{ g.name }}</div>
            <div class="chips">
              <span
                v-for="c in g.children" :key="c.id" class="chip"
                :class="{ on: draft.categoryIds.includes(c.id) }"
                @click="toggle(draft.categoryIds, c.id)"
              >{{ c.name }}</span>
            </div>
          </div>
        </section>

        <section class="block">
          <div class="block-title">品牌</div>
          <div class="chips">
            <span
              v-for="b in options.brands" :key="b" class="chip"
              :class="{ on: draft.brands.includes(b) }"
              @click="toggle(draft.brands, b)"
            >{{ b }}</span>
          </div>
        </section>

        <section class="block">
          <div class="block-title">价格区间</div>
          <div class="chips">
            <span v-for="b in PRICE_BANDS" :key="b.label" class="chip" :class="{ on: bandActive(b) }" @click="applyBand(b)">{{ b.label }}</span>
          </div>
          <div class="price-inputs">
            <van-field v-model="draft.priceMin" type="number" placeholder="最低价" class="price-field" />
            <span class="sep">—</span>
            <van-field v-model="draft.priceMax" type="number" placeholder="最高价" class="price-field" />
          </div>
        </section>

        <section class="block in-stock">
          <span>仅看有货</span>
          <van-switch v-model="draft.inStock" size="18px" />
        </section>
      </div>

      <div class="footer">
        <van-button block plain @click="onReset">重置</van-button>
        <van-button block type="primary" @click="onApply">确定{{ hasDraft ? '' : '' }}</van-button>
      </div>
    </div>
  </van-popup>
</template>

<style scoped>
.filter { display: flex; flex-direction: column; height: 100%; }
.filter-scroll { flex: 1; overflow-y: auto; padding: 6px 14px 90px; }
.block { margin-top: 14px; }
.block-title { font-size: 14px; font-weight: 600; margin-bottom: 10px; }
.cat-group { margin-bottom: 10px; }
.cat-top { font-size: 12px; color: var(--text-3); margin: 6px 0; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { padding: 5px 12px; background: var(--fill-1); border-radius: var(--radius-round); font-size: 12px; color: var(--text-2); cursor: pointer; border: 1px solid transparent; }
.chip.on { color: var(--brand); background: var(--brand-soft); border-color: var(--brand); }
.price-inputs { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
.price-field { flex: 1; background: var(--fill-1); border-radius: var(--radius-sm); }
.sep { color: var(--text-4); }
.in-stock { display: flex; justify-content: space-between; align-items: center; }
.footer { position: absolute; left: 0; right: 0; bottom: 0; display: flex; gap: 10px; padding: 10px 14px calc(10px + env(safe-area-inset-bottom)); background: var(--surface); border-top: 1px solid var(--fill-2); }
.footer .van-button { flex: 1; }
</style>
