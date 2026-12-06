<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getProductFilters } from '@/api/shop'
import EditorialIcon from '@/components/EditorialIcon.vue'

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
const optionsLoading = ref(false)
const optionsError = ref(false)
const loaded = ref(false)
const expandedId = ref(null)
const isDesktop = ref(false)
const popupPosition = ref('bottom')

let mediaQuery = null
const onMediaChange = e => { isDesktop.value = e.matches }

const blankDraft = () => ({
  categoryIds: [],
  brands: [],
  priceMin: '',
  priceMax: '',
  inStock: false
})
const draft = ref(blankDraft())

const groups = computed(() => {
  const tops = options.value.categories.filter(c => !c.parent_id)
  const subsByParent = {}
  options.value.categories.forEach(c => {
    if (c.parent_id) (subsByParent[c.parent_id] ||= []).push(c)
  })
  return tops.map(t => ({ ...t, children: subsByParent[t.id] || [] }))
})

const selectedInGroup = g => g.children.filter(c => draft.value.categoryIds.includes(c.id)).length
const totalSelected = computed(() =>
  draft.value.categoryIds.length + draft.value.brands.length +
  (draft.value.priceMin !== '' ? 1 : 0) + (draft.value.priceMax !== '' ? 1 : 0) +
  (draft.value.inStock ? 1 : 0)
)

const findExpanded = () => {
  const hit = groups.value.find(g => g.children.some(c => draft.value.categoryIds.includes(c.id)))
  return (hit || groups.value[0] || {}).id || null
}

const openDraft = () => {
  draft.value = {
    categoryIds: [...(props.filters.categoryIds || [])],
    brands: [...(props.filters.brands || [])],
    priceMin: props.filters.priceMin || '',
    priceMax: props.filters.priceMax || '',
    inStock: !!props.filters.inStock
  }
  expandedId.value = findExpanded()
  popupPosition.value = isDesktop.value ? 'right' : 'bottom'
}

const loadOptions = async ({ force = false } = {}) => {
  if (optionsLoading.value) return
  if (loaded.value && !force) return
  optionsLoading.value = true
  optionsError.value = false
  try {
    const data = await getProductFilters()
    options.value = {
      categories: data?.categories || [],
      brands: data?.brands || []
    }
    loaded.value = true
    if (expandedId.value == null) expandedId.value = findExpanded()
  } catch {
    optionsError.value = true
  } finally {
    optionsLoading.value = false
  }
}

const onOpen = async () => {
  openDraft()
  await loadOptions()
  if (expandedId.value == null) expandedId.value = findExpanded()
}

watch(() => props.modelValue, v => {
  if (v) onOpen()
})

const toggle = (arr, val) => {
  const i = arr.indexOf(val)
  if (i >= 0) arr.splice(i, 1)
  else arr.push(val)
}

const toggleGroup = id => {
  expandedId.value = expandedId.value === id ? null : id
}

const clearCategories = () => { draft.value.categoryIds = [] }
const clearBrands = () => { draft.value.brands = [] }

const PRICE_BANDS = [
  { label: '¥300 以下', min: '', max: 300 },
  { label: '¥300-600', min: 300, max: 600 },
  { label: '¥600-1000', min: 600, max: 1000 },
  { label: '¥1000 以上', min: 1000, max: '' }
]
const bandActive = b => String(draft.value.priceMin) === String(b.min) && String(draft.value.priceMax) === String(b.max)
const applyBand = b => {
  if (bandActive(b)) {
    draft.value.priceMin = ''
    draft.value.priceMax = ''
  } else {
    draft.value.priceMin = b.min
    draft.value.priceMax = b.max
  }
}

const cleanPrice = v => {
  const s = String(v ?? '').trim()
  if (s === '') return ''
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? String(Math.round(n)) : ''
}

