<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import { useFavoritesStore } from '@/stores/favorites'
import { getWallet } from '@/api/shop'
import { theme, applyTheme, THEME_LABELS } from '@/utils/theme'

const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const fav = useFavoritesStore()
const wallet = ref(null)

onMounted(async () => {
  if (!user.isUser) return
  try {
    wallet.value = await getWallet()
  } catch {}
})

const showTheme = ref(false)
const themeOptions = [
  { key: 'light',   name: '经典浅色', desc: '默认清爽配色' },
  { key: 'dark',    name: '深色模式', desc: '夜间护眼，沉浸购物' },
  { key: 'system',  name: '跟随系统', desc: '自动匹配系统外观' },
  { key: 'ocean',   name: '海洋蓝',   desc: '清爽商务蓝调' },
  { key: 'forest',  name: '森林绿',   desc: '自然活力绿调' },
  { key: 'minimal', name: '极简灰',   desc: '中性克制灰调' },
  { key: 'festival',name: '新春限定', desc: '红金配色，节日氛围' }
]
const pickTheme = k => {
  applyTheme(k)
  showTheme.value = false
  showToast(`已切换：${THEME_LABELS[k]}`)
}

const orderEntries = [
  { icon: 'pending-payment', text: '待付款', status: 'pending_payment' },
  { icon: 'logistics', text: '待收货', status: 'pending_receipt' },
  { icon: 'comment-o', text: '待评价', status: 'pending_review' },
  { icon: 'after-sale', text: '退换售后', to: '/after-sales' },
  { icon: 'orders-o', text: '全部订单', status: '' }
]

const onLogout = async () => {
  try {
    await showConfirmDialog({ title: '提示', message: '确定退出登录吗？' })
  } catch {
    return
  }
  user.logout()
  await cart.init()
  showToast('已退出登录')
}
</script>

