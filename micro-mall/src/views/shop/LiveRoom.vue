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
const caption = ref('宝宝们下午好～欢迎来到微商城好物直播间！')

const captions = [
  '宝宝们下午好～欢迎来到微商城好物直播间！',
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

const spawnDanmaku = text => {
  const id = ++dmId
  const top = 10 + Math.random() * 50
  const dur = 7 + Math.random() * 5
  const color = ['#ffffff', '#ffe58f', '#ffadd2', '#b5f5ec', '#fff1b8', '#d3adf7'][Math.floor(Math.random() * 6)]
  danmakus.value.push({ id, text, top, dur, color })
  setTimeout(() => { danmakus.value = danmakus.value.filter(d => d.id !== id) }, dur * 1000 + 300)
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
  setTimeout(() => { hearts.value = hearts.value.filter(h => h.id !== id) }, 1500)
}
const likeOnce = e => { e?.stopPropagation?.(); popHeart(e) }

const fmtCd = sec => {
  sec = Math.max(0, Math.floor(sec))
  const h = String(Math.floor(sec / 3600)).padStart(2, '0')
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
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
    products.value = [...skItems, ...hotItems].slice(0, 8)
  } catch { /* 忽略，仍可看直播氛围 */ }
  // 初始弹幕
  for (let i = 0; i < 5; i++) setTimeout(() => spawnDanmaku(`${userNames[Math.floor(Math.random()*userNames.length)]}：${dmPool[Math.floor(Math.random()*dmPool.length)]}`), i * 700)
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
          <div class="host-name">微商城好物官 <span class="live-dot">LIVE</span></div>
          <div class="host-meta">{{ viewers.toLocaleString() }} 观看</div>
        </div>
        <button class="follow" @click="showToast('已关注主播（模拟）')">+ 关注</button>
      </div>
      <van-icon name="cross" class="close" @click="router.back()" />
    </div>

    <!-- 秒杀倒计时 -->
    <div v-if="activeSk" class="sk-chip" @click.stop>
      <span class="sk-tag">⚡ 直播秒杀</span>
      <span class="sk-name">{{ activeSk.product_name }}</span>
      <span class="sk-price">¥{{ Number(activeSk.seckill_price).toFixed(2) }}</span>
      <span class="sk-cd">{{ fmtCd(countdown) }}</span>
    </div>

    <!-- 主播讲解卡 -->
    <div class="caption" @click.stop>
      <span class="cap-ic">🎙️</span>{{ caption }}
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
    <div class="products" @click.stop>
      <div class="pd-head">
        <span class="pd-title">🛒 直播好物</span>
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
  position: fixed; inset: 0;
  background: #111;
  overflow: hidden;
  color: #fff;
  animation: liveIn 0.45s ease-out;
}
@keyframes liveIn { from { opacity: 0; transform: scale(1.06); } to { opacity: 1; transform: scale(1); } }

