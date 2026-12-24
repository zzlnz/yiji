<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getSeckillList, getProducts } from '@/api/shop'

const router = useRouter()

// 直播商品：秒杀进行中 + 热销商品
const products = ref([])
const seckill = ref([])
const activeSk = computed(() => seckill.value.find(s => s.status === 'active') || null)

// 直播间状态
const viewers = ref(12834)
const likes = ref(0)
const countdown = ref(0)
const caption = ref('宝宝们下午好～欢迎来到衣集好物直播间！')

const captions = [
  '宝宝们下午好～欢迎来到衣集好物直播间！',
  '今天这款智利车厘子 JJ 级大果，直播间秒杀价只要 16.8！',
  '点击下方小黄车就能下单，库存不多手慢无～',
  '这件法式复古连衣裙，显瘦又显气质，88 元带走！',
  '关注主播不迷路，整点还有专属福利券掉落哦！',
  '宝宝们有想看的款可以打在公屏上，主播一一试穿讲解～'
]
let capIdx = 0

// 弹幕
const danmakus = ref([])
const inputText = ref('')
let dmId = 0
const dmPool = [
  '这个也太划算了吧！', '已下单，坐等收货', '主播声音好好听', '车厘子还有货吗',
  '关注了关注了', '这个颜色显白吗', '库存还有多少呀', '拍了拍了',
  '质量怎么样', '比超市便宜好多', '链接在哪呢', '给主播点赞',
  '新人报道', '这件我买过，质量不错', '秒杀价真香', '冲冲冲'
]
const userNames = ['小可爱', '剁手达人', '甜甜圈', '路人甲', '喵喵酱', '买手阿姨', '学生党', '宝妈一枚']

const tempTimers = new Set()
const trackTimeout = (fn, ms) => {
  const id = setTimeout(() => {
    tempTimers.delete(id)
    fn()
  }, ms)
  tempTimers.add(id)
  return id
}

const spawnDanmaku = text => {
  const id = ++dmId
  const top = 10 + Math.random() * 50
  const dur = 7 + Math.random() * 5
  const color = ['#f2ede4', '#e8d9cd', '#d9b79e', '#cf8a63'][Math.floor(Math.random() * 4)]
  danmakus.value.push({ id, text, top, dur, color })
  trackTimeout(() => { danmakus.value = danmakus.value.filter(d => d.id !== id) }, dur * 1000 + 300)
}
const sendDanmaku = () => {
  const t = inputText.value.trim()
  if (!t) return
  spawnDanmaku(`我：${t}`)
  inputText.value = ''
}

// 点赞飘心
const hearts = ref([])
let heartId = 0
const popHeart = e => {
  likes.value += 1
  const x = e?.clientX ?? window.innerWidth / 2
  const y = e?.clientY ?? window.innerHeight - 120
  const id = ++heartId
  const drift = (Math.random() - 0.5) * 100
  hearts.value.push({ id, x, y, drift })
  trackTimeout(() => { hearts.value = hearts.value.filter(h => h.id !== id) }, 1500)
}
const likeOnce = e => { e?.stopPropagation?.(); popHeart(e) }

const fmtCd = sec => {
  sec = Math.max(0, Math.floor(sec))
  const h = String(Math.floor(sec / 3600)).padStart(2, '0')
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}

// 商品托盘：默认只露一排，上滑展开 / 下滑收起
const productsExpanded = ref(false)
const toggleProducts = () => { productsExpanded.value = !productsExpanded.value }
let pdTouch = null
const onPdTouchStart = e => {
  const t = e.touches?.[0]
  if (!t) return
  pdTouch = { x: t.clientX, y: t.clientY }
}
const onPdTouchEnd = e => {
  if (!pdTouch) return
  const t = e.changedTouches?.[0]
  if (!t) { pdTouch = null; return }
  const dx = t.clientX - pdTouch.x
  const dy = t.clientY - pdTouch.y
  pdTouch = null
  if (Math.abs(dx) > Math.abs(dy)) return
  if (dy < -32) productsExpanded.value = true
  else if (dy > 32) productsExpanded.value = false
}

