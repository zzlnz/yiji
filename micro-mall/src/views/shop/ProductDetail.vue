<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showImagePreview } from 'vant'
import { getProduct, getProductReviews, getSeckillByProduct, likeReview, getProductQA, askQuestion } from '@/api/shop'
import { generateProductPoster, canvasToDataURL } from '@/utils/sharePoster'
import { formatPrice, formatTime, formatSku } from '@/utils/format'
import { sanitizeHtml } from '@/utils/sanitize'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { useFavoritesStore } from '@/stores/favorites'
import { useHistoryStore } from '@/stores/history'
import PageState from '@/components/PageState.vue'
import { flyToCart, vtActive } from '@/utils/motion'
import { hapticLight, hapticMedium } from '@/utils/haptics'
import { COLOR_HEX, splitName } from '@/constants/fashion'

const isColorGroup = name => name === '颜色'
const colorHex = v => COLOR_HEX[v] || '#C9C9C7'
const nameParts = computed(() => splitName(product.value?.name || ''))

const route = useRoute()
const router = useRouter()
const cart = useCartStore()
const user = useUserStore()
const fav = useFavoritesStore()
const history = useHistoryStore()

const product = ref(null)
const loading = ref(true)
const error = ref(false)
const showSku = ref(false)
const skuMode = ref('cart')
const quantity = ref(1)
const activeTab = ref(0)
const reviews = ref({ list: [], count: 0, avg: 0 })
const selectedSpecs = ref({}) // { 颜色: '黑色', 尺码: 'M' }

// 把 SKU 的 specs JSON 解析成 { 规格名: 规格值 } 映射
const skuSpecMap = sku => {
  try {
    const m = {}
    JSON.parse(sku.specs).forEach(s => { m[s.name] = s.value })
    return m
  } catch { return {} }
}

const hasSku = computed(() => !!(product.value?.specGroups?.length && product.value?.skus?.length))
const specGroups = computed(() => product.value?.specGroups || [])
const allSelected = computed(() => hasSku.value && specGroups.value.every(g => selectedSpecs.value[g.name]))

// 所有规格选完后命中的 SKU
const matchedSku = computed(() => {
  if (!hasSku.value || !allSelected.value) return null
  return product.value.skus.find(s => {
    const m = skuSpecMap(s)
    return specGroups.value.every(g => m[g.name] === selectedSpecs.value[g.name])
  }) || null
})

const currentPrice = computed(() => (matchedSku.value ? matchedSku.value.price : product.value?.price))
const currentStock = computed(() => (matchedSku.value ? matchedSku.value.stock : product.value?.stock) ?? 0)
const currentImage = computed(() => matchedSku.value?.image || product.value?.image)
const selectedText = computed(() =>
  hasSku.value ? specGroups.value.map(g => selectedSpecs.value[g.name] || `请选择${g.name}`).join(' / ') : (product.value?.specs || '默认')
)

// 秒杀活动：进行中活动可走秒杀价直购
const seckill = ref(null)
const buySeckill = computed(() => !!seckill.value && seckill.value.status === 'active')
const fmtCd = sec => {
  sec = Math.max(0, Math.floor(sec))
  const h = String(Math.floor(sec / 3600)).padStart(2, '0')
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}
let seckillTimer = null
const tick = () => { if (seckill.value && seckill.value.countdown > 0) seckill.value.countdown -= 1 }

const buyNow = () => {
  if (buySeckill.value) {
    if (seckill.value.remain <= 0) { showToast('秒杀已抢光'); return }
    const lim = Number(seckill.value.limit_per_user) || 0
    if (lim > 0 && quantity.value > lim) { showToast(`每人限购${lim}件`); return }
    if (quantity.value > seckill.value.remain) { showToast(`秒杀仅剩${seckill.value.remain}件`); return }
    router.push({ path: '/checkout', query: { productId: product.value.id, quantity: quantity.value, skuId: 0, seckillId: seckill.value.id } })
  } else {
    openSku('buy')
  }
}

// 某规格值是否可选（无货或与已选冲突时置灰）
const isValueDisabled = (gName, value) => {
  if (!product.value?.skus?.length) return false
  return !product.value.skus.some(s => {
    if (Number(s.stock) <= 0) return false
    const m = skuSpecMap(s)
    if (m[gName] !== value) return false
    return specGroups.value.every(g => g.name === gName || !selectedSpecs.value[g.name] || m[g.name] === selectedSpecs.value[g.name])
  })
}