const onApply = () => {
  const min = cleanPrice(draft.value.priceMin)
  const max = cleanPrice(draft.value.priceMax)
  let priceMin = min
  let priceMax = max
  if (min !== '' && max !== '' && Number(min) > Number(max)) {
    priceMin = max
    priceMax = min
  }
  emit('apply', {
    categoryIds: [...draft.value.categoryIds],
    brands: [...draft.value.brands],
    priceMin,
    priceMax,
    inStock: !!draft.value.inStock
  })
  show.value = false
}

const onReset = () => {
  draft.value = blankDraft()
  emit('reset')
  show.value = false
}

const popupStyle = computed(() => popupPosition.value === 'right'
  ? { width: '420px', height: '100%' }
  : { height: '84%' })

const onKeydown = e => {
  if (e.key === 'Escape' && show.value) show.value = false
}

onMounted(() => {
  mediaQuery = window.matchMedia('(min-width: 1024px)')
  isDesktop.value = mediaQuery.matches
  mediaQuery.addEventListener?.('change', onMediaChange)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener?.('change', onMediaChange)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <van-popup
    v-model:show="show"
    :position="popupPosition"
    :style="popupStyle"
    class="filter-popup"
    teleport="body"
    :close-on-click-overlay="true"
    :duration="0.28"
  >
    <div class="filter" role="dialog" aria-modal="true" aria-labelledby="filter-title">
      <header class="filter-head">
        <div class="head-copy">
          <span class="head-kicker">FILTER</span>
          <h2 id="filter-title" class="head-title">筛选</h2>
        </div>
        <button type="button" class="head-close" aria-label="关闭筛选" @click="show = false">
          <EditorialIcon name="close" :size="18" />
        </button>
      </header>

      <div class="filter-scroll">
        <section class="f-section">
          <div class="f-section-head">
            <span class="f-no">01</span>
            <h3 class="f-title">分类</h3>
            <span class="f-meta">{{ draft.categoryIds.length ? '已选 ' + draft.categoryIds.length : '可多选' }}</span>
            <button v-if="draft.categoryIds.length" type="button" class="f-clear" @click="clearCategories">清除</button>
          </div>

          <div v-if="optionsLoading" class="f-note">加载中…</div>
          <div v-else-if="optionsError" class="f-error">
            <span>分类选项加载失败</span>
            <button type="button" class="f-retry" @click="loadOptions({ force: true })">重试</button>
          </div>
          <div v-else-if="!groups.length" class="f-note">暂无可选分类</div>
          <div v-else class="cat-acc">
            <div v-for="g in groups" :key="g.id" class="cat-group" :class="{ open: expandedId === g.id }">
              <button
                type="button"
                class="cat-group-head"
                :aria-expanded="expandedId === g.id"
                @click="toggleGroup(g.id)"
              >
                <span class="cat-group-name">{{ g.name }}</span>
                <span v-if="selectedInGroup(g)" class="cat-group-count">{{ selectedInGroup(g) }}</span>
                <EditorialIcon name="chevron-down" :size="14" class="cat-chev" />
              </button>
              <div v-show="expandedId === g.id" class="cat-group-body">
                <div v-if="g.children.length" class="chip-grid">
                  <button
                    v-for="c in g.children"
                    :key="c.id"
                    type="button"
                    class="f-chip"
                    :class="{ on: draft.categoryIds.includes(c.id) }"
                    :aria-pressed="draft.categoryIds.includes(c.id)"
                    @click="toggle(draft.categoryIds, c.id)"
                  >
                    <span class="chip-label">{{ c.name }}</span>
                    <EditorialIcon
                      v-if="draft.categoryIds.includes(c.id)"
                      name="check"
                      :size="12"
                      class="chip-check"
                    />
                  </button>
                </div>
                <p v-else class="f-note">暂无子分类</p>
              </div>
            </div>
          </div>
        </section>

        <section class="f-section">
          <div class="f-section-head">
            <span class="f-no">02</span>
            <h3 class="f-title">品牌</h3>
            <span class="f-meta">{{ draft.brands.length ? '已选 ' + draft.brands.length : '可多选' }}</span>
            <button v-if="draft.brands.length" type="button" class="f-clear" @click="clearBrands">清除</button>
          </div>
          <div v-if="optionsLoading" class="f-note">加载中…</div>
          <div v-else-if="options.brands.length" class="chip-grid">
            <button
              v-for="b in options.brands"
              :key="b"
              type="button"
              class="f-chip"
              :class="{ on: draft.brands.includes(b) }"
              :aria-pressed="draft.brands.includes(b)"
              @click="toggle(draft.brands, b)"
            >
              <span class="chip-label">{{ b }}</span>
              <EditorialIcon v-if="draft.brands.includes(b)" name="check" :size="12" class="chip-check" />
            </button>
          </div>
          <div v-else class="f-note">暂无可选品牌</div>
        </section>

        <section class="f-section">
          <div class="f-section-head">
            <span class="f-no">03</span>
            <h3 class="f-title">价格区间</h3>
            <span class="f-meta">{{ (draft.priceMin !== '' || draft.priceMax !== '') ? '已设置' : '单选' }}</span>
          </div>
          <div class="band-grid">
            <button
              v-for="b in PRICE_BANDS"
              :key="b.label"
              type="button"
              class="f-chip band-chip"
              :class="{ on: bandActive(b) }"
              :aria-pressed="bandActive(b)"
              @click="applyBand(b)"
            >
              <span class="chip-label">{{ b.label }}</span>
              <EditorialIcon v-if="bandActive(b)" name="check" :size="12" class="chip-check" />
            </button>
          </div>
          <div class="price-row">
            <input
              v-model="draft.priceMin"
              class="price-input"
              type="number"
              min="0"
              inputmode="numeric"
              placeholder="最低价"
              aria-label="最低价"
            >
            <span class="price-sep">—</span>
            <input
              v-model="draft.priceMax"
              class="price-input"
              type="number"
              min="0"
              inputmode="numeric"
              placeholder="最高价"
              aria-label="最高价"
            >
          </div>
        </section>

        <section class="f-section stock-section">
          <div class="f-section-head">
            <span class="f-no">04</span>
            <h3 class="f-title">库存</h3>
            <span class="f-meta">{{ draft.inStock ? '已开启' : '可选' }}</span>
          </div>
          <label class="stock-row">
            <span>仅看有货</span>
            <van-switch v-model="draft.inStock" size="18px" />
          </label>
        </section>
      </div>

      <footer class="filter-foot">
        <span class="foot-summary">{{ totalSelected ? '已选 ' + totalSelected + ' 项' : '未选择条件' }}</span>
        <button type="button" class="foot-reset" :disabled="totalSelected === 0" @click="onReset">重置</button>
        <button type="button" class="foot-apply" @click="onApply">
          {{ totalSelected ? '查看结果' : '查看全部' }}
          <span v-if="totalSelected" class="foot-count">{{ totalSelected }}</span>
        </button>
      </footer>
    </div>
  </van-popup>
</template>

<style scoped>
.filter-popup {
  background: var(--fill-1);
  border-radius: 0;
  overflow: hidden;
}
.filter-popup.van-popup--right {
  border-left: 1px solid var(--border-1);
}
.filter-popup.van-popup--bottom {
  border-top: 1px solid var(--border-1);
}

.filter {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.filter-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 26px 28px 18px;
  border-bottom: 1px solid var(--border-1);
  flex: none;
}
.head-kicker {
  display: block;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.18em;
  color: var(--text-4);
}
.head-title {
  margin: 5px 0 0;
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 400;
  line-height: 1.1;
  color: var(--text-1);
}
.head-close {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin: -6px -10px 0 0;
  border: 0;
  background: none;
  color: var(--text-2);
  cursor: pointer;
}
.head-close:hover { color: var(--text-1); }

.filter-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px 28px 24px;
}

.f-section {
  padding: 24px 0 6px;
  border-bottom: 1px solid var(--border-1);
}
.f-section:last-child { border-bottom: 0; }

.f-section-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 14px;
}
.f-no {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.12em;
  color: var(--text-4);
}
.f-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 400;
  color: var(--text-1);
}
.f-meta {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-4);
  white-space: nowrap;
}
.f-clear {
  padding: 0;
  border: 0;
  background: none;
  color: var(--brand);
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}

