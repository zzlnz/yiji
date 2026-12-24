<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showImagePreview } from 'vant'
import { getProduct, getProductReviews, getSeckillByProduct, likeReview, getProductQA, askQuestion, replyQuestion } from '@/api/shop'
import { generateProductPoster, canvasToDataURL } from '@/utils/sharePoster'
import { formatPrice, formatTime, formatSku } from '@/utils/format'
import { sanitizeHtml } from '@/utils/sanitize'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { useFavoritesStore } from '@/stores/favorites'
import { useHistoryStore } from '@/stores/history'
import PageState from '@/components/PageState.vue'
import PriceTag from '@/components/PriceTag.vue'
import EditorialIcon from '@/components/EditorialIcon.vue'
import { flyToCart } from '@/utils/motion'
import { hapticLight, hapticMedium } from '@/utils/haptics'
import { COLOR_HEX, splitName } from '@/constants/fashion'

const isColorGroup = name => name === '颜色'
const colorHex = v => COLOR_HEX[v] || '#C9C9C7'
const nameParts = computed(() => splitName(product.value?.name || ''))
const productSpec = computed(() => {
  const desc = String(product.value?.description || '')
  const [main = '', after = ''] = desc.split('。')
  const [fabric = '', fit = ''] = main.split('·').map(t => t.trim())
  return { fabric, fit, brand: product.value?.brand || after.trim() }
})
const freightText = computed(() => (Number(product.value?.freight) > 0 ? formatPrice(product.value.freight) : '包邮'))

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
const albumSwipe = ref(null)
const albumIndex = ref(0)
// 变体色有独立主图时，首屏切到该色；不混入默认色细节图，避免图文错色
const images = computed(() => {
  if (!product.value) return []
  const base = product.value.album?.length ? [...product.value.album] : [product.value.image]
  const variant = matchedSku.value?.image
  if (variant && product.value.image && variant !== product.value.image) return [variant]
  return base
})
watch(images, () => {
  albumIndex.value = 0
  albumSwipe.value?.swipeTo(0)
})
const selectedText = computed(() =>
  hasSku.value ? specGroups.value.map(g => selectedSpecs.value[g.name] || `请选择${g.name}`).join(' / ') : (product.value?.specs || '默认')
)
const displayColor = computed(() => selectedSpecs.value['颜色'] || nameParts.value.color)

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
const tick = () => {
  if (!seckill.value) return
  if (seckill.value.countdown > 0) {
    seckill.value.countdown -= 1
    if (seckill.value.countdown <= 0 && seckill.value.status === 'active') {
      seckill.value.status = 'ended'
    }
  }
}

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

// 打开弹层 / 加载商品时，优先预选第一个有货 SKU（全售罄时回退首个 SKU）
const initSelection = () => {
  if (!hasSku.value) {
    selectedSpecs.value = {}
    return
  }
  const firstSku = product.value.skus.find(s => Number(s.stock) > 0) || product.value.skus[0]
  if (firstSku) {
    selectedSpecs.value = { ...skuSpecMap(firstSku) }
    return
  }
  selectedSpecs.value = {}
}

const isFav = computed(() => !!product.value && fav.isFav(product.value.id))
const reviewTabTitle = computed(() => (reviews.value.count ? `评价(${reviews.value.count})` : '评价'))

// 商品问答
const qa = ref({ list: [] })
const qaCount = computed(() => qa.value.list.length)
const qaAnswered = computed(() => qa.value.list.filter(q => Number(q.is_answered) === 1).length)
const qaTabTitle = computed(() => qaCount.value ? `问大家(${qaCount.value})` : '问大家')
const showAsk = ref(false)
const qaSubmitting = ref(false)
const askContent = ref('')
const loadQA = async () => {
  if (!product.value?.id) return
  try {
    const data = await getProductQA(product.value.id)
    qa.value.list = data.list || []
  } catch {}
}
const submitQA = async () => {
  if (qaSubmitting.value) return
  const q = askContent.value.trim()
  if (q.length < 3) { showToast('问题至少 3 个字'); return }
  qaSubmitting.value = true
  try {
    await askQuestion(product.value.id, q)
    showToast('提问成功，等待买家解答～')
    showAsk.value = false
    askContent.value = ''
    await loadQA()
  } catch (e) { showToast(e?.message || '提交失败') }
  finally { qaSubmitting.value = false }
}

