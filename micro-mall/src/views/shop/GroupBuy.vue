<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showDialog } from 'vant'

const router = useRouter()

// -------- 前端 mock 拼团商品 --------
const groups = ref([
  { id: 1, name: '羽绒服女冬季新款', image: '/images/products/p1.jpg', price: 279, original: 359, target: 3, joined: 2, endsAt: Date.now() + 12 * 3600 * 1000, leader: '小美' },
  { id: 2, name: '跑步鞋轻量透气', image: '/images/products/p2.jpg', price: 199, original: 299, target: 5, joined: 3, endsAt: Date.now() + 4 * 3600 * 1000, leader: '阿杰' },
  { id: 3, name: '蓝牙耳机降噪', image: '/images/products/p3.jpg', price: 89, original: 159, target: 2, joined: 1, endsAt: Date.now() + 30 * 60 * 1000, leader: '小王' },
  { id: 4, name: '无线充电底座', image: '/images/products/p4.jpg', price: 39, original: 79, target: 4, joined: 4, endsAt: Date.now() + 2 * 3600 * 1000, leader: '阿明' },
  { id: 5, name: '保温杯大容量', image: '/images/products/p5.jpg', price: 49, original: 99, target: 3, joined: 2, endsAt: Date.now() + 6 * 3600 * 1000, leader: '静静' },
  { id: 6, name: '桌面收纳盒', image: '/images/products/p6.jpg', price: 19, original: 39, target: 3, joined: 0, endsAt: Date.now() + 24 * 3600 * 1000, leader: '团长' }
])