/* 动效背景 */
.bg { position: absolute; inset: 0; z-index: 0; overflow: hidden; }
.bg-grad {
  position: absolute; inset: -20%;
  background: radial-gradient(circle at 30% 20%, #ff6b6b33, transparent 50%),
              radial-gradient(circle at 70% 70%, #ffa94033, transparent 50%),
              linear-gradient(135deg, #1a0b2e, #0f0f1a 60%, #2a0a1a);
  animation: bgShift 12s ease-in-out infinite alternate;
}
@keyframes bgShift { from { transform: translate(0,0) scale(1); } to { transform: translate(-3%, 2%) scale(1.08); } }
.bg-spots {
  position: absolute; inset: 0;
  background-image:
    radial-gradient(circle at 20% 30%, #ffffff22 0 2px, transparent 3px),
    radial-gradient(circle at 60% 60%, #ffd59122 0 1px, transparent 2px),
    radial-gradient(circle at 80% 20%, #ffadd222 0 2px, transparent 3px),
    radial-gradient(circle at 40% 80%, #b5f5ec22 0 1px, transparent 2px);
  background-size: 120px 120px, 90px 90px, 150px 150px, 100px 100px;
  animation: spots 20s linear infinite;
}
@keyframes spots { from { background-position: 0 0, 0 0, 0 0, 0 0; } to { background-position: 120px 120px, -90px 90px, 150px -150px, -100px 100px; } }
.bg-scan {
  position: absolute; inset: 0;
  background: linear-gradient(transparent 0%, rgba(255,255,255,0.04) 50%, transparent 100%);
  background-size: 100% 8px;
  animation: scan 6s linear infinite;
  opacity: 0.5;
}
@keyframes scan { from { background-position: 0 0; } to { background-position: 0 100%; } }

/* 顶栏 */
.topbar {
  position: absolute; top: 12px; left: 12px; right: 12px; z-index: 20;
  display: flex; align-items: center; justify-content: space-between;
}
.tb-left { display: flex; align-items: center; gap: 8px; background: rgba(0,0,0,0.4); padding: 4px 10px 4px 4px; border-radius: 999px; backdrop-filter: blur(8px); }
.avatar { width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg,#ff6b6b,#ffa940); display:flex; align-items:center; justify-content:center; font-weight:700; }
.host-info { line-height: 1.2; }
.host-name { font-size: 13px; font-weight: 600; display:flex; align-items:center; gap:5px; }
.live-dot { font-size: 9px; background: #ff4d4f; padding: 1px 4px; border-radius: 3px; animation: blink 1.4s infinite; }
@keyframes blink { 50% { opacity: 0.4; } }
.host-meta { font-size: 10px; color: #ffffffcc; }
.follow { background: #ff4d4f; color: #fff; border: none; border-radius: 999px; padding: 5px 10px; font-size: 11px; }
.close { font-size: 22px; color: #fff; background: rgba(0,0,0,0.4); border-radius: 50%; padding: 6px; }

/* 秒杀倒计时 chip */
.sk-chip {
  position: absolute; top: 60px; left: 12px; z-index: 18;
  display: flex; align-items: center; gap: 6px;
  background: rgba(0,0,0,0.5); border-radius: 999px; padding: 5px 10px;
  backdrop-filter: blur(8px); font-size: 11px;
}
.sk-tag { color: #ffa940; font-weight: 600; }
.sk-name { max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sk-price { color: #ff4d4f; font-weight: 700; }
.sk-cd { background: #ff4d4f; padding: 1px 6px; border-radius: 4px; font-variant-numeric: tabular-nums; }

/* 主播讲解卡 */
.caption {
  position: absolute; top: 100px; left: 12px; right: 12px; z-index: 15;
  background: rgba(0,0,0,0.45); backdrop-filter: blur(6px);
  border-radius: 10px; padding: 8px 12px; font-size: 12px; line-height: 1.5;
  animation: capIn 0.4s ease;
}
@keyframes capIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
.cap-ic { margin-right: 6px; }

/* 弹幕 */
.danmaku { position: absolute; inset: 120px 0 0 0; z-index: 10; overflow: hidden; pointer-events: none; }
.dm {
  position: absolute; left: 100%; white-space: nowrap;
  font-size: 13px; text-shadow: 0 1px 2px rgba(0,0,0,0.8);
  animation-name: dmMove; animation-timing-function: linear; animation-fill-mode: forwards;
}
@keyframes dmMove { from { transform: translateX(0); } to { transform: translateX(calc(-100vw - 100%)); } }

/* 飘心 */
.hearts { position: absolute; inset: 0; z-index: 25; pointer-events: none; }
.heart {
  position: absolute; font-size: 28px;
  animation: heartRise 1.5s ease-out forwards;
  filter: drop-shadow(0 0 4px rgba(255,77,79,0.6));
}
@keyframes heartRise {
  0% { opacity: 1; transform: translate(-50%, -50%) scale(0.6) rotate(0deg); }
  50% { opacity: 1; }
  100% { opacity: 0; transform: translate(calc(-50% + var(--drift)), -180px) scale(1.8) rotate(15deg); }
}

/* 直播商品清单 */
.products {
  position: absolute; left: 0; right: 0; bottom: 56px; z-index: 16;
  background: rgba(0,0,0,0.4); backdrop-filter: blur(10px);
  border-radius: 14px 14px 0 0; padding: 8px 10px 10px;
}
.pd-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.pd-title { font-size: 13px; font-weight: 600; }
.pd-more { font-size: 11px; color: #ffffffaa; }
.pd-scroll { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 2px; }
.pd-card {
  flex: 0 0 130px; background: rgba(255,255,255,0.1); border-radius: 10px; overflow: hidden;
  display: flex; flex-direction: column;
}
.pd-card img { width: 100%; height: 90px; object-fit: cover; background: #222; }
.pd-info { padding: 5px 8px; }
.pd-tag { display: inline-block; font-size: 9px; background: #ff4d4f; padding: 1px 5px; border-radius: 3px; }
.pd-name { font-size: 11px; margin: 3px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pd-price { display: flex; align-items: baseline; gap: 4px; }
.pd-price .now { color: #ff4d4f; font-weight: 700; font-size: 14px; }
.pd-price .old { font-size: 10px; color: #ffffff80; text-decoration: line-through; }
.pd-btn { margin: 0 8px 8px; background: linear-gradient(90deg,#ff7a45,#ff4d4f); text-align: center; border-radius: 999px; font-size: 11px; padding: 4px 0; }
.pd-empty { font-size: 12px; color: #ffffff80; padding: 16px 0; text-align: center; width: 100%; }

/* 底部 */
.bottom {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 17;
  display: flex; align-items: center; gap: 8px; padding: 8px 12px;
  background: rgba(0,0,0,0.45); backdrop-filter: blur(10px);
}
.dm-input {
  flex: 1; background: rgba(255,255,255,0.12); border: none; border-radius: 999px;
  padding: 7px 14px; color: #fff; font-size: 12px; outline: none;
}
.dm-input::placeholder { color: #ffffff80; }
.send { background: #ff4d4f; color: #fff; border: none; border-radius: 999px; padding: 7px 14px; font-size: 12px; }
.like-btn {
  display: flex; flex-direction: column; align-items: center; font-size: 22px; color: #ff4d4f;
  background: rgba(255,255,255,0.12); border-radius: 50%; width: 38px; height: 38px; justify-content: center;
}
.like-num { font-size: 9px; color: #fff; line-height: 1; }
</style>