// 回复提问人、回答人，或任意一条回复
const showReply = ref(false)
const replyTarget = ref(null)
const replyParent = ref(null)
const replyToName = ref('')
const replyMode = ref('answer') // answer=回复回答人 question=回复提问人 reply=回复某条回复
const replyContent = ref('')
const replySubmitting = ref(false)
const openReply = (q, reply = null) => {
  replyTarget.value = q
  replyParent.value = reply
  if (reply) {
    replyMode.value = 'reply'
    replyToName.value = reply.author_name || '匿名买家'
  } else if (Number(q.is_answered) === 1) {
    replyMode.value = 'answer'
    replyToName.value = q.answer_by || '这位买家'
  } else {
    replyMode.value = 'answer'
    replyToName.value = ''
  }
  replyContent.value = ''
  showReply.value = true
}
// 针对“问题本身”回复，目标是提问人
const openReplyToQuestion = q => {
  replyTarget.value = q
  replyParent.value = null
  replyMode.value = 'question'
  replyToName.value = q.asker_name || '这位买家'
  replyContent.value = ''
  showReply.value = true
}
const replyTitle = computed(() => {
  if (!replyTarget.value) return '回复'
  if (replyMode.value === 'answer' && !Number(replyTarget.value.is_answered)) return '回答这个问题'
  return `回复 ${replyToName.value || '这位买家'}`
})
const replyPlaceholder = computed(() => {
  if (!replyTarget.value) return '写下你的回复…'
  if (replyMode.value === 'answer' && !Number(replyTarget.value.is_answered)) return '写下你的回答…'
  return `回复 ${replyToName.value || '这位买家'}…`
})
const replySubmitText = computed(() =>
  replyTarget.value && replyMode.value === 'answer' && !Number(replyTarget.value.is_answered) ? '提交回答' : '发布回复'
)
const submitReply = async () => {
  if (replySubmitting.value || !replyTarget.value) return
  const content = replyContent.value.trim()
  if (content.length < 2) { showToast('回复至少 2 个字'); return }
  replySubmitting.value = true
  try {
    const res = await replyQuestion(
      product.value.id,
      replyTarget.value.id,
      content,
      replyParent.value?.id,
      replyMode.value === 'question' ? 'question' : null
    )
    showToast(res?.answered ? '回答已发布' : '回复已发布')
    showReply.value = false
    replyContent.value = ''
    await loadQA()
  } catch (e) { showToast(e?.message || '回复失败') }
  finally { replySubmitting.value = false }
}

