<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import { useFavoritesStore } from '@/stores/favorites'
import { getWallet } from '@/api/shop'
import { theme, applyTheme, THEME_LABELS, THEME_SWATCHES } from '@/utils/theme'
import EditorialIcon from '@/components/EditorialIcon.vue'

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
// 只保留 A 静页的暖调家族与暗色模式
const themeOptions = [
  { key: 'light', name: '暖纸', desc: '米白纸感 · 默认' },
  { key: 'dark', name: '暖墨', desc: '夜间低亮 · 沉浸' },
  { key: 'system', name: '跟随系统', desc: '随外观自动切换' }
]
const pickTheme = k => {
  applyTheme(k)
  showTheme.value = false
  showToast(`已切换：${THEME_LABELS[k]}`)
}

const orderEntries = [
  { icon: 'card', text: '待付款', status: 'pending_payment' },
  { icon: 'truck', text: '待收货', status: 'pending_receipt' },
  { icon: 'comment', text: '待评价', status: 'pending_review' },
  { icon: 'balance', text: '退换售后', to: '/after-sales' },
  { icon: 'book', text: '全部订单', status: '' }
]

const serviceEntries = [
  { label: '签到领券', to: '/checkin' },
  { label: '领券中心', to: '/coupon-center' },
  { label: '我的钱包', to: '/wallet' },
  { label: '收货地址', to: '/addresses' },
  { label: '我的优惠券', to: '/coupons' },
  { label: '我的收藏', to: '/favorites', meta: () => (fav.count ? `${fav.count} 件` : '') },
  { label: '浏览历史', to: '/history' },
  { label: '我的评价', to: '/reviews' },
  { label: '我的售后', to: '/after-sales' },
  { label: '账号设置', to: '/profile' },
  { label: '主题皮肤', action: 'theme', meta: () => THEME_LABELS[theme.value] }
]

const onService = e => {
  if (e.action === 'theme') { showTheme.value = true; return }
  router.push(e.to)
}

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
    <header class="account">
      <div class="account__top">
        <span class="eyebrow">ACCOUNT / 账户</span>
        <button v-if="user.isUser" type="button" class="account__logout" @click="onLogout">退出</button>
      </div>

      <template v-if="user.isUser">
        <div class="account__body" @click="router.push('/profile')">
          <div class="account__avatar">
            <img v-if="user.userInfo?.avatar" :src="user.userInfo.avatar" alt="头像" />
            <span v-else>{{ (user.userInfo?.nickname || '用')[0] }}</span>
          </div>
          <div class="account__id">
            <h1 class="account__name font-display">{{ user.userInfo?.nickname || user.userInfo?.username }}</h1>
            <p class="account__sub">@{{ user.userInfo?.username }}</p>
          </div>
        </div>
      </template>
      <template v-else>
        <div class="account__body">
          <div class="account__avatar account__avatar--guest">未</div>
          <div class="account__id">
            <h1 class="account__name font-display">未登录</h1>
            <p class="account__sub">登录后查看订单与收藏</p>
          </div>
        </div>
        <div class="account__actions">
          <button type="button" class="ed-btn ed-btn--solid" @click="router.push('/login')">登录</button>
          <button type="button" class="ed-btn" @click="router.push('/register')">注册</button>
        </div>
      </template>
    </header>

    <section v-if="user.isUser" class="wallet">
      <button type="button" class="wallet__cell" @click="router.push('/wallet')">
        <span class="wallet__label">账户余额</span>
        <span class="wallet__value">¥{{ Number(wallet?.balance || 0).toFixed(2) }}</span>
      </button>
      <span class="wallet__rule" aria-hidden="true" />
      <button type="button" class="wallet__cell" @click="router.push('/wallet')">
        <span class="wallet__label">积分</span>
        <span class="wallet__value">{{ wallet?.points || 0 }}</span>
      </button>
      <button type="button" class="wallet__link" @click="router.push('/wallet')">
        明细 <EditorialIcon name="arrow-right" :size="13" />
      </button>
    </section>

    <section class="orders">
      <div class="section-head">
        <div>
          <span class="eyebrow">ORDERS</span>
          <h2 class="section-title font-display">我的订单</h2>
        </div>
        <button type="button" class="section-more" @click="router.push('/orders')">
          全部 <EditorialIcon name="arrow-right" :size="13" />
        </button>
      </div>
      <div class="orders__row">
        <button
          v-for="e in orderEntries"
          :key="e.text"
          type="button"
          class="order-entry"
          @click="e.to ? router.push(e.to) : router.push({ path: '/orders', query: e.status ? { status: e.status } : {} })"
        >
          <EditorialIcon :name="e.icon" :size="20" />
          <span>{{ e.text }}</span>
        </button>
      </div>
    </section>

    <section class="services">
      <div class="section-head">
        <div>
          <span class="eyebrow">SERVICES</span>
          <h2 class="section-title font-display">服务与设置</h2>
        </div>
      </div>
      <ul class="service-list">
        <li v-for="(s, i) in serviceEntries" :key="s.label">
          <button type="button" class="service-row" @click="onService(s)">
            <span class="service-row__no">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="service-row__label">{{ s.label }}</span>
            <span v-if="s.meta && s.meta()" class="service-row__meta">{{ s.meta() }}</span>
            <EditorialIcon name="arrow-right" :size="14" />
          </button>
        </li>
      </ul>
    </section>

    <p class="mine__foot">JINGWU — SELECTED DAILY · 2026</p>

    <van-popup v-model:show="showTheme" position="bottom" class="theme-sheet" aria-label="主题皮肤选择">
      <div class="theme-sheet__head">
        <span class="eyebrow">APPEARANCE</span>
        <span class="theme-sheet__title font-display">主题皮肤</span>
      </div>
      <div class="theme-list">
        <button
          v-for="t in themeOptions"
          :key="t.key"
          type="button"
          class="theme-option"
          :class="{ active: theme === t.key }"
          @click="pickTheme(t.key)"
        >
          <span class="theme-swatch" :style="{ background: THEME_SWATCHES[t.key].bg, borderColor: THEME_SWATCHES[t.key].primary }">
            <i :style="{ background: THEME_SWATCHES[t.key].primary }" />
          </span>
          <span class="theme-option__info">
            <span class="theme-option__name">{{ t.name }}</span>
            <span class="theme-option__desc">{{ t.desc }}</span>
          </span>
          <EditorialIcon v-if="theme === t.key" name="check" :size="16" />
        </button>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.mine {
  min-height: 100%;
  background: var(--bg);
  padding-bottom: 40px;
}
.account {
  padding: 26px var(--gutter) 24px;
  border-bottom: 1px solid var(--border-1);
}
.account__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.account__logout {
  border: 0;
  background: transparent;
  padding: 4px;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--text-4);
  cursor: pointer;
}
.account__body {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 22px;
  cursor: pointer;
}
.account__avatar {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  overflow: hidden;
  flex: 0 0 58px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--brand-soft-2);
  color: var(--brand-deep);
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 300;
  border: 1px solid var(--border-1);
}
.account__avatar img { width: 100%; height: 100%; object-fit: cover; }
.account__avatar--guest { background: var(--fill-2); color: var(--text-4); }
.account__name {
  margin: 0;
  font-size: 26px;
  font-weight: 300;
  line-height: 1.2;
  letter-spacing: -0.01em;
  color: var(--text-1);
}
.account__sub {
  margin: 6px 0 0;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--text-4);
}
.account__actions {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}
.ed-btn {
  flex: 1;
  height: 42px;
  border: 1px solid var(--text-1);
  background: transparent;
  color: var(--text-1);
  font-family: inherit;
  font-size: 12px;
  letter-spacing: 0.16em;
  border-radius: var(--radius-xs);
  cursor: pointer;
}
.ed-btn--solid {
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
  border-color: var(--action-solid-bg);
}