.f-note {
  padding: 4px 0 10px;
  font-size: 12px;
  color: var(--text-4);
}
.f-error {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0 8px;
  font-size: 12px;
  color: var(--text-3);
}
.f-retry {
  padding: 0;
  border: 0;
  background: none;
  color: var(--brand);
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.cat-acc { border-top: 1px solid var(--border-1); }
.cat-group { border-bottom: 1px solid var(--border-1); }
.cat-group:last-child { border-bottom: 0; }
.cat-group-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 10px 0;
  border: 0;
  background: none;
  color: var(--text-2);
  text-align: left;
  cursor: pointer;
}
.cat-group-head:hover { color: var(--text-1); }
.cat-group-name {
  font-size: 13px;
  letter-spacing: 0.02em;
}
.cat-group-count {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  background: var(--brand);
  color: var(--on-brand);
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 16px;
  text-align: center;
}
.cat-chev {
  margin-left: auto;
  color: var(--text-4);
  transition: transform var(--duration-base) var(--ease-out);
}
.cat-group.open .cat-chev { transform: rotate(180deg); }
.cat-group-body { padding: 0 0 14px; }

.chip-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
}
.f-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid var(--border-1);
  border-radius: 2px;
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--duration-fast) ease, background var(--duration-fast) ease;
}
.f-chip:hover { border-color: var(--border-3); }
.f-chip.on {
  border-color: var(--brand);
  background: var(--brand-soft-2);
  color: var(--text-1);
}
.chip-label {
  min-width: 0;
  overflow-wrap: anywhere;
}
.chip-check {
  flex: none;
  color: var(--brand);
}

