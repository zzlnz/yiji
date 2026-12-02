<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showDialog, showSuccessToast } from 'vant'

const router = useRouter()

// -------- 前端 mock 砍价进度 --------
// 砍价目标：原价 299 → 砍到 0 元（免费拿）
const target = ref({
  id: 101,
  name: '蓝牙耳机降噪 旗舰版',
  image: '/images/products/p3.jpg',
  original: 299,    // 原价（砍价前）
  targetPrice: 0,    // 砍到 0 元免费拿
  base: 99,          // 砍到 99 即可购买
  deadline: Date.now() + 2 * 24 * 3600 * 1000 // 48 小时内完成
})

// 已砍金额 + 好友助力列表（最后一个是自己砍的）
const totalCut = ref(187) // 累计砍了 187 元，还差 112 到 0
const friends = ref([
  { id: 'f1', name: '小美', cut: 32, avatar: '🧑', time: '1小时前' },
  { id: 'f2', name: '阿杰', cut: 18, avatar: '👨', time: '2小时前' },
  { id: 'f3', name: '小王', cut: 26, avatar: '🧑‍🦰', time: '今天' },
  { id: 'me', name: '你', cut: 111, avatar: '🙂', time: '刚才' }
])
const cutCount = ref(4) // 累计砍的次数（含自己）

// 计算属性
const remaining = computed(() => Math.max(0, target.value.base - (target.value.original - totalCut.value)))
const priceNow = computed(() => Math.max(0, target.value.original - totalCut.value))
const barPct = computed(() => Math.min(100, (totalCut.value / (target.value.original - target.value.base)) * 100))
const barFull = computed(() => priceNow.value <= target.value.base)