.wallet {
  display: flex;
  align-items: flex-end;
  gap: 0;
  padding: 22px var(--gutter);
  border-bottom: 1px solid var(--border-1);
  position: relative;
}
.wallet__cell {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border: 0;
  background: transparent;
  padding: 0;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}
.wallet__cell:first-child { flex: 0 0 46%; }
.wallet__label {
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--text-5);
}
.wallet__value {
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 300;
  line-height: 1;
  color: var(--text-1);
  font-variant-numeric: lining-nums tabular-nums;
}
.wallet__rule {
  width: 1px;
  height: 34px;
  background: var(--border-1);
  margin: 0 24px 2px;
}
.wallet__link {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  padding: 2px 0;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--text-3);
  cursor: pointer;
}

.section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding: 26px var(--gutter) 14px;
}
.section-title {
  margin: 8px 0 0;
  font-size: 20px;
  font-weight: 300;
  letter-spacing: 0.01em;
  color: var(--text-1);
}
.section-more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  padding: 0 0 2px;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--text-3);
  cursor: pointer;
}
.orders__row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  border-top: 1px solid var(--border-1);
  border-bottom: 1px solid var(--border-1);
}
.order-entry {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 18px 2px 16px;
  border: 0;
  border-right: 1px solid var(--border-1);
  background: transparent;
  color: var(--text-3);
  font-family: inherit;
  font-size: 10px;
  letter-spacing: 0.06em;
  cursor: pointer;
}
.order-entry:last-child { border-right: 0; }
.order-entry:active { background: var(--fill-2); }

.services { padding-bottom: 8px; }
.service-list {
  list-style: none;
  margin: 0;
  padding: 0 var(--gutter);
  border-top: 1px solid var(--border-1);
}
.service-list li { border-bottom: 1px solid var(--border-1); }
.service-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px 0;
  border: 0;
  background: transparent;
  font-family: inherit;
  color: var(--text-1);
  cursor: pointer;
  text-align: left;
}
.service-row__no {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-5);
  letter-spacing: 0.04em;
}
.service-row__label {
  flex: 1;
  font-size: 13px;
  letter-spacing: 0.03em;
}
.service-row__meta {
  font-size: 11px;
  color: var(--text-4);
  letter-spacing: 0.04em;
}
.service-row :deep(svg) { color: var(--text-4); }
.mine__foot {
  margin: 36px 0 0;
  text-align: center;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.22em;
  color: var(--text-5);
}

.theme-sheet {
  background: var(--bg);
  padding: 20px var(--gutter) calc(26px + env(safe-area-inset-bottom));
}
.theme-sheet__head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border-1);
}
.theme-sheet__title {
  font-size: 17px;
  font-weight: 300;
  color: var(--text-1);
}
.theme-list { margin-top: 6px; }
.theme-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px 2px;
  border: 0;
  border-bottom: 1px solid var(--border-1);
  background: transparent;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  color: var(--text-2);
}
.theme-option.active { color: var(--text-1); }
.theme-swatch {
  position: relative;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--border-2);
  flex: 0 0 34px;
}
.theme-swatch i {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
}
.theme-option__info { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.theme-option__name { font-size: 14px; letter-spacing: 0.04em; }
.theme-option__desc { font-size: 11px; color: var(--text-4); letter-spacing: 0.02em; }
</style>