// 定时器
let dmTimer = null, capTimer = null, tickTimer = null
const tick = () => {
  if (countdown.value > 0) countdown.value -= 1
  viewers.value += Math.floor(Math.random() * 4)
}

const goProduct = p => {
  if (p.seckillId) router.push(`/product/${p.id}?seckill=${p.seckillId}`)
  else router.push(`/product/${p.id}`)
}

onMounted(async () => {
  try {
    const [sk, hot] = await Promise.all([
      getSeckillList().catch(() => []),
      getProducts({ isHot: 1, limit: 6 }).catch(() => [])
    ])
    seckill.value = sk || []
    if (activeSk.value) countdown.value = activeSk.value.countdown
    const skItems = seckill.value
      .filter(s => s.status === 'active')
      .map(s => ({
        id: s.product_id, name: s.product_name, image: s.product_image,
        price: Number(s.seckill_price), origin: Number(s.original_price),
        seckillId: s.id, tag: '直播秒杀'
      }))
    const hotItems = (hot || []).map(p => ({
      id: p.id, name: p.name, image: p.image,
      price: Number(p.price), origin: Number(p.original_price) || Number(p.price),
      tag: '直播热销'
    }))
    const seen = new Set()
    products.value = [...skItems, ...hotItems].filter(p => {
      if (seen.has(p.id)) return false
      seen.add(p.id)
      return true
    }).slice(0, 8)
  } catch { /* 忽略，仍可看直播氛围 */ }
  // 初始弹幕
  for (let i = 0; i < 5; i++) trackTimeout(() => spawnDanmaku(`${userNames[Math.floor(Math.random()*userNames.length)]}：${dmPool[Math.floor(Math.random()*dmPool.length)]}`), i * 700)
  dmTimer = setInterval(() => {
    spawnDanmaku(`${userNames[Math.floor(Math.random()*userNames.length)]}：${dmPool[Math.floor(Math.random()*dmPool.length)]}`)
  }, 1500)
  capTimer = setInterval(() => {
    capIdx = (capIdx + 1) % captions.length
    caption.value = captions[capIdx]
  }, 4500)
  tickTimer = setInterval(tick, 1000)
})
onUnmounted(() => {
  clearInterval(dmTimer); clearInterval(capTimer); clearInterval(tickTimer)
  tempTimers.forEach(id => clearTimeout(id))
  tempTimers.clear()
})
</script>