const fmtCd = ms => {
  if (ms <= 0) return '已结束'
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const countdownMap = ref({})
let timer
onMounted(() => {
  timer = setInterval(() => {
    const now = Date.now()
    const obj = {}
    for (const g of groups.value) {
      const left = g.endsAt - now
      obj[g.id] = fmtCd(left)
    }
    countdownMap.value = obj
  }, 1000)
})
onUnmounted(() => clearInterval(timer))

const remaining = g => Math.max(0, g.target - g.joined)
const progressPct = g => Math.round((g.joined / g.target) * 100)
const priceDiff = g => Number((g.original - g.price).toFixed(2))

// 参团逻辑
const joinGroup = async g => {
  if (remaining(g) === 0) return showToast('该团已满，换一个试试～')
  try {
    await showDialog({
      title: `加入「${g.name}」拼团`,
      message: `团价 ¥${g.price}，还差 ${remaining(g)} 人即可成团。\n团长：${g.leader}\n成团后统一发货。`,
      showCancelButton: true,
      confirmButtonText: '立即参团',
      cancelButtonText: '稍后再说'
    })
  } catch { return }

  // 本地乐观更新
  g.joined += 1
  showToast('已加入，快邀请好友吧！')

  // 如果刚好成团 — 弹庆祝弹窗
  if (g.joined >= g.target) {
    setTimeout(() => {
      showDialog({
        title: '🎉 成团成功',
        message: `「${g.name}」已凑齐 ${g.target} 人，\n订单正在排队处理，稍后将为你安排发货。`,
        confirmButtonText: '查看订单',
        showCancelButton: false
      }).then(() => router.push('/orders')).catch(() => {})
    }, 800)
  } else {
    // 模拟邀请好友
    setTimeout(() => {
      showDialog({
        title: '邀请好友参团',
        message: `把链接发给好友，凑齐 ${g.target} 人即可成团！\n\n${location.origin}/group-buy/share/${g.id}`,
        confirmButtonText: '复制链接',
        showCancelButton: true
      }).then(async () => {
        try {
          await navigator.clipboard.writeText(`${location.origin}/group-buy/share/${g.id}`)
          showToast('链接已复制')
        } catch {
          showToast('复制失败，请手动复制')
        }
      }).catch(() => {})
    }, 500)
  }
}
</script>

<template>
  <div class="group-buy-page">
    <van-nav-bar title="拼团专区" fixed placeholder left-text="返回" left-arrow @click-left="router.back()" />

    <!-- 顶部横幅 -->
    <div class="hero">
      <div class="hero-title">2 人成团 · 立省 50+</div>
      <div class="hero-sub">与好友一起拼，享专属团价</div>
      <div class="hero-tag">模拟活动</div>
    </div>

    <!-- 快捷入口 -->
    <div class="quick">
      <div class="quick-item" @click="router.push('/bargain')">
        <div class="quick-ic">💰</div>
        <div class="quick-text">好友砍价</div>
      </div>
      <div class="quick-item" @click="router.push('/seckill')">
        <div class="quick-ic">⚡</div>
        <div class="quick-text">限时秒杀</div>
      </div>
    </div>

    <!-- 拼团列表 -->
    <div class="list-head">
      <span class="tab active">进行中</span>
      <span class="tab">已结束</span>
    </div>

    <div class="group-list stagger">
      <div v-for="(g, i) in groups" :key="g.id" class="g-card" :style="{ '--i': i }">
        <img :src="g.image" :alt="g.name" class="g-img" loading="lazy" @click="router.push(`/product/1`)" />
        <div class="g-info">
          <div class="g-name">{{ g.name }}</div>
          <div class="g-price-row">
            <span class="price">¥{{ g.price.toFixed(2) }}</span>
            <span class="origin">¥{{ g.original.toFixed(2) }}</span>
            <span class="save">省 ¥{{ priceDiff(g).toFixed(0) }}</span>
          </div>
          <div class="g-meta">
            <span>团长 {{ g.leader }}</span>
            <span>·</span>
            <span>还差 {{ remaining(g) }} 人</span>
          </div>
          <div class="g-progress">
            <div class="g-progress-bar" :style="{ width: progressPct(g) + '%' }"></div>
          </div>
          <div class="g-footer">
            <div class="cd">
              <van-icon name="clock-o" />
              <span>{{ countdownMap[g.id] || '--:--:--' }}</span>
            </div>
            <van-button size="small" type="primary" round @click="joinGroup(g)">
              {{ remaining(g) === 0 ? '已满员' : '立即参团' }}
            </van-button>
          </div>
        </div>
      </div>
    </div>

    <div class="tip">
      <van-icon name="info-o" />
      本活动为前端演示，团长与好友均为模拟数据
    </div>
  </div>
</template>

<style scoped>
.group-buy-page { padding-bottom: 24px; }
.hero {
  margin: 12px; padding: 20px 16px; border-radius: var(--radius-lg);
  background: linear-gradient(135deg, #ff6a88 0%, #ff99ac 100%);
  color: #fff; position: relative; overflow: hidden;
}
.hero::before {
  content: ''; position: absolute; right: -30px; bottom: -30px;
  width: 140px; height: 140px; border-radius: 50%;
  background: rgba(255,255,255,0.15);
}
.hero::after {
  content: ''; position: absolute; right: 40px; bottom: 20px;
  width: 80px; height: 80px; border-radius: 50%;
  background: rgba(255,255,255,0.1);
}
.hero-title { font-size: 22px; font-weight: 700; }
.hero-sub { font-size: 13px; opacity: 0.85; margin-top: 4px; }
.hero-tag {
  position: absolute; top: 14px; right: 14px;
  padding: 2px 8px; border-radius: 10px;
  background: rgba(255,255,255,0.25); font-size: 11px;
}

.quick {
  display: flex; gap: 10px; margin: 0 12px 12px;
}
.quick-item {
  flex: 1; display: flex; align-items: center; gap: 10px;
  padding: 12px 14px; border-radius: var(--radius-lg);
  background: var(--surface);
}
.quick-ic { font-size: 24px; }
.quick-text { font-size: 13px; font-weight: 600; }

.list-head {
  display: flex; gap: 20px; padding: 0 16px 10px; font-size: 15px;
}
.list-head .tab { color: var(--text-3); }
.list-head .tab.active {
  color: var(--brand); font-weight: 600;
  position: relative;
}
.list-head .tab.active::after {
  content: ''; position: absolute; left: 50%; bottom: -6px;
  width: 18px; height: 3px; border-radius: 2px;
  background: var(--brand); transform: translateX(-50%);
}

.group-list { padding: 0 12px; display: flex; flex-direction: column; gap: 12px; }
.g-card {
  display: flex; gap: 12px; padding: 12px;
  background: var(--surface); border-radius: var(--radius-lg);
}
.g-img {
  width: 96px; height: 96px; border-radius: var(--radius-md);
  object-fit: cover; background: var(--fill-2); flex-shrink: 0;
}
.g-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.g-name { font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.g-price-row { display: flex; align-items: baseline; gap: 6px; }
.g-price-row .price { color: var(--brand); font-size: 18px; font-weight: 700; }
.g-price-row .origin { color: var(--text-5); font-size: 12px; text-decoration: line-through; }
.g-price-row .save {
  color: #fff; background: var(--brand); font-size: 10px; padding: 1px 6px;
  border-radius: 6px;
}
.g-meta { color: var(--text-4); font-size: 11px; }
.g-progress {
  height: 6px; background: var(--fill-2); border-radius: 3px; overflow: hidden; margin-top: 2px;
}
.g-progress-bar { height: 100%; background: linear-gradient(90deg, #ff6a88, #ff99ac); border-radius: 3px; transition: width .6s; }
.g-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 2px; }
.cd { display: flex; align-items: center; gap: 4px; color: var(--text-4); font-size: 11px; }

.tip {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  font-size: 11px; color: var(--text-5); margin-top: 16px;
}
</style>