.band-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.band-chip { justify-content: space-between; }

.price-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}
.price-input {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 10px;
  border: 1px solid var(--border-1);
  border-radius: 2px;
  background: var(--surface);
  color: var(--text-1);
  font-family: inherit;
  font-size: 12px;
  outline: none;
}
.price-input:focus { border-color: var(--brand); }
.price-input::placeholder { color: var(--text-4); }
.price-input::-webkit-outer-spin-button,
.price-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
.price-sep {
  color: var(--text-4);
  font-size: 12px;
}

.stock-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  gap: 12px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
}

.filter-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  padding: 14px 28px calc(14px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--border-1);
  background: var(--fill-1);
}
.foot-summary {
  margin-right: auto;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-4);
  white-space: nowrap;
}
.foot-reset {
  height: 44px;
  padding: 0 16px;
  border: 1px solid var(--border-1);
  border-radius: 2px;
  background: transparent;
  color: var(--text-2);
  font-size: 12px;
  cursor: pointer;
}
.foot-reset:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.foot-apply {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 168px;
  height: 44px;
  padding: 0 18px;
  border: 0;
  border-radius: 2px;
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
  font-size: 13px;
  letter-spacing: 0.04em;
  cursor: pointer;
}
.foot-count {
  font-family: var(--font-mono);
  font-size: 10px;
  opacity: 0.75;
}

.head-close:focus-visible,
.f-clear:focus-visible,
.f-retry:focus-visible,
.f-chip:focus-visible,
.cat-group-head:focus-visible,
.price-input:focus-visible,
.foot-reset:focus-visible,
.foot-apply:focus-visible {
  outline: 1px solid var(--brand);
  outline-offset: 2px;
}

@media (max-width: 1023px) {
  .filter-head { padding: 18px 18px 14px; }
  .head-title { font-size: 22px; }
  .head-close { margin-top: -4px; margin-right: -6px; }
  .filter-scroll { padding: 4px 18px 20px; }
  .filter-foot { padding: 12px 18px calc(12px + env(safe-area-inset-bottom, 0px)); }
  .foot-summary { display: none; }
  .foot-reset { flex: 1; }
  .foot-apply { flex: 2; }
}
</style>