// 底部操作栏下滑隐藏、上滑恢复：避免固定栏压住问大家/评价列表的“回复”按钮并吞掉点击
const barHidden = ref(false)
let barLastY = 0
const handlePageScroll = () => {
  const y = window.scrollY || document.documentElement.scrollTop || 0
  const dy = y - barLastY
  if (Math.abs(dy) < 6) return
  const nearBottom = y + window.innerHeight >= document.documentElement.scrollHeight - 40
  barHidden.value = dy > 0 && y > 200 && !nearBottom
  barLastY = y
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
  if (!user.isUser) {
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

onMounted(() => {
  load()
  seckillTimer = setInterval(tick, 1000)
  window.addEventListener('scroll', handlePageScroll, { passive: true })
})
onUnmounted(() => {
  if (seckillTimer) clearInterval(seckillTimer)
  window.removeEventListener('scroll', handlePageScroll)
})
</script>

<template>
  <div class="detail">
    <div class="pd-bar">
      <button type="button" class="pd-bar__back" aria-label="返回" @click="router.back()">
        <EditorialIcon name="arrow-left" :size="18" />
      </button>
      <span class="pd-bar__title">单品</span>
      <button type="button" class="pd-bar__share" @click="openPoster">分享</button>
    </div>

    <div v-if="loading" class="detail-skeleton">
      <div class="sk-album shimmer" />
      <van-skeleton title :row="6" class="sk-body" />
    </div>
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <template v-else-if="product">
      <div class="pd-layout">
        <div class="pd-gallery">
          <div v-if="hasVideo" class="video-wrap">
            <video :src="product.video_url" controls playsinline preload="metadata" :poster="currentImage" class="product-video"></video>
          </div>
          <van-swipe ref="albumSwipe" class="album" :autoplay="0" indicator-color="var(--brand)" @change="albumIndex = $event">
            <van-swipe-item v-for="(img, idx) in images" :key="img">
              <img
                :src="img"
                :alt="product.name"
                @click="previewImage(idx)"
              />
            </van-swipe-item>
          </van-swipe>
          <div v-if="images.length > 1" class="album-thumbs" role="tablist" aria-label="商品图集">
            <button
              v-for="(img, idx) in images"
              :key="`thumb-${img}`"
              type="button"
              class="album-thumb"
              :class="{ active: idx === albumIndex }"
              role="tab"
              :aria-selected="idx === albumIndex"
              :aria-label="`查看第 ${idx + 1} 张图`"
              @click="albumSwipe?.swipeTo(idx)"
            >
              <img :src="img" :alt="`${product.name} 图 ${idx + 1}`" loading="lazy" />
            </button>
          </div>
        </div>

        <div class="pd-body">
          <div class="ed-info">
        <div v-if="buySeckill" class="ed-seckill">
          <span class="ed-seckill__tag">限时 · 今日</span>
          <span class="ed-seckill__price">{{ formatPrice(seckill.seckill_price) }}</span>
          <span class="ed-seckill__old">{{ formatPrice(product.original_price || product.price) }}</span>
          <span class="ed-seckill__cd">{{ fmtCd(seckill.countdown) }}</span>
          <span class="ed-seckill__stock">现货 {{ seckill.remain }} 件</span>
        </div>

        <div class="ed-brand">{{ product.brand || productSpec.brand || 'JINGWU' }}</div>
        <h1 class="ed-title font-display">{{ nameParts.base }}</h1>
        <div class="ed-note">
          <span v-if="displayColor">{{ displayColor }}</span>
          <span v-if="displayColor" class="ed-dot">·</span>
          <span>{{ hasSku ? '多规格可选' : '单一规格' }}</span>
        </div>

        <div class="ed-price-row">
          <PriceTag :value="currentPrice" :original="product.original_price" size="lg" />
          <span class="ed-stock">{{ currentStock === 0 ? '已售罄' : `现货 ${currentStock} 件` }}</span>
        </div>

        <dl class="ed-facts">
          <div class="ed-fact">
            <dt>品牌</dt>
            <dd>{{ product.brand || productSpec.brand || '—' }}</dd>
          </div>
          <div class="ed-fact">
            <dt>面料</dt>
            <dd>{{ productSpec.fabric || '见详情' }}</dd>
          </div>
          <div class="ed-fact">
            <dt>版型</dt>
            <dd>{{ productSpec.fit || '—' }}</dd>
          </div>
          <div class="ed-fact">
            <dt>发货</dt>
            <dd>48 小时内 · {{ freightText }}</dd>
          </div>
          <div class="ed-fact">
            <dt>保障</dt>
            <dd>正品保证 · 7 天无理由</dd>
          </div>
        </dl>

        <button type="button" class="ed-select" @click="openSku('cart')">
          <span class="ed-select__label">已选</span>
          <span class="ed-select__value">{{ hasSku ? selectedText : (product.specs || '默认') }}</span>
          <EditorialIcon name="chevron-right" :size="14" />
        </button>
      </div>

      <van-tabs v-model:active="activeTab" class="tabs">
        <van-tab title="参数">
          <dl class="ed-params">
            <div class="ed-param"><dt>品牌</dt><dd>{{ product.brand || '—' }}</dd></div>
            <div class="ed-param"><dt>分类</dt><dd>{{ product.category_name || '—' }}</dd></div>
            <div class="ed-param"><dt>规格</dt><dd>{{ hasSku ? selectedText : (product.specs || '—') }}</dd></div>
            <div class="ed-param"><dt>面料</dt><dd>{{ productSpec.fabric || '见详情' }}</dd></div>
            <div class="ed-param"><dt>版型</dt><dd>{{ productSpec.fit || '—' }}</dd></div>
            <div class="ed-param"><dt>发货</dt><dd>48 小时内 · {{ freightText }}</dd></div>
          </dl>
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
            <div class="qa-head">
              <div class="qa-head__main">
                <h3 class="qa-title">问大家</h3>
                <p class="qa-sub">买过的人，回答你真正关心的问题。</p>
              </div>
              <div class="qa-head__count">{{ qaCount }} 问 · {{ qaAnswered }} 答</div>
            </div>

            <div v-if="qa.list.length" class="qa-askbar">
              <span class="qa-askbar__icon"><van-icon name="chat-o" /></span>
              <div class="qa-askbar__copy">
                <div class="qa-askbar__title">还有疑问？</div>
                <div class="qa-askbar__sub">听听买过的人怎么说</div>
              </div>
              <button type="button" class="qa-askbar__btn" @click="showAsk = true">提问</button>
            </div>

            <div v-if="qa.list.length" class="qa-list">
              <article v-for="q in qa.list" :key="q.id" class="qa-item">
                <div class="qa-q">
                  <span class="qa-mark">Q</span>
                  <div class="qa-q__main">
                    <p class="qa-q__text">{{ q.question }}</p>
                    <div class="qa-q__meta">
                      <span>{{ q.asker_name || '匿名买家' }}</span>
                      <span class="qa-dot">·</span>
                      <time>{{ formatTime(q.created_at) }}</time>
                      <button
                        v-if="q.is_answered"
                        type="button"
                        class="qa-reply-trigger qa-reply-trigger--q"
                        @click.stop="openReplyToQuestion(q)"
                      >
                        <van-icon name="chat-o" /> 回复提问
                      </button>
                    </div>
                  </div>
                </div>
                <div v-if="q.is_answered" class="qa-a">
                  <span class="qa-mark qa-mark--a">A</span>
                  <div class="qa-a__main">
                    <div class="qa-a__by">{{ q.answer_by || '热心买家' }}</div>
                    <p class="qa-a__text">{{ q.answer }}</p>
                    <div class="qa-a__foot">
                      <button type="button" class="qa-reply-trigger" @click.stop="openReply(q)">
                        <van-icon name="chat-o" /> 回复
                      </button>
                      <span v-if="q.reply_count" class="qa-a__reply-count">{{ q.reply_count }} 条回复</span>
                    </div>
                  </div>
                </div>
                <div v-else class="qa-a qa-a--pending">
                  <span class="qa-mark qa-mark--a">A</span>
                  <div class="qa-a__main qa-a__main--pending">
                    <span>等待回答</span>
                    <button type="button" class="qa-reply-trigger" @click.stop="openReply(q)">
                      <van-icon name="chat-o" /> 我来回答
                    </button>
                  </div>
                </div>
                <div v-if="q.replies && q.replies.length" class="qa-thread">
                  <div v-for="r in q.replies" :key="r.id" class="qa-reply">
                    <div class="qa-reply__head">
                      <span class="qa-reply__by">{{ r.author_name || '匿名买家' }}</span>
                      <template v-if="r.reply_to_name">
                        <span class="qa-reply__to">回复</span>
                        <span class="qa-reply__to-name">{{ r.reply_to_name }}</span>
                      </template>
                      <span class="qa-reply__dot">·</span>
                      <time class="qa-reply__time">{{ formatTime(r.created_at) }}</time>
                    </div>
                    <p class="qa-reply__text">{{ r.content }}</p>
                    <div class="qa-reply__foot">
                      <button type="button" class="qa-reply-trigger qa-reply-trigger--sub" @click.stop="openReply(q, r)">
                        <van-icon name="chat-o" /> 回复
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            </div>

            <div v-else class="qa-empty">
              <span class="qa-empty__mark">Q</span>
              <p class="qa-empty__text">还没有人提问，成为第一个吧。</p>
              <button type="button" class="qa-empty__btn" @click="showAsk = true">我要提问</button>
            </div>
          </div>
        </van-tab>
      </van-tabs>
        </div>
      </div>

      <!-- 提问弹窗 -->
      <van-dialog
        v-model:show="showAsk"
        title="向买过的人提问"
        class="qa-ask-dialog"
        :close-on-click-overlay="!qaSubmitting"
      >
        <template #default>
          <div class="qa-ask">
            <p class="qa-ask__hint">说说身高、体重或穿着场景，更容易得到准确回答。</p>
            <textarea
              v-model="askContent"
              class="qa-ask__textarea"
              maxlength="200"
              rows="4"
              placeholder="例如：身高 165、体重 52，这件大衣选 S 还是 M？"
            />
            <div class="qa-ask__count">{{ askContent.length }} / 200</div>
          </div>
        </template>
        <template #footer>
          <div class="qa-ask__actions">
            <van-button class="qa-ask__cancel" block :disabled="qaSubmitting" @click="showAsk = false">取消</van-button>
            <van-button class="qa-ask__submit" block type="primary" :loading="qaSubmitting" @click="submitQA">提交问题</van-button>
          </div>
        </template>
      </van-dialog>

      <!-- 回复弹窗 -->
      <van-dialog
        v-model:show="showReply"
        :title="replyTitle"
        class="qa-ask-dialog"
        :close-on-click-overlay="!replySubmitting"
      >
        <template #default>
          <div class="qa-ask">
            <p class="qa-ask__hint">说说你的穿着体验，给其他人一个参考。</p>
            <textarea
              v-model="replyContent"
              class="qa-ask__textarea qa-reply__textarea"
              maxlength="200"
              rows="3"
              :placeholder="replyPlaceholder"
            />
            <div class="qa-ask__count">{{ replyContent.length }} / 200</div>
          </div>
        </template>
        <template #footer>
          <div class="qa-ask__actions">
            <van-button class="qa-ask__cancel" block :disabled="replySubmitting" @click="showReply = false">取消</van-button>
            <van-button class="qa-ask__submit" block type="primary" :loading="replySubmitting" @click="submitReply">
              {{ replySubmitText }}
            </van-button>
          </div>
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

      <van-action-bar class="pd-actions" :class="{ 'is-hidden': barHidden }">
        <div class="pd-actions__tools">
          <button type="button" class="pd-tool" @click="contactShop">
            <span class="pd-tool__icon"><EditorialIcon name="chat" :size="19" /></span>
            <span class="pd-tool__text">客服</span>
          </button>
          <button type="button" class="pd-tool" @click="router.push('/cart')">
            <span class="pd-tool__icon">
              <EditorialIcon name="bag" :size="19" />
              <em v-if="cart.count > 0" class="pd-tool__badge">{{ cart.count }}</em>
            </span>
            <span class="pd-tool__text">购物袋</span>
          </button>
          <button
            type="button"
            class="pd-tool"
            :class="{ 'is-fav': isFav, 'heart-beat': favBeat }"
            @click="toggleFav"
          >
            <span class="pd-tool__icon"><EditorialIcon name="heart" :size="19" /></span>
            <span class="pd-tool__text">{{ isFav ? '已收藏' : '收藏' }}</span>
          </button>
        </div>
        <span class="pd-actions__rule" aria-hidden="true"></span>
        <div class="pd-actions__buy">
          <button type="button" class="pd-buy pd-buy--line" :disabled="product.stock === 0" @click="openSku('cart')">
            加入购物袋
          </button>
          <button type="button" class="pd-buy pd-buy--solid" :disabled="product.stock === 0" @click="buyNow">
            {{ buySeckill ? '马上抢' : '立即购买' }}
          </button>
        </div>
      </van-action-bar>

      <van-popup v-model:show="showSku" position="bottom" class="sku-popup">
        <div class="sku-top">
          <span class="eyebrow">SELECT</span>
          <span class="sku-top__title font-display">选择规格</span>
          <button type="button" class="sku-close" aria-label="关闭" @click="showSku = false">
            <EditorialIcon name="close" :size="18" />
          </button>
        </div>
        <div class="sku-head">
          <img ref="skuImgRef" :src="currentImage" :alt="product.name" loading="lazy" />
          <div class="sku-info">
            <div class="sku-price"><PriceTag :value="currentPrice" :original="product.original_price" size="lg" /></div>
            <div class="sku-stock">现货 {{ currentStock }} 件</div>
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
          <van-button block type="danger" :disabled="hasSku && (!allSelected || currentStock === 0)" @click="onSkuConfirm">
            {{ skuMode === 'cart' ? '加入购物袋' : '立即购买' }}
          </van-button>
        </div>
      </van-popup>
    </template>
  </div>
</template>

<style scoped>
.detail {
  /* 给底部固定操作栏留出空间，避免最后一行参数/评价被压住 */
  padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
}
.pd-layout,
.pd-gallery,
.pd-body {
  display: contents;
}
.pd-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 44px;
  padding: 0 var(--gutter);
  background: var(--bg);
  border-bottom: 1px solid var(--border-1);
}
.pd-bar__back,
.pd-bar__share {
  border: 0;
  background: transparent;
  padding: 4px 0;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--text-3);
  cursor: pointer;
}
.pd-bar__back { display: inline-flex; align-items: center; color: var(--text-2); }
.pd-bar__title {
  flex: 1;
  text-align: center;
  font-size: 11px;
  letter-spacing: 0.2em;
  color: var(--text-4);
}
.detail :deep(.van-action-bar) {
  align-items: stretch;
  justify-content: center;
  height: auto;
  min-height: 0;
  gap: 0;
  border-top: 1px solid var(--border-1);
  background: var(--bg);
  padding: 8px var(--gutter);
  padding-bottom: calc(8px + env(safe-area-inset-bottom, 0px));
  /* 只有真实控件接收点击：栏内留白不吞掉列表里探出来的“回复”按钮 */
  pointer-events: none;
  transition: transform 0.24s ease, opacity 0.24s ease;
}
.detail :deep(.van-action-bar) > * { pointer-events: auto; }
.detail :deep(.van-action-bar.is-hidden) {
  transform: translateY(110%);
  opacity: 0;
  pointer-events: none;
}
.detail :deep(.van-action-bar.is-hidden) > * { pointer-events: none; }
.pd-actions__tools {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}
.pd-tool {
  width: 44px;
  height: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--text-3);
  font-family: inherit;
  cursor: pointer;
  transition: color var(--duration-base) ease;
}
.pd-tool:hover,
.pd-tool.is-fav {
  color: var(--brand);
}
.pd-tool__icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
}
.pd-tool.is-fav .pd-tool__icon :deep(svg) {
  fill: currentColor;
}
.pd-tool__text {
  font-family: var(--font-serif);
  font-size: 9px;
  line-height: 1.2;
  letter-spacing: 0.08em;
  white-space: nowrap;
}
.pd-tool__badge {
  position: absolute;
  top: -6px;
  right: -7px;
  min-width: 13px;
  height: 13px;
  padding: 0 3px;
  background: var(--brand);
  color: var(--bg);
  font-family: var(--font-mono);
  font-size: 7px;
  font-style: normal;
  line-height: 13px;
  text-align: center;
}
.pd-actions__rule {
  width: 1px;
  align-self: center;
  height: 24px;
  margin: 0 8px 0 4px;
  background: var(--border-1);
}
.pd-actions__buy {
  display: flex;
  flex: 1;
  align-items: stretch;
  gap: 8px;
  min-width: 0;
  max-width: 360px;
}
.pd-buy {
  flex: 1;
  min-width: 0;
  height: 48px;
  padding: 0 6px;
  border: 1px solid var(--text-1);
  border-radius: 0;
  background: transparent;
  color: var(--text-1);
  font-family: var(--font-serif);
  font-size: 11px;
  letter-spacing: 0.06em;
  white-space: nowrap;
  cursor: pointer;
  transition: background var(--duration-base) ease, color var(--duration-base) ease, opacity var(--duration-base) ease;
}
.pd-buy--solid {
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
}
.pd-buy:hover:not(:disabled) {
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
}
.pd-buy--solid:hover:not(:disabled) {
  background: var(--brand-deep);
  border-color: var(--brand-deep);
}
.pd-buy:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
@media (max-width: 340px) {
  .pd-tool {
    width: 40px;
  }
  .pd-buy {
    padding: 0 4px;
    font-size: 10.5px;
    letter-spacing: 0.04em;
  }
}
@media (min-width: 768px) {
  .pd-tool {
    width: 64px;
    height: 56px;
    gap: 7px;
  }
  .pd-tool__icon :deep(svg) {
    width: 21px;
    height: 21px;
  }
  .pd-tool__text {
    font-size: 10px;
  }
  .pd-actions__rule {
    margin: 0 16px 0 10px;
  }
  .pd-actions__buy {
    max-width: 400px;
  }
  .pd-buy {
    flex: 1;
    height: 48px;
    font-size: 13px;
  }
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
}
@media (min-width: 1024px) {
  .detail {
    padding-bottom: calc(120px + env(safe-area-inset-bottom, 0px));
  }
  .pd-layout {
    display: grid;
    grid-template-columns: minmax(0, 1.08fr) minmax(400px, 0.92fr);
    column-gap: clamp(48px, 6vw, 96px);
    max-width: 1440px;
    margin: 0 auto;
    padding: 0 clamp(32px, 4vw, 64px);
    align-items: start;
  }
  .pd-gallery {
    display: block;
    position: sticky;
    top: calc(var(--header-h) + 20px);
    align-self: start;
  }
  .album {
    height: clamp(420px, calc(100vh - 280px), 720px);
    aspect-ratio: auto;
    background: var(--fill-2);
  }
  .album img {
    height: 100%;
    aspect-ratio: auto;
    object-fit: contain;
  }
  .album-thumbs {
    padding: 12px 0 0;
  }
  .album-thumb {
    flex-basis: 56px;
  }
  .pd-body {
    display: block;
    min-width: 0;
    padding-top: 6px;
  }
  .ed-info {
    background: transparent;
    padding: 0 0 20px;
  }
  .ed-title {
    font-size: clamp(30px, 3vw, 40px);
  }
  .ed-facts {
    column-gap: 28px;
  }
  .tabs {
    margin-top: 18px;
  }
}
.album-thumbs {
  display: flex;
  gap: 8px;
  padding: 10px var(--gutter) 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.album-thumbs::-webkit-scrollbar { display: none; }
.album-thumb {
  flex: 0 0 52px;
  padding: 0;
  border: 1px solid transparent;
  background: transparent;
  opacity: 0.55;
  cursor: pointer;
  transition: opacity 0.2s, border-color 0.2s;
}
.album-thumb img {
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
  display: block;
}
.album-thumb.active {
  opacity: 1;
  border-color: var(--text-1);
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
  padding: 20px var(--gutter) 28px;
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
.ed-info {
  background: var(--bg);
  padding: 22px 20px 24px;
}
.ed-seckill {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 12px;
  margin-bottom: 16px;
  background: var(--brand-soft-2);
  border: 1px solid var(--brand-soft);
  border-radius: var(--radius-xs);
}
.ed-seckill__tag {
  font-size: var(--fs-11);
  letter-spacing: 0.14em;
  color: var(--brand-deep);
}
.ed-seckill__price {
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 300;
  color: var(--brand-deep);
  font-variant-numeric: lining-nums tabular-nums;
}
.ed-seckill__old {
  font-size: 12px;
  color: var(--text-5);
  text-decoration: line-through;
}
.ed-seckill__cd {
  margin-left: auto;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--brand-deep);
  font-variant-numeric: tabular-nums;
}
.ed-seckill__stock {
  flex-basis: 100%;
  font-size: 11px;
  color: var(--text-4);
  letter-spacing: 0.06em;
}
.ed-brand {
  font-size: 10px;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--text-4);
}
.ed-title {
  margin: 10px 0 0;
  font-size: 26px;
  font-weight: 300;
  line-height: 1.28;
  letter-spacing: -0.01em;
  color: var(--text-1);
}
.ed-note {
  margin-top: 8px;
  font-size: 12px;
  letter-spacing: 0.04em;
  color: var(--text-4);
}
.ed-dot { margin: 0 6px; color: var(--text-5); }
.ed-price-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 0 16px;
  border-bottom: 1px solid var(--border-1);
}
.ed-stock {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--text-4);
}
.ed-facts {
  margin: 0;
  padding: 4px 0 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 20px;
}
.ed-fact {
  padding: 12px 0;
  border-bottom: 1px solid var(--border-1);
}
.ed-fact dt {
  font-size: 10px;
  letter-spacing: 0.16em;
  color: var(--text-5);
}
.ed-fact dd {
  margin: 5px 0 0;
  font-size: 13px;
  color: var(--text-2);
  letter-spacing: 0.02em;
}
.ed-fact:nth-child(2n) { padding-left: 2px; }
.ed-select {
  width: 100%;
  margin-top: 18px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background-color: var(--surface);
  border: 1px solid var(--border-1);
  border-radius: var(--radius-xs);
  color: var(--text-2);
  font-family: inherit;
  cursor: pointer;
}
.ed-select__label {
  font-size: 10px;
  letter-spacing: 0.16em;
  color: var(--text-5);
}
.ed-select__value {
  flex: 1;
  text-align: left;
  font-size: 13px;
  color: var(--text-1);
}
.tabs {
  margin-top: 0;
}
.tabs :deep(.van-tabs__wrap) {
  border-top: 1px solid var(--border-1);
  border-bottom: 1px solid var(--border-1);
}
.tabs :deep(.van-tab) {
  font-family: var(--font-body);
  font-size: 12px;
  letter-spacing: 0.08em;
  padding: 0 6px;
  color: var(--text-4);
}
.tabs :deep(.van-tab--active) {
  color: var(--text-1);
}
.tabs :deep(.van-tabs__line) {
  width: 18px;
  height: 1.5px;
  bottom: 4px;
  background: var(--brand-deep);
  border-radius: 0;
}
.ed-params {
  margin: 0;
  padding: 8px 20px 24px;
}
.ed-param {
  display: flex;
  gap: 24px;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-1);
}
.ed-param dt {
  flex: 0 0 64px;
  font-size: 10px;
  letter-spacing: 0.16em;
  color: var(--text-5);
  padding-top: 3px;
}
.ed-param dd {
  flex: 1;
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-2);
}
.desc {
  padding: 16px var(--gutter) 24px;
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.6;
}
.desc-img {
  width: 100%;
  display: block;
}
.sku-popup {
  background: var(--bg);
  padding-bottom: 16px;
  max-height: 86vh;
  overflow-y: auto;
}
.sku-top {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 18px 16px 0;
}
.sku-top__title {
  font-size: 17px;
  font-weight: 300;
  letter-spacing: 0.02em;
  color: var(--text-1);
}
.sku-close {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--text-3);
  cursor: pointer;
}
.sku-head {
  display: flex;
  gap: 14px;
  padding: 16px;
}
.sku-head img {
  width: 76px;
  height: 76px;
  border-radius: var(--radius-xs);
  object-fit: cover;
}
.sku-price {
  min-height: 22px;
}
.sku-stock {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 6px;
}
.sku-actions {
  padding: 16px;
}
.sku-actions :deep(.van-button) {
  border-radius: var(--radius-xs);
  letter-spacing: 0.12em;
  font-size: 13px;
  height: 44px;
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
  font-size: 10px;
  letter-spacing: 0.16em;
  color: var(--text-5);
  margin-bottom: 8px;
}
.spec-values {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.spec-tag {
  padding: 7px 14px;
  border-radius: var(--radius-xs);
  background: transparent;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  border: 1px solid var(--border-2);
  transition: border-color 0.18s var(--ease-out), color 0.18s var(--ease-out);
}
.spec-tag.active {
  color: var(--brand-deep);
  border-color: var(--brand);
  background: var(--brand-soft-2);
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
.review-box {
  padding: 14px var(--gutter) 24px;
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
.qa-box { padding-bottom: 8px; }
.qa-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 20px var(--gutter) 14px;
}
.qa-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 300;
  letter-spacing: 0.02em;
  color: var(--text-1);
}
.qa-sub { margin: 5px 0 0; font-size: 11px; line-height: 1.5; color: var(--text-4); }
.qa-head__count {
  flex: none;
  padding-bottom: 2px;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.04em;
  color: var(--text-4);
  white-space: nowrap;
}
.qa-askbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 var(--gutter);
  padding: 12px 12px 12px 14px;
  border: 1px solid var(--border-1);
  border-radius: 2px;
  background: var(--fill-1);
}
.qa-askbar__icon { display: flex; color: var(--brand); font-size: 16px; }
.qa-askbar__copy { flex: 1; min-width: 0; }
.qa-askbar__title { font-size: 13px; line-height: 1.4; color: var(--text-2); }
.qa-askbar__sub { margin-top: 2px; font-size: 10px; letter-spacing: 0.03em; color: var(--text-4); }
.qa-askbar__btn {
  flex: none;
  min-width: 72px;
  height: 38px;
  padding: 0 14px;
  border: 1px solid var(--brand-deep);
  border-radius: 2px;
  background: transparent;
  color: var(--brand-deep);
  font-family: var(--font-body);
  font-size: 12px;
  letter-spacing: 0.08em;
  cursor: pointer;
}
.qa-askbar__btn:hover { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
.qa-list { padding: 4px var(--gutter) 0; }
.qa-item { padding: 18px 0 20px; border-bottom: 1px solid var(--border-1); }
.qa-item:last-child { border-bottom: none; }
.qa-q { display: flex; gap: 10px; }
.qa-mark {
  flex: none;
  width: 16px;
  padding-top: 2px;
  font-family: var(--font-display);
  font-size: 11px;
  line-height: 1.4;
  letter-spacing: 0.06em;
  color: var(--brand);
}
.qa-mark--a { color: var(--text-4); }
.qa-q__main, .qa-a__main { flex: 1; min-width: 0; }
.qa-q__text {
  margin: 0;
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 300;
  line-height: 1.55;
  color: var(--text-1);
  word-break: break-word;
}
.qa-q__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  font-size: 10px;
  letter-spacing: 0.04em;
  color: var(--text-4);
}
.qa-dot { color: var(--border-2); }
.qa-a {
  display: flex;
  gap: 10px;
  margin: 12px 0 0 26px;
  padding: 12px 14px;
  border-left: 1px solid var(--brand);
  border-radius: 0 2px 2px 0;
  background: var(--fill-1);
}
.qa-a__by { margin-bottom: 4px; font-size: 10px; letter-spacing: 0.06em; color: var(--brand-deep); }
.qa-a__text { margin: 0; font-size: 13px; line-height: 1.65; color: var(--text-2); word-break: break-word; }
.qa-a__foot { display: flex; align-items: center; gap: 12px; margin-top: 8px; }
.qa-reply-trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  /* 点击热区放大到 ~55×30，负外边距抵消，视觉位置不变 */
  padding: 7px 8px;
  margin: -7px 0 -7px -8px;
  border: 0;
  border-radius: 2px;
  background: none;
  color: var(--text-4);
  font-family: var(--font-body);
  font-size: 11px;
  letter-spacing: 0.04em;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.qa-reply-trigger .van-icon { font-size: 12px; }