const fmtLeft = () => {
  const ms = target.value.deadline - Date.now()
  if (ms <= 0) return '已结束'
  const d = Math.floor(ms / 86400000)
  const h = Math.floor((ms % 86400000) / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return `${d}天${h}时${m}分`
}

// 自己砍一刀
const doCut = () => {
  // 已经砍完 → 提示直接购买
  if (priceNow.value <= target.value.base) {
    showToast(`已砍到 ¥${target.value.base}，直接下单吧！`)
    return
  }
  // 还没邀请好友 → 砍的少，自己砍一刀最多 2 元
  if (cutCount.value === 1) {
    showToast('首次砍价，请先邀请好友助力，砍得更多！')
  }
  const cut = Math.floor(Math.random() * 6) + 3 // 3-8 元
  totalCut.value += cut
  cutCount.value += 1
  friends.value.push({ id: 'me-' + Date.now(), name: '你', cut, avatar: '🙂', time: '刚刚' })
  showSuccessToast(`砍了 ¥${cut}！`)

  if (priceNow.value <= target.value.base) {
    setTimeout(() => {
      showDialog({
        title: '🎉 砍价成功',
        message: `恭喜！「${target.value.name}」已砍到 ¥${target.value.base}，立即下单带回家～`,
        confirmButtonText: '马上下单',
        showCancelButton: false
      }).then(() => router.push('/checkout?productId=3')).catch(() => {})
    }, 800)
  }
}

// 邀请好友
const inviteFriend = async () => {
  try {
    await showDialog({
      title: '邀请好友助力',
      message: `把下面的链接发给好友，\nTA 帮你砍一刀，你就能多砍几十元！\n\n${location.origin}/bargain/help/${target.value.id}`,
      confirmButtonText: '复制链接',
      showCancelButton: true
    })
    await navigator.clipboard.writeText(`${location.origin}/bargain/help/${target.value.id}`)
    showToast('链接已复制，快去邀请吧！')
  } catch {}
}
</script>

<template>
  <div class="bargain-page">
    <van-nav-bar title="好友砍价" fixed placeholder left-text="返回" left-arrow @click-left="router.back()" />

    <!-- 商品卡 -->
    <div class="product-card">
      <img :src="target.image" :alt="target.name" class="p-img" loading="lazy" />
      <div class="p-info">
        <div class="p-name">{{ target.name }}</div>
        <div class="p-price-row">
          <span v-if="!barFull" class="cut-hint">已砍</span>
          <span class="now-price">¥{{ priceNow.toFixed(0) }}</span>
          <span class="origin-price">原价 ¥{{ target.original }}</span>
        </div>
        <div class="p-tag" v-if="barFull">🎉 已砍到 ¥{{ target.base }}，可直接购买</div>
      </div>
    </div>

    <!-- 进度条 -->
    <div class="progress-card">
      <div class="pc-head">
        <span>距砍到 ¥{{ target.base }}</span>
        <span class="pc-remain">还差 ¥{{ remaining.toFixed(0) }}</span>
      </div>
      <div class="pc-bar-wrap">
        <div class="pc-bar" :style="{ width: barPct + '%' }"></div>
        <div class="pc-bar-needle" :style="{ left: '0%' }"></div>
      </div>
      <div class="pc-foot">
        <span>已助力 {{ cutCount }} 人</span>
        <span>剩余 {{ fmtLeft() }} 结束</span>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="actions">
      <van-button
        block
        round
        :type="barFull ? 'success' : 'primary'"
        :disabled="barFull"
        @click="doCut"
      >
        {{ barFull ? '已砍到底价' : '我也砍一刀（3-8元随机）' }}
      </van-button>
      <van-button block round plain type="danger" @click="inviteFriend" style="margin-top: 10px;">
        邀请好友助力（砍得更多）
      </van-button>
    </div>

    <!-- 好友助力列表 -->
    <div class="friends-card">
      <div class="fc-head">
        <span class="fc-title">好友助力（{{ friends.length }}）</span>
        <span class="fc-tip">点击好友头像向 TA 道谢</span>
      </div>
      <div class="friends">
        <div v-for="f in friends" :key="f.id" class="f-item">
          <div class="f-avatar">{{ f.avatar }}</div>
          <div class="f-info">
            <div class="f-name">{{ f.name }}<span v-if="f.name === '你'" class="me-tag">我</span></div>
            <div class="f-time">{{ f.time }}</div>
          </div>
          <div class="f-cut">砍 ¥{{ f.cut }}</div>
        </div>
        <div v-if="!friends.length" class="empty">
          暂无好友助力，快邀请第一个吧～
        </div>
      </div>
    </div>

    <div class="tips">
      <van-icon name="info-o" />
      本活动为前端演示，好友均为模拟数据
    </div>
  </div>
</template>

<style scoped>
.bargain-page { padding: 0 0 32px; }

.product-card {
  margin: 12px; padding: 14px; border-radius: var(--radius-lg);
  background: linear-gradient(135deg, #fff5e6 0%, #ffe4c4 100%);
  display: flex; gap: 14px; align-items: center;
}
.p-img {
  width: 92px; height: 92px; border-radius: var(--radius-md);
  object-fit: cover; background: var(--fill-2);
}
.p-info { flex: 1; min-width: 0; }
.p-name { font-size: 14px; font-weight: 600; }
.p-price-row { margin-top: 6px; display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.cut-hint { font-size: 11px; color: #a0522d; }
.now-price { font-size: 28px; font-weight: 800; color: var(--brand); }
.origin-price { font-size: 12px; color: var(--text-5); text-decoration: line-through; }
.p-tag {
  margin-top: 6px; padding: 2px 8px; font-size: 11px;
  background: #ffe082; color: #a0522d; border-radius: 8px;
  display: inline-block;
}

.progress-card {
  margin: 0 12px 12px; padding: 14px; border-radius: var(--radius-lg);
  background: var(--surface);
}
.pc-head { display: flex; justify-content: space-between; font-size: 13px; color: var(--text-4); }
.pc-remain { color: var(--brand); font-weight: 600; }
.pc-bar-wrap {
  margin-top: 10px; height: 14px; background: var(--fill-2); border-radius: 7px;
  position: relative; overflow: hidden;
}
.pc-bar {
  height: 100%;
  background: linear-gradient(90deg, #ff6a00, #ff9900);
  border-radius: 7px; transition: width .5s;
}
.pc-foot {
  display: flex; justify-content: space-between; font-size: 11px; color: var(--text-5); margin-top: 6px;
}

.actions { padding: 0 16px; }

.friends-card {
  margin: 12px; padding: 12px 14px; border-radius: var(--radius-lg);
  background: var(--surface);
}
.fc-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.fc-title { font-size: 14px; font-weight: 600; }
.fc-tip { font-size: 11px; color: var(--text-5); }
.friends { display: flex; flex-direction: column; gap: 10px; }
.f-item { display: flex; gap: 10px; align-items: center; }
.f-avatar {
  width: 36px; height: 36px; border-radius: 50%;
  background: var(--fill-2); display: flex; align-items: center; justify-content: center;
  font-size: 22px;
}
.f-info { flex: 1; min-width: 0; }
.f-name { font-size: 13px; font-weight: 500; display: flex; align-items: center; gap: 6px; }
.me-tag {
  font-size: 10px; padding: 1px 5px; border-radius: 6px;
  background: var(--brand); color: #fff;
}
.f-time { font-size: 11px; color: var(--text-5); }
.f-cut { color: var(--brand); font-weight: 600; font-size: 13px; }
.empty { text-align: center; color: var(--text-5); padding: 10px 0; font-size: 12px; }

.tips {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  font-size: 11px; color: var(--text-5); margin-top: 20px;
}
</style>