const selectSpec = (gName, value) => {
  if (isValueDisabled(gName, value)) return
  selectedSpecs.value = { ...selectedSpecs.value, [gName]: value }
}

// 打开弹层 / 加载商品时，顺序预选第一个有货组合
const initSelection = () => {
  const sel = {}
  if (hasSku.value) {
    for (const g of specGroups.value) {
      const first = g.values.find(v => !isValueDisabled(g.name, v))
      if (first) sel[g.name] = first
    }
  }
  selectedSpecs.value = sel
}

const isFav = computed(() => !!product.value && fav.isFav(product.value.id))
const reviewTabTitle = computed(() => (reviews.value.count ? `评价(${reviews.value.count})` : '评价'))

// 商品问答
const qa = ref({ list: [] })
const qaCount = computed(() => qa.value.list.length)
const qaTabTitle = computed(() => qaCount.value ? `问大家(${qaCount.value})` : '问大家')
const showAsk = ref(false)
const askContent = ref('')
const loadQA = async () => {
  if (!product.value?.id) return
  try {
    const data = await getProductQA(product.value.id)
    qa.value.list = data.list || []
  } catch {}
}
const submitQA = async () => {
  const q = askContent.value.trim()
  if (q.length < 3) { showToast('问题至少 3 个字'); return }
  try {
    await askQuestion(product.value.id, q)
    showToast('提问成功，等待买家解答～')
    showAsk.value = false
    askContent.value = ''
    await loadQA()
  } catch (e) { showToast(e?.response?.data?.message || '提交失败') }
}

// 分享海报
const showPoster = ref(false)
const posterURL = ref('')
const posterLoading = ref(false)
const openPoster = async () => {
  posterLoading.value = true
  showPoster.value = true
  try {
    const canvas = await generateProductPoster({
      id: product.value?.id,
      name: product.value?.name,
      price: currentPrice.value,
      cover: product.value?.cover || product.value?.image,
      brand: product.value?.brand
    })
    posterURL.value = canvasToDataURL(canvas)
  } catch (e) {
    console.warn('海报生成失败', e)
    showToast('海报生成失败，请稍后再试')
    showPoster.value = false
  } finally { posterLoading.value = false }
}
const downloadPoster = () => {
  if (!posterURL.value) return
  const a = document.createElement('a')
  a.href = posterURL.value
  a.download = `share-poster-${product.value?.id || 'product'}.png`
  a.click()
  showToast('已保存到下载目录')
}
const copyShareLink = async () => {
  const url = `${location.origin}/product/${product.value?.id}`
  try {
    await navigator.clipboard.writeText(url)
    showToast('链接已复制')
  } catch { showToast('复制失败') }
}

const favBeat = ref(false)
const toggleFav = () => {
  const nowFav = fav.toggle(product.value.id)
  showToast(nowFav ? '已收藏' : '已取消收藏')
  hapticLight()
  if (nowFav) {
    favBeat.value = false
    // 下一帧重启动画，允许连续触发心跳
    requestAnimationFrame(() => {
      favBeat.value = true
      setTimeout(() => (favBeat.value = false), 600)
    })
  }
}
const previewImage = idx => showImagePreview({ images: images.value, startPosition: idx, zoom: true, closeable: true })

const images = computed(() => {
  if (!product.value) return []
  return product.value.album?.length ? product.value.album : [product.value.image]
})

// 视频 + 富文本详情
const hasVideo = computed(() => !!product.value?.video_url)
const hasRichDetail = computed(() => !!(product.value?.rich_detail && product.value.rich_detail.trim()))
const safeRich = computed(() => sanitizeHtml(product.value?.rich_detail || ''))

// 评价晒图解析
const parseImages = s => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }

// 评价点赞：按设备 localStorage 去重，乐观 +1
const likedSet = ref(new Set(JSON.parse(localStorage.getItem('likedReviews') || '[]')))
const persistLiked = () => localStorage.setItem('likedReviews', JSON.stringify([...likedSet.value]))
const isLiked = id => likedSet.value.has(Number(id))
const onLike = async r => {
  if (isLiked(r.id)) return
  likedSet.value = new Set(likedSet.value).add(Number(r.id))
  persistLiked()
  r.likes = (r.likes || 0) + 1
  try { await likeReview(r.id) } catch { /* 乐观更新已生效，失败静默 */ }
}
const previewReviewImages = (list, i) => showImagePreview({ images: list, startPosition: i, zoom: true, closeable: true })