.qa-reply-trigger:hover { color: var(--brand-deep); }
.qa-a__reply-count { font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.03em; color: var(--text-4); }
.qa-thread {
  margin: 8px 0 0 52px;
  padding-left: 12px;
  border-left: 1px solid var(--border-1);
}
.qa-reply { padding: 8px 0; }
.qa-reply + .qa-reply { border-top: 1px solid var(--border-1); }
.qa-reply__head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 10px; letter-spacing: 0.04em; }
.qa-reply__by { color: var(--text-3); }
.qa-reply__to { color: var(--text-4); }
.qa-reply__to-name { color: var(--text-3); }
.qa-reply__dot { color: var(--border-2); }
.qa-reply__time { font-family: var(--font-mono); color: var(--text-4); }
.qa-reply__text { margin: 4px 0 0; font-size: 12px; line-height: 1.65; color: var(--text-2); word-break: break-word; }
.qa-reply__foot { margin-top: 4px; }
.qa-reply-trigger--sub { font-size: 10px; color: var(--text-4); }
.qa-reply-trigger--sub .van-icon { font-size: 11px; }
/* 问题行右侧的“回复提问”：回复对象是提问人 */
.qa-reply-trigger--q {
  margin-left: auto;
  margin-right: -7px;
  padding: 5px 7px;
  margin-top: -5px;
  margin-bottom: -5px;
  font-size: 10px;
  color: var(--text-4);
}
.qa-reply-trigger--q .van-icon { font-size: 11px; }
.qa-reply__textarea { min-height: 84px; }
.qa-a--pending {
  align-items: center;
  border-left-color: var(--border-2);
  background: transparent;
  color: var(--text-4);
  font-size: 11px;
  letter-spacing: 0.04em;
}
.qa-a__main--pending { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.qa-empty { padding: 36px var(--gutter) 28px; text-align: center; }
.qa-empty__mark { display: block; font-family: var(--font-display); font-size: 28px; line-height: 1; color: var(--border-2); }
.qa-empty__text { margin: 10px 0 14px; font-size: 12px; color: var(--text-4); }
.qa-empty__btn {
  height: 38px;
  padding: 0 18px;
  border: 1px solid var(--brand-deep);
  border-radius: 2px;
  background: transparent;
  color: var(--brand-deep);
  font-size: 12px;
  letter-spacing: 0.08em;
  cursor: pointer;
}
/* 提问弹窗：按钮分栏、各占一半，避免挤在左下角 */
:global(.qa-ask-dialog) {
  width: min(348px, calc(100vw - 40px));
  overflow: hidden;
  border-radius: 2px;
  background: var(--bg);
}
:global(.qa-ask-dialog .van-dialog__header) {
  padding: 22px 20px 8px;
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 300;
  letter-spacing: 0.02em;
  color: var(--text-1);
}
:global(.qa-ask-dialog .van-dialog__content) { padding: 0 20px; }
.qa-ask__hint { margin: 0 0 10px; font-size: 11px; line-height: 1.6; color: var(--text-4); }
.qa-ask__textarea {
  display: block;
  width: 100%;
  min-height: 108px;
  padding: 11px 12px;
  border: 1px solid var(--border-2);
  border-radius: 2px;
  background: var(--surface);
  color: var(--text-1);
  font-family: var(--font-body);
  font-size: 13px;
  line-height: 1.6;
  resize: none;
  outline: none;
}
.qa-ask__textarea:focus { border-color: var(--brand-deep); }
.qa-ask__textarea::placeholder { color: var(--text-4); }
.qa-ask__count { margin-top: 6px; text-align: right; font-family: var(--font-mono); font-size: 10px; color: var(--text-4); }
.qa-ask__actions { display: flex; gap: 10px; width: 100%; padding: 4px 20px 20px; }
.qa-ask__actions :deep(.van-button) { flex: 1; height: 42px; border-radius: 2px; font-size: 13px; letter-spacing: 0.06em; }
.qa-ask__cancel { background: transparent !important; border: 1px solid var(--border-2) !important; color: var(--text-2) !important; }
.qa-ask__submit { background: var(--action-solid-bg) !important; border: 0 !important; color: var(--action-solid-fg) !important; }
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
