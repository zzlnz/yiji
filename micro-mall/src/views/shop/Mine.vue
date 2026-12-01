<script setup>
import { useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'

const router = useRouter()
const user = useUserStore()
const cart = useCartStore()

const orderEntries = [
  { icon: 'pending-payment', text: '待付款', status: 'pending_payment' },
  { icon: 'logistics', text: '待收货', status: 'pending_receipt' },
  { icon: 'comment-o', text: '待评价', status: 'pending_review' },
  { icon: 'after-sale', text: '退换售后', status: 'after_sale' },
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
        <el-avatar :size="56" :src="user.userInfo?.avatar || undefined" class="avatar">
          {{ (user.userInfo?.nickname || '用')[0] }}
        </el-avatar>
        <div class="user-info">
          <div class="nickname">{{ user.userInfo?.nickname || user.userInfo?.username }}</div>
          <div class="username">账号：{{ user.userInfo?.username }}</div>
        </div>
        <van-button size="small" plain round @click="onLogout">退出</van-button>
      </template>
      <template v-else>
        <van-icon name="user-circle-o" size="56" color="#c8c9cc" />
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
          @click="router.push({ path: '/orders', query: e.status ? { status: e.status } : {} })"
        />
      </van-grid>
    </div>

    <van-cell-group inset class="cells">
      <van-cell title="我的评价" icon="comment-o" is-link @click="router.push('/reviews')" />
      <van-cell title="优惠券" icon="coupon-o" is-link @click="showToast('演示功能，仅供展示')" />
      <van-cell title="红包" icon="gold-coin-o" is-link @click="showToast('演示功能，仅供展示')" />
    </van-cell-group>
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
  background: linear-gradient(135deg, #ff6034, #ee0a24);
  border-radius: 12px;
  padding: 20px 16px;
  color: #fff;
}
.avatar {
  background: rgba(255, 255, 255, 0.3);
  color: #fff;
  flex-shrink: 0;
}
.user-info {
  flex: 1;
  min-width: 0;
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
  background: #fff;
  border-radius: 12px;
  margin-top: 12px;
  padding-top: 12px;
}
.card-title {
  display: flex;
  justify-content: space-between;
  padding: 0 16px 8px;
  font-size: 15px;
  font-weight: 600;
}
.more {
  font-size: 12px;
  color: #969799;
  font-weight: 400;
  cursor: pointer;
}
.cells {
  margin-top: 12px;
}
</style>