const openSku = mode => {
  skuMode.value = mode
  initSelection()
  quantity.value = 1
  showSku.value = true
}

const skuImgRef = ref(null)
const onSkuConfirm = async () => {
  if (hasSku.value) {
    if (!allSelected.value) { showToast('请选择完整规格'); return }
    if (!matchedSku.value) { showToast('该规格已售罄'); return }
    if (Number(matchedSku.value.stock) < quantity.value) { showToast('该规格库存不足'); return }
  } else if (Number(product.value.stock) < quantity.value) {
    showToast('库存不足'); return
  }
  // 弹层关闭前先记录商品图位置，作为加购飞入动画起点
  const rect = skuImgRef.value?.getBoundingClientRect()
  const image = currentImage.value
  const skuArg = matchedSku.value
    ? {
        id: matchedSku.value.id, price: matchedSku.value.price, stock: matchedSku.value.stock,
        image: matchedSku.value.image, specsText: formatSku(matchedSku.value.specs)
      }
    : null
  showSku.value = false
  if (skuMode.value === 'cart') {
    try {
      await cart.add(product.value, quantity.value, skuArg)
      flyToCart(rect, image)
      hapticMedium()
      showToast('已加入购物车')
    } catch (e) {
      showToast(e.message)
    }
  } else {
    router.push({ path: '/checkout', query: { productId: product.value.id, quantity: quantity.value, skuId: matchedSku.value?.id || 0 } })
  }
}

// 联系客服：跳到默认旗舰店，携带当前商品上下文
const contactShop = () => {
  if (!user.isLogin) {
    showToast('请先登录后再联系客服')
    router.push('/login')
    return
  }
  const q = { productId: product.value.id }
  if (product.value?.name) q.productName = product.value.name
  // product 表图片字段是 image / cover / album[0]
  const img = product.value?.image || product.value?.cover || product.value?.album?.[0]
  if (img) q.productImage = img
  router.push({ path: '/message/1', query: q })
}