<template>
  <div class="mine">
    <div class="user-card">
      <template v-if="user.isUser">
        <div class="avatar" @click="router.push('/profile')">
          <img v-if="user.userInfo?.avatar" :src="user.userInfo.avatar" alt="头像" />
          <span v-else>{{ (user.userInfo?.nickname || '用')[0] }}</span>
        </div>
        <div class="user-info" @click="router.push('/profile')">
          <div class="nickname">{{ user.userInfo?.nickname || user.userInfo?.username }}</div>
          <div class="username">账号：{{ user.userInfo?.username }} ›</div>
        </div>
        <van-button size="small" plain round @click="onLogout">退出</van-button>
      </template>
      <template v-else>
        <van-icon name="user-circle-o" size="56" color="var(--text-5)" />
        <div class="user-info">
          <div class="nickname">未登录</div>
          <div class="username">登录后享受更多服务</div>
        </div>
        <div class="auth-btns">
          <van-button size="small" type="danger" round @click="router.push('/login')">登录</van-button>
          <van-button size="small" plain round @click="router.push('/register')">注册</van-button>
        </div>
      </template>
    </div>

    <div v-if="user.isUser" class="wallet-card" @click="router.push('/wallet')">
      <div class="w-item">
        <div class="w-label">账户余额</div>
        <div class="w-value">¥{{ Number(wallet?.balance || 0).toFixed(2) }}</div>
      </div>
      <div class="w-divider" />
      <div class="w-item">
        <div class="w-label">我的积分</div>
        <div class="w-value">{{ wallet?.points || 0 }}</div>
      </div>
      <van-button size="small" type="danger" round @click.stop="router.push('/wallet')">充值 / 明细</van-button>
    </div>

    <div class="order-card">
      <div class="card-title">
        <span>我的订单</span>
        <span class="more" @click="router.push('/orders')">全部 ›</span>
      </div>
      <van-grid :column-num="5" :border="false">
        <van-grid-item
          v-for="e in orderEntries"
          :key="e.text"
          :icon="e.icon"
          :text="e.text"
          @click="e.to ? router.push(e.to) : router.push({ path: '/orders', query: e.status ? { status: e.status } : {} })"
        />
      </van-grid>
    </div>

    <van-cell-group inset class="cells">
      <van-cell title="签到领券" icon="calendar-o" is-link @click="router.push('/checkin')" />
      <van-cell title="领券中心" icon="gift-o" is-link @click="router.push('/coupon-center')" />
      <van-cell title="我的钱包" icon="gold-coin-o" is-link @click="router.push('/wallet')" />
      <van-cell title="收货地址" icon="location-o" is-link @click="router.push('/addresses')" />
      <van-cell title="我的优惠券" icon="coupon-o" is-link @click="router.push('/coupons')" />
      <van-cell title="我的收藏" icon="star-o" is-link :value="fav.count ? `${fav.count} 件` : ''" @click="router.push('/favorites')" />
      <van-cell title="浏览历史" icon="clock-o" is-link @click="router.push('/history')" />
      <van-cell title="我的评价" icon="comment-o" is-link @click="router.push('/reviews')" />
      <van-cell title="我的售后" icon="after-sale" is-link @click="router.push('/after-sales')" />
      <van-cell title="账号设置" icon="setting-o" is-link @click="router.push('/profile')" />
      <van-cell title="主题皮肤" icon="brush-o" is-link :value="THEME_LABELS[theme]" @click="showTheme = true" />
    </van-cell-group>

    <van-popup v-model:show="showTheme" position="bottom" round aria-label="主题皮肤选择">
      <div class="theme-picker">
        <div class="theme-title">主题皮肤</div>
        <div
          v-for="t in themeOptions"
          :key="t.key"
          class="theme-option"
          :class="{ active: theme === t.key }"
          @click="pickTheme(t.key)"
        >
          <span class="dot" :class="t.key" />
          <div class="t-info">
            <div class="t-name">{{ t.name }}</div>
            <div class="t-desc">{{ t.desc }}</div>
          </div>
          <van-icon v-if="theme === t.key" name="success" color="var(--brand)" size="18" />
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.mine {
  padding: 12px;
}
.user-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--brand-gradient);
  border-radius: var(--radius-lg);
  padding: 20px 16px;
  color: var(--on-brand);
}
.avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  color: var(--on-brand);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  font-weight: 600;
  overflow: hidden;
  flex-shrink: 0;
  cursor: pointer;
}
.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.user-info {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}
.nickname {
  font-size: 18px;
  font-weight: 600;
}
.username {
  font-size: 12px;
  opacity: 0.85;
  margin-top: 4px;
}
.auth-btns {
  display: flex;
  gap: 8px;
}
.order-card {
  background: var(--surface);
  border-radius: var(--radius-lg);
  margin-top: 12px;
  padding-top: 12px;
  box-shadow: var(--shadow-sm);
}
.wallet-card {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  padding: 16px;
  border-radius: var(--radius-lg);
  background: var(--brand-soft);
  box-shadow: var(--shadow-sm);
  cursor: pointer;
}
.w-item { flex: 1; }
.w-label { font-size: 12px; color: var(--text-4); }
.w-value { font-size: 20px; font-weight: 700; color: var(--brand); margin-top: 4px; }
.w-divider { width: 1px; height: 32px; background: var(--border-2); }
.card-title {
  display: flex;
  justify-content: space-between;
  padding: 0 16px 8px;
  font-size: 15px;
  font-weight: 600;
}
.more {
  font-size: 12px;
  color: var(--text-4);
  font-weight: 400;
  cursor: pointer;
}
.cells {
  margin-top: 12px;
}
.theme-picker {
  padding: 16px;
}
.theme-title {
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  margin-bottom: 12px;
}
.theme-option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-1);
  margin-bottom: 10px;
  cursor: pointer;
}
.theme-option.active {
  border-color: var(--brand);
  background: var(--brand-soft);
}
.dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  flex-shrink: 0;
  border: 1px solid var(--border-2);
}
.dot.light { background: #ffffff; }
.dot.dark  { background: #1c1c1e; }
.dot.system { background: linear-gradient(135deg, #ffffff 50%, #1c1c1e 50%); }
.dot.festival { background: linear-gradient(135deg, #c8843c, var(--brand)); }
.dot.ocean { background: linear-gradient(135deg, #4da3ff, #1989fa); }
.dot.forest { background: linear-gradient(135deg, #2bb673, #07c160); }
.dot.minimal { background: linear-gradient(135deg, #8a8b8d, #323233); }
.t-info {
  flex: 1;
}
.t-name {
  font-size: 14px;
  font-weight: 600;
}
.t-desc {
  font-size: 11px;
  color: var(--text-4);
  margin-top: 2px;
}
</style>