<template>
  <div class="live" @click.self="popHeart">
    <!-- 动效背景 -->
    <div class="bg">
      <div class="bg-grad"></div>
      <div class="bg-spots"></div>
      <div class="bg-scan"></div>
    </div>

    <!-- 顶栏 -->
    <div class="topbar" @click.stop>
      <div class="tb-left">
        <div class="avatar">微</div>
        <div class="host-info">
          <div class="host-name">衣集好物官 <span class="live-dot">LIVE</span></div>
          <div class="host-meta">{{ viewers.toLocaleString() }} 观看</div>
        </div>
        <button class="follow" @click="showToast('已关注主播（模拟）')">+ 关注</button>
      </div>
      <van-icon name="cross" class="close" @click="router.back()" />
    </div>

    <!-- 秒杀倒计时 -->
    <div v-if="activeSk" class="sk-chip" @click.stop>
      <span class="sk-tag">LIVE 秒杀</span>
      <span class="sk-name">{{ activeSk.product_name }}</span>
      <span class="sk-price">¥{{ Number(activeSk.seckill_price).toFixed(2) }}</span>
      <span class="sk-cd">{{ fmtCd(countdown) }}</span>
    </div>

    <!-- 主播讲解卡 -->
    <div class="caption" @click.stop>
      <span class="cap-ic">LIVE</span>{{ caption }}
    </div>

    <!-- 弹幕层 -->
    <div class="danmaku">
      <div
        v-for="d in danmakus" :key="d.id" class="dm"
        :style="{ top: d.top + '%', animationDuration: d.dur + 's', color: d.color }"
      >{{ d.text }}</div>
    </div>

    <!-- 点赞飘心 -->
    <div class="hearts">
      <span
        v-for="h in hearts" :key="h.id" class="heart"
        :style="{ left: h.x + 'px', top: h.y + 'px', '--drift': h.drift + 'px' }"
      >❤</span>
    </div>

    <!-- 直播商品清单 -->
    <div
      class="products"
      :class="{ 'is-collapsed': !productsExpanded, 'is-expanded': productsExpanded }"
      @click.stop
      @touchstart.passive="onPdTouchStart"
      @touchend="onPdTouchEnd"
    >
      <button
        type="button"
        class="pd-grab"
        :aria-expanded="productsExpanded"
        aria-label="展开或收起直播商品"
        @click.stop="toggleProducts"
      >
        <span></span>
      </button>
      <div class="pd-head">
        <span class="pd-title">
          LIVE / 直播好物
          <button type="button" class="pd-hint" @click.stop="toggleProducts">
            {{ productsExpanded ? '下滑收起' : '上滑展开' }}
          </button>
        </span>
        <span class="pd-more" @click="router.push('/seckill')">更多 ›</span>
      </div>
      <div class="pd-scroll">
        <div v-for="p in products" :key="p.id" class="pd-card" @click="goProduct(p)">
          <img :src="p.image" :alt="p.name" loading="lazy" />
          <div class="pd-info">
            <span class="pd-tag">{{ p.tag }}</span>
            <div class="pd-name">{{ p.name }}</div>
            <div class="pd-price">
              <span class="now">¥{{ p.price.toFixed(2) }}</span>
              <span class="old">¥{{ p.origin.toFixed(2) }}</span>
            </div>
          </div>
          <div class="pd-btn">抢购</div>
        </div>
        <div v-if="!products.length" class="pd-empty">正在补货中…</div>
      </div>
    </div>

    <!-- 底部输入 + 点赞 -->
    <div class="bottom" @click.stop>
      <input v-model="inputText" class="dm-input" placeholder="说点什么…" maxlength="30" @keyup.enter="sendDanmaku" />
      <button class="send" @click="sendDanmaku">发送</button>
      <div class="like-btn" @click="likeOnce">
        <van-icon name="like" />
        <span class="like-num">{{ likes > 9999 ? (likes/10000).toFixed(1) + 'w' : likes }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.live {
  position: fixed;
  inset: 0;
  background: #14120e;
  overflow: hidden;
  color: #f2ede4;
}

/* 背景：暖炭底 + 极轻的光晕 */
.bg { position: absolute; inset: 0; z-index: 0; overflow: hidden; }
.bg-grad {
  position: absolute; inset: -20%;
  background:
    radial-gradient(circle at 28% 18%, rgba(166,83,47,.20), transparent 55%),
    radial-gradient(circle at 76% 72%, rgba(127,61,34,.16), transparent 55%),
    linear-gradient(150deg, #1a1712, #14120e 55%, #171310);
}
.bg-spots {
  position: absolute; inset: 0;
  background-image:
    radial-gradient(circle at 20% 30%, rgba(232,217,205,.10) 0 1px, transparent 1.5px),
    radial-gradient(circle at 70% 60%, rgba(232,217,205,.08) 0 1px, transparent 1.5px);
  background-size: 160px 160px, 220px 220px;
}
.bg-scan { display: none; }

/* 顶栏 */
.topbar {
  position: absolute; top: 14px; left: var(--gutter, 16px); right: var(--gutter, 16px); z-index: 20;
  display: flex; align-items: center; justify-content: space-between;
}
.tb-left {
  display: flex; align-items: center; gap: 10px;
  background: rgba(20,18,14,.55);
  border: 1px solid rgba(232,217,205,.16);
  padding: 5px 12px 5px 5px;
  backdrop-filter: blur(8px);
}
.avatar {
  width: 34px; height: 34px;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-display);
  font-size: 16px;
  background: #3a2c22;
  color: #e8d9cd;
}
.host-info { line-height: 1.2; }
.host-name {
  font-size: 12px;
  letter-spacing: .04em;
  display: flex; align-items: center; gap: 6px;
}
.live-dot {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: .08em;
  color: #e2b092;
  border: 1px solid rgba(226,176,146,.55);
  padding: 1px 4px;
  animation: blink 1.8s infinite;
}
@keyframes blink { 50% { opacity: .4; } }
.host-meta { font-size: 9px; color: rgba(242,237,228,.55); margin-top: 2px; }
.follow {
  margin-left: 4px;
  background: transparent;
  color: #e2b092;
  border: 1px solid rgba(226,176,146,.5);
  padding: 4px 9px;
  font-family: inherit;
  font-size: 10px;
  cursor: pointer;
}
.close {
  font-size: 18px;
  color: #f2ede4;
  background: rgba(20,18,14,.55);
  border: 1px solid rgba(232,217,205,.16);
  padding: 7px;
  border-radius: 50%;
}

/* 秒杀条 */
.sk-chip {
  position: absolute; top: 66px; left: var(--gutter, 16px); right: var(--gutter, 16px); z-index: 18;
  display: flex; align-items: center; gap: 10px;
  background: rgba(20,18,14,.6);
  border: 1px solid rgba(232,217,205,.16);
  padding: 9px 12px;
  backdrop-filter: blur(8px);
  font-size: 10px;
}
.sk-tag { color: #e2b092; font-family: var(--font-mono); font-size: 8px; letter-spacing: .1em; }
.sk-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgba(242,237,228,.75); }
.sk-price { color: #e2b092; font-family: var(--font-display); font-size: 15px; }
.sk-cd { font-family: var(--font-mono); font-size: 10px; color: rgba(242,237,228,.6); font-variant-numeric: tabular-nums; }

/* 讲解条 */
.caption {
  position: absolute; top: 112px; left: var(--gutter, 16px); right: var(--gutter, 16px); z-index: 15;
  padding: 10px 0 10px 12px;
  border-left: 1px solid #a6532f;
  background: linear-gradient(90deg, rgba(20,18,14,.55), rgba(20,18,14,0));
  font-size: 12px;
  line-height: 1.7;
  color: rgba(242,237,228,.85);
}
.cap-ic {
  margin-right: 8px;
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: .12em;
  color: #e2b092;
}

/* 弹幕 */
.danmaku { position: absolute; inset: 150px 0 0 0; z-index: 10; overflow: hidden; pointer-events: none; }
.dm {
  position: absolute; left: 100%; white-space: nowrap;
  font-size: 12px;
  text-shadow: 0 1px 2px rgba(0,0,0,.7);
  animation-name: dmMove; animation-timing-function: linear; animation-fill-mode: forwards;
}
@keyframes dmMove { from { transform: translateX(0); } to { transform: translateX(calc(-100vw - 100%)); } }

/* 飘心 */
.hearts { position: absolute; inset: 0; z-index: 25; pointer-events: none; }
.heart {
  position: absolute; font-size: 22px; color: #cf8a63;
  animation: heartRise 1.5s ease-out forwards;
}
@keyframes heartRise {
  0% { opacity: 1; transform: translate(-50%, -50%) scale(.6); }
  100% { opacity: 0; transform: translate(calc(-50% + var(--drift)), -150px) scale(1.5); }
}

/* 商品清单 */
.products {
  position: absolute; left: 0; right: 0; bottom: 58px; z-index: 16;
  background: rgba(23,21,15,.92);
  border-top: 1px solid rgba(232,217,205,.16);
  padding: 12px var(--gutter, 16px) 14px;
  backdrop-filter: blur(10px);
  overflow: hidden;
  max-height: 168px;
  transition: max-height var(--duration-slow, .35s) var(--ease-out, ease);
}
.products.is-expanded { max-height: 360px; }
.pd-grab {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 10px;
  margin: -6px 0 4px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.pd-grab span {
  width: 28px;
  height: 1px;
  background: rgba(242,237,228,.26);
  transition: background var(--duration-base) ease;
}
.pd-grab:hover span { background: rgba(226,176,146,.7); }
.pd-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 10px; }
.pd-title { font-family: var(--font-mono); font-size: 9px; letter-spacing: .14em; color: rgba(242,237,228,.8); }
.pd-hint {
  margin-left: 8px;
  padding: 0;
  border: 0;
  background: none;
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: .05em;
  color: rgba(242,237,228,.38);
  cursor: pointer;
}
.pd-hint:hover { color: #e2b092; }
.pd-more { font-size: 10px; color: #e2b092; cursor: pointer; }
.pd-scroll { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 2px; scrollbar-width: none; }
.pd-scroll::-webkit-scrollbar { display: none; }
.pd-card {
  position: relative;
  flex: 0 0 100px;
  width: 100px;
  min-width: 100px;
  display: flex; flex-direction: column;
  cursor: pointer;
}
.pd-card img {
  width: 100%;
  height: auto;
  aspect-ratio: 3 / 4;
  object-fit: cover;
  object-position: 50% 16%;
  background: #222;
  display: block;
}
.pd-info { padding: 8px 0 0; }
.products.is-collapsed .pd-card {
  flex: 0 0 80px;
  width: 80px;
  min-width: 80px;
}
.products.is-collapsed .pd-card img { height: 107px; }
.products.is-collapsed .pd-info {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 22px 6px 6px;
  background: linear-gradient(180deg, transparent, rgba(20,18,14,.76));
  pointer-events: none;
}
.products.is-collapsed .pd-tag,
.products.is-collapsed .pd-price,
.products.is-collapsed .pd-btn { display: none; }
.products.is-collapsed .pd-name {
  margin: 0;
  font-size: 9px;
  line-height: 1.4;
  color: #f2ede4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pd-tag {
  display: inline-block;
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: .08em;
  color: #e2b092;
  border: 1px solid rgba(226,176,146,.35);
  padding: 1px 4px;
}
.pd-name {
  font-size: 11px;
  margin: 6px 0 4px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  color: rgba(242,237,228,.82);
}
.pd-price { display: flex; align-items: baseline; gap: 6px; }
.pd-price .now { color: #f2ede4; font-family: var(--font-display); font-size: 15px; }
.pd-price .old { font-size: 9px; color: rgba(242,237,228,.4); text-decoration: line-through; }
.pd-btn {
  margin-top: 8px;
  border: 1px solid rgba(226,176,146,.6);
  text-align: center;
  font-size: 10px;
  letter-spacing: .08em;
  color: #e2b092;
  padding: 5px 0;
}
.pd-empty { font-size: 11px; color: rgba(242,237,228,.5); padding: 16px 0; text-align: center; width: 100%; }

/* 底部 */
.bottom {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 17;
  display: flex; align-items: center; gap: 12px;
  padding: 10px var(--gutter, 16px) calc(10px + env(safe-area-inset-bottom));
  background: #14120e;
  border-top: 1px solid rgba(232,217,205,.12);
}
.dm-input {
  flex: 1;
  background: transparent;
  border: 0;
  border-bottom: 1px solid rgba(232,217,205,.3);
  padding: 7px 0;
  color: #f2ede4;
  font-family: inherit;
  font-size: 12px;
  outline: none;
  border-radius: 0;
}
.dm-input::placeholder { color: rgba(242,237,228,.35); }
.send {
  background: transparent;
  color: #e2b092;
  border: 0;
  padding: 6px 0;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: .08em;
  cursor: pointer;
}
.like-btn {
  display: flex; flex-direction: column; align-items: center;
  font-size: 18px; color: #cf8a63;
  width: 38px; height: 38px; justify-content: center;
}
.like-num { font-size: 8px; color: rgba(242,237,228,.6); line-height: 1; margin-top: 2px; }
</style>