const load = async () => {
  loading.value = true
  error.value = false
  try {
    const [p, rv, sk, qaRes] = await Promise.all([
      getProduct(route.params.id),
      getProductReviews(route.params.id).catch(() => null),
      getSeckillByProduct(route.params.id).catch(() => null),
      getProductQA(route.params.id).catch(() => null)
    ])
    product.value = p
    seckill.value = sk || null
    qa.value.list = qaRes?.list || []
    history.add(p.id)
    initSelection()
    if (rv) reviews.value = rv
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(() => { load(); seckillTimer = setInterval(tick, 1000) })
onUnmounted(() => { if (seckillTimer) clearInterval(seckillTimer) })
</script>

<template>
  <div class="detail">
    <van-nav-bar title="商品详情" left-arrow fixed placeholder @click-left="router.back()" />

    <div v-if="loading" class="detail-skeleton">
      <div class="sk-album shimmer" />
      <van-skeleton title :row="6" class="sk-body" />
    </div>
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <template v-else-if="product">
      <div v-if="hasVideo" class="video-wrap">
        <video :src="product.video_url" controls playsinline preload="metadata" :poster="currentImage" class="product-video"></video>
      </div>
      <van-swipe class="album" :autoplay="0" indicator-color="var(--brand)">
        <van-swipe-item v-for="(img, idx) in images" :key="img">
          <img
            :src="img"
            :alt="product.name"
            :style="idx === 0 && vtActive ? { viewTransitionName: 'product-hero', animation: 'none' } : {}"
            @click="previewImage(idx)"
          />
        </van-swipe-item>
      </van-swipe>

      <div class="price-block">
        <div v-if="buySeckill" class="seckill-banner">
          <span class="sk-tag">限时秒杀</span>
          <span class="sk-price">¥{{ Number(seckill.seckill_price).toFixed(2) }}</span>
          <span class="sk-origin">¥{{ formatPrice(product.original_price || product.price) }}</span>
          <span class="sk-countdown">{{ fmtCd(seckill.countdown) }}</span>
          <span class="sk-sold">剩余{{ seckill.remain }}件 · 每人限购{{ seckill.limit_per_user > 0 ? seckill.limit_per_user : '不限' }}</span>
        </div>
        <div v-else class="price-row">
          <span class="price">{{ formatPrice(currentPrice) }}</span>
          <span v-if="product.original_price" class="origin">{{ formatPrice(product.original_price) }}</span>
        </div>
        <div class="meta">
          <span>运费：{{ Number(product.freight) > 0 ? formatPrice(product.freight) : '包邮' }}</span>
          <span :class="{ 'low-stock': currentStock > 0 && currentStock < 10 }">
            {{ currentStock === 0 ? '已售罄' : currentStock < 10 ? `仅剩${currentStock}件，抢购从速` : `剩余${currentStock}件` }}
          </span>
        </div>
        <div class="title">{{ product.name }}</div>
        <div class="specs">{{ hasSku ? '已选：' + selectedText : '规格：' + (product.specs || '默认') }}</div>
      </div>

      <van-cell-group inset class="cells">
        <van-cell title="发货" :value="`48小时内发货 · ${Number(product.freight) > 0 ? '运费' + formatPrice(product.freight) : '包邮'}`" />
        <van-cell title="保障" value="正品保证 · 7天无理由退换" />
      </van-cell-group>

      <van-tabs v-model:active="activeTab" class="tabs">
        <van-tab title="参数">
          <van-cell-group inset>
            <van-cell title="品牌" :value="product.brand || '—'" />
            <van-cell title="价格" :value="formatPrice(currentPrice)" />
            <van-cell title="规格" :value="hasSku ? selectedText : (product.specs || '—')" />
            <van-cell title="分类" :value="product.category_name" />
          </van-cell-group>
        </van-tab>
        <van-tab title="宝贝详情">
          <div v-if="hasRichDetail" class="rich-detail" v-html="safeRich"></div>
          <template v-else>
            <div class="desc">{{ product.description }}</div>
            <img v-for="img in images" :key="img" :src="img" class="desc-img" :alt="product.name" loading="lazy" />
          </template>
        </van-tab>
        <van-tab :title="reviewTabTitle">
          <div class="review-box">
            <div v-if="reviews.list.length" class="review-summary">
              <span class="avg">{{ reviews.avg.toFixed(1) }}</span>
              <van-rate :model-value="Math.round(reviews.avg)" readonly :size="14" color="var(--brand)" void-color="var(--border-1)" />
              <span class="cnt">共{{ reviews.count }}条评价</span>
            </div>
            <div v-for="r in reviews.list" :key="r.id" class="review-item">
              <div class="r-head">
                <img v-if="r.avatar" :src="r.avatar" class="r-avatar" loading="lazy" />
                <van-icon v-else name="manager" class="r-avatar r-avatar-ph" />
                <span class="r-name">{{ r.nickname || '匿名用户' }}</span>
                <van-tag v-if="Number(r.is_essence) === 1" type="danger" size="medium">精华</van-tag>
                <van-rate :model-value="r.rating" readonly :size="12" color="var(--brand)" void-color="var(--border-1)" />
              </div>
              <div class="r-content">{{ r.content || '用户未填写评价内容' }}</div>
              <div v-if="parseImages(r.images).length" class="r-images">
                <img
                  v-for="(u, i) in parseImages(r.images)" :key="i" :src="u" class="r-img" loading="lazy"
                  @click="previewReviewImages(parseImages(r.images), i)"
                />
              </div>
              <div v-if="r.reply" class="r-reply">商家回复：{{ r.reply }}</div>
              <div class="r-foot">
                <span class="r-time">{{ formatTime(r.created_at) }}</span>
                <span class="r-like" :class="{ on: isLiked(r.id) }" @click="onLike(r)">
                  <van-icon :name="isLiked(r.id) ? 'good-job' : 'good-job-o'" /> {{ r.likes || 0 }}
                </span>
              </div>
            </div>
            <div v-if="!reviews.list.length" class="no-review">暂无评价，购买后快来抢首评</div>
          </div>
        </van-tab>
        <van-tab :title="qaTabTitle">
          <div class="qa-box">
            <div class="qa-head" @click="showAsk = true">
              <input v-model="askContent" class="qa-input" placeholder="有疑问？快来问问大家～" readonly />
            </div>
            <div v-if="qa.list.length">
              <div v-for="q in qa.list" :key="q.id" class="qa-item">
                <div class="q-line">
                  <van-icon name="chat-o" />
                  <span class="q-user">{{ q.asker_name || '匿名买家' }}</span>
                  <span class="q-time">{{ formatTime(q.created_at) }}</span>
                </div>
                <div class="q-text">{{ q.question }}</div>
                <div v-if="q.is_answered" class="a-block">
                  <div class="a-line">
                    <van-tag :type="q.answer_by?.includes('客服') ? 'primary' : 'success'" size="medium">
                      {{ q.answer_by || '热心买家' }}
                    </van-tag>
                  </div>
                  <div class="a-text">{{ q.answer }}</div>
                </div>
                <div v-else class="a-block pending">
                  <van-tag type="warning" size="medium">等待回答</van-tag>
                </div>
              </div>
            </div>
            <div v-else class="no-review">暂无问答，快来抢首问～</div>
          </div>
        </van-tab>
      </van-tabs>

      <!-- 提问弹窗 -->
      <van-dialog v-model:show="showAsk" title="向大家提问" show-cancel-button>
        <template #default>
          <textarea v-model="askContent" class="qa-textarea" maxlength="200" rows="3" placeholder="请描述你的问题，例如：身高 165 穿什么码？" />
        </template>
        <template #footer>
          <van-button size="small" @click="showAsk = false">取消</van-button>
          <van-button size="small" type="primary" @click="submitQA">提交</van-button>
        </template>
      </van-dialog>

      <!-- 分享海报弹窗 -->
      <van-popup v-model:show="showPoster" round position="bottom" :style="{ maxHeight: '90%' }">
        <div class="poster-popup">
          <div class="poster-title">分享海报</div>
          <div class="poster-img-wrap">
            <van-loading v-if="posterLoading" type="spinner" size="36px" color="var(--brand)" />
            <img v-else-if="posterURL" :src="posterURL" class="poster-img" alt="海报" />
          </div>
          <div class="poster-actions">
            <van-button type="primary" block icon="description" @click="downloadPoster">保存图片</van-button>
            <van-button block icon="share-o" @click="copyShareLink">复制链接</van-button>
          </div>
        </div>
      </van-popup>

      <van-action-bar>
        <van-action-bar-icon icon="share-o" text="分享" @click="openPoster" />
        <van-action-bar-icon icon="chat-o" text="客服" @click="contactShop" />
        <van-action-bar-icon icon="cart-o" text="购物车" :badge="cart.count > 0 ? cart.count : ''" @click="router.push('/cart')" />
        <van-action-bar-icon :icon="isFav ? 'like' : 'like-o'" :text="isFav ? '已收藏' : '收藏'" :class="{ 'fav-on': isFav, 'heart-beat': favBeat }" @click="toggleFav" />
        <van-action-bar-button type="warning" text="加入购物车" :disabled="product.stock === 0" @click="openSku('cart')" />
        <van-action-bar-button type="danger" :text="buySeckill ? '马上抢' : '立即购买'" :disabled="product.stock === 0" @click="buyNow" />
      </van-action-bar>

      <van-popup v-model:show="showSku" position="bottom" round class="sku-popup">
        <div class="sku-head">
          <img ref="skuImgRef" :src="currentImage" :alt="product.name" loading="lazy" />
          <div class="sku-info">
            <div class="sku-price">{{ formatPrice(currentPrice) }}</div>
            <div class="sku-stock">库存{{ currentStock }}件</div>
            <div class="sku-selected">{{ hasSku ? '已选：' + selectedText : '规格：' + (product.specs || '默认') }}</div>
          </div>
        </div>
        <div v-if="hasSku" class="sku-specs">
          <div v-for="g in specGroups" :key="g.name" class="spec-group">
            <div class="spec-label">{{ g.name }}</div>
            <div class="spec-values">
              <span
                v-for="v in g.values"
                :key="v"
                class="spec-tag"
                :class="{ active: selectedSpecs[g.name] === v, disabled: isValueDisabled(g.name, v), 'is-color': isColorGroup(g.name) }"
                @click="selectSpec(g.name, v)"
              ><span v-if="isColorGroup(g.name)" class="swatch" :style="{ background: colorHex(v) }"></span>{{ v }}</span>
            </div>
          </div>
        </div>
        <van-cell title="购买数量">
          <template #value>
            <van-stepper v-model="quantity" :min="1" :max="currentStock || 1" integer />
          </template>
        </van-cell>
        <div class="sku-actions">
          <van-button block round type="danger" :disabled="hasSku && (!allSelected || currentStock === 0)" @click="onSkuConfirm">
            {{ skuMode === 'cart' ? '加入购物车' : '立即购买' }}
          </van-button>
        </div>
      </van-popup>
    </template>
  </div>
</template>

<style scoped>
.detail {
  padding-bottom: 60px;
}
.detail-skeleton {
  background: var(--surface);
}
.sk-album {
  aspect-ratio: 1;
}
.sk-body {
  padding: 16px 12px;
}
.album img {
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
  display: block;
  background: var(--fill-2);
  animation: img-fade 0.3s var(--ease-out) both;
}
.video-wrap {
  background: #000;
  width: 100%;
  aspect-ratio: 1;
}
.product-video {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.rich-detail {
  padding: 16px;
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-2);
}
.rich-detail :deep(h3) {
  font-family: var(--font-display);
  font-size: var(--fs-16);
  font-weight: 500;
  color: var(--text-1);
  margin: 20px 0 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
}
.rich-detail :deep(h3:first-child) { margin-top: 0; }
.rich-detail :deep(p) { margin: 6px 0; }
.rich-detail :deep(img) { max-width: 100%; border-radius: var(--radius-md); margin: 12px 0; }
.rich-detail :deep(table) { width: 100%; font-size: 13px; border-collapse: collapse; margin: 8px 0; font-variant-numeric: tabular-nums; }
.rich-detail :deep(th) { background: var(--fill-2); color: var(--text-2); font-weight: 600; padding: 8px 10px; border: 1px solid var(--border-1); text-align: left; }
.rich-detail :deep(td) { padding: 7px 10px; border: 1px solid var(--border-1); color: var(--text-2); }
/* 颜色色卡 */
.spec-tag.is-color { display: inline-flex; align-items: center; gap: 7px; }
.swatch { width: 14px; height: 14px; border-radius: 50%; border: 1px solid rgba(0,0,0,0.12); flex: 0 0 auto; }
.price-block {
  background: var(--surface);
  padding: 12px;
  border-radius: var(--radius-lg);
}
.price-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.price {
  color: var(--brand);
  font-size: var(--fs-20);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.origin {
  color: var(--text-5);
  text-decoration: line-through;
}
.seckill-banner {
  background: var(--brand-soft);
  border-radius: var(--radius-lg);
  padding: 10px 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.seckill-banner .sk-tag {
  background: var(--brand);
  color: var(--on-brand);
  font-size: var(--fs-11);
  padding: 1px 6px;
  border-radius: var(--radius-xs);
  font-weight: 600;
}
.seckill-banner .sk-price {
  color: var(--brand);
  font-size: var(--fs-20);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.seckill-banner .sk-origin {
  color: var(--text-5);
  font-size: 13px;
  text-decoration: line-through;
}
.seckill-banner .sk-countdown {
  margin-left: auto;
  font-size: var(--fs-12);
  color: var(--on-brand);
  background: var(--brand);
  padding: 2px 8px;
  border-radius: var(--radius-xs);
  font-variant-numeric: tabular-nums;
}
.seckill-banner .sk-bar {
  flex-basis: 100%;
  height: 7px;
  background: var(--brand-soft);
  border-radius: var(--radius-xs);
  overflow: hidden;
}
.seckill-banner .sk-bar-inner {
  height: 100%;
  background: var(--brand-gradient);
}
.seckill-banner .sk-sold {
  flex-basis: 100%;
  font-size: var(--fs-11);
  color: var(--brand);
}
.meta {
  display: flex;
  justify-content: space-between;
  color: var(--text-4);
  font-size: 12px;
  margin: 6px 0;
}
.title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}
.specs {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 4px;
}
.cells {
  margin-top: 10px;
}
.tabs {
  margin-top: 10px;
}
.desc {
  padding: 12px;
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.6;
}
.desc-img {
  width: 100%;
  display: block;
}
.sku-popup {
  padding-bottom: 16px;
}
.sku-head {
  display: flex;
  gap: 12px;
  padding: 16px;
}
.sku-head img {
  width: 80px;
  height: 80px;
  border-radius: var(--radius-lg);
  object-fit: cover;
}
.sku-price {
  color: var(--brand);
  font-size: 20px;
  font-weight: 700;
}
.sku-stock {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 6px;
}
.sku-actions {
  padding: 16px;
}
.sku-info {
  flex: 1;
  min-width: 0;
}
.sku-selected {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}
.sku-specs {
  padding: 4px 16px 8px;
}
.spec-group {
  margin-bottom: 12px;
}
.spec-label {
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 8px;
}
.spec-values {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.spec-tag {
  padding: 6px 14px;
  border-radius: var(--radius-sm);
  background: var(--fill-2);
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s;
}
.spec-tag.active {
  color: var(--brand);
  border-color: var(--brand);
  background: var(--surface);
  font-weight: 600;
}
.spec-tag.disabled {
  color: var(--text-5);
  text-decoration: line-through;
  cursor: not-allowed;
  opacity: 0.6;
}
.low-stock {
  color: var(--brand);
  font-weight: 600;
}
.fav-on {
  color: var(--brand);
}
.fav-on :deep(.van-action-bar-icon__text) {
  color: var(--brand);
}
.review-box {
  padding: 12px;
}
.review-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 12px;
  margin-bottom: 10px;
}
.avg {
  color: var(--brand);
  font-size: 22px;
  font-weight: 700;
}
.cnt {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-4);
}
.review-item {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 12px;
  margin-bottom: 10px;
}
.r-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.r-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--fill-2);
}
.r-avatar-ph {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-5);
  font-size: 18px;
}
.r-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.r-content {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  margin-top: 8px;
}
.r-reply {
  font-size: 12px;
  color: var(--brand);
  background: var(--fill-2);
  border-radius: var(--radius-sm);
  padding: 6px 8px;
  margin-top: 6px;
  line-height: 1.5;
}
.r-images {
  display: flex;
  gap: 6px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.r-img {
  width: 76px;
  height: 76px;
  object-fit: cover;
  border-radius: 6px;
  background: var(--fill-2);
}
.r-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}
.r-time {
  font-size: 11px;
  color: var(--text-5);
}
.r-like {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-4);
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--fill-2);
}
.r-like.on { color: var(--brand); }
.no-review {
  text-align: center;
  color: var(--text-4);
  font-size: 13px;
  padding: 32px 0;
}
/* 问大家 */
.qa-head { background: var(--fill-1); border-radius: 20px; padding: 8px 14px; margin: 6px 0 12px; }
.qa-input { width: 100%; border: none; background: transparent; outline: none; font-size: 13px; color: var(--text-2); cursor: pointer; }
.qa-item { padding: 12px 0; border-bottom: 1px solid var(--border-1); }
.qa-item:last-child { border-bottom: none; }
.q-line { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-4); margin-bottom: 4px; }
.q-line .van-icon { font-size: 13px; color: var(--brand); }
.q-time { margin-left: auto; }
.q-text { font-size: 14px; color: var(--text-1); line-height: 1.55; margin-bottom: 8px; }
.a-block { background: var(--fill-1); border-radius: var(--radius-sm); padding: 8px 12px; }
.a-block.pending { text-align: center; padding: 6px 0; }
.a-line { margin-bottom: 4px; }
.a-text { font-size: 13px; color: var(--text-2); line-height: 1.5; }
.qa-textarea { width: 100%; border: 1px solid var(--border-2); border-radius: var(--radius-sm); padding: 8px; font-size: 14px; resize: none; outline: none; }
/* 分享海报弹窗 */
.poster-popup { padding: 20px 16px 24px; }
.poster-title { text-align: center; font-size: 16px; font-weight: 600; margin-bottom: 12px; color: var(--text-1); }
.poster-img-wrap {
  width: 100%; max-height: 60vh; overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  background: var(--fill-1); border-radius: var(--radius-md);
}
.poster-img { max-width: 100%; height: auto; display: block; border-radius: var(--radius-md); }
.poster-actions { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }
</style>
