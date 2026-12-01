<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProduct, createOrder, getAddresses, getAvailableCoupons, getWallet, getSeckillByProduct } from '@/api/shop'
import { useCartStore } from '@/stores/cart'
import { formatPrice, formatSku } from '@/utils/format'

const POINTS_PER_YUAN = 100

const route = useRoute()
const router = useRouter()
const cart = useCartStore()

const receiver = ref('')
const address = ref('')
const remark = ref('')
// 发票：结算页可选开票，提交时一并写入发票记录
const needInvoice = ref(false)
const invoiceTitle = ref('')
const invoiceTaxNo = ref('')
const lines = ref([])
const seckill = ref(null)
const loading = ref(true)
const submitting = ref(false)

// 地址簿：有地址走选择模式，无地址保留手填兜底
const addresses = ref([])
const selected = ref(null)
const showAddress = ref(false)

// 优惠券：按商品金额拉取可用券
const coupons = ref([])
const coupon = ref(null)
const showCoupon = ref(false)

// 钱包抵扣：余额 + 积分（与后端计算保持一致）
const wallet = ref(null)
const useBalance = ref(false)
const pointsToUse = ref('')
const walletPoints = computed(() => Number(wallet.value?.points || 0))
const walletBalance = computed(() => Number(wallet.value?.balance || 0))

const isDirect = computed(() => !!route.query.productId)
const goods = computed(() => lines.value.reduce((s, l) => s + Number(l.price) * l.quantity, 0))
const freight = computed(() => lines.value.reduce((s, l) => Math.max(s, Number(l.freight || 0)), 0))
const discount = computed(() => {
  const c = coupon.value
  if (!c) return 0
  if (c.type === 'discount') {
    const d = goods.value * (1 - Number(c.discount))
    return Math.min(d, goods.value)
  }
  return Math.min(Number(c.amount), goods.value + freight.value)
})
const payableBase = computed(() => goods.value + freight.value - discount.value)
const wantPoints = computed(() => Math.max(0, Math.floor(Number(pointsToUse.value) || 0)))
const pointsValue = computed(() => {
  if (wantPoints.value <= 0) return 0
  return Math.min(
    Math.floor(walletPoints.value / POINTS_PER_YUAN),
    Math.max(0, Math.floor(payableBase.value)),
    Math.floor(wantPoints.value / POINTS_PER_YUAN)
  )
})
const afterPoints = computed(() => payableBase.value - pointsValue.value)
const balanceValue = computed(() => (useBalance.value ? Math.min(walletBalance.value, afterPoints.value) : 0))
const total = computed(() => Math.max(afterPoints.value - balanceValue.value, 0))
const totalDeduction = computed(() => discount.value + pointsValue.value + balanceValue.value)
const couponText = computed(() => {
  if (coupon.value) return `-¥${discount.value.toFixed(2)}`
  return coupons.value.length ? `${coupons.value.length} 张可用` : '无可用优惠券'
})

const useAllPoints = () => { pointsToUse.value = String(walletPoints.value) }

const pickAddress = a => {
  selected.value = a
  showAddress.value = false
}

const pickCoupon = c => {
  coupon.value = c
  showCoupon.value = false
}

const onSubmit = async () => {
  if (submitting.value) return
  let payload
  if (addresses.value.length) {
    const a = selected.value
    payload = { receiver: a.receiver, address: a.phone ? `${a.phone} ${a.detail}` : a.detail }
  } else {
    if (!receiver.value.trim() || !address.value.trim()) {
      showToast('请填写收货人和收货地址')
      return
    }
    payload = { receiver: receiver.value.trim(), address: address.value.trim() }
  }
  submitting.value = true
  try {
    payload.remark = remark.value.trim()
    if (coupon.value) payload.couponId = coupon.value.id
    payload.useBalance = useBalance.value
    payload.pointsToUse = Number(pointsToUse.value) || 0
    if (seckill.value) payload.seckillId = seckill.value.id
    if (needInvoice.value) {
      const title = invoiceTitle.value.trim()
      if (!title) { showToast('请填写发票抬头'); submitting.value = false; return }
      payload.invoice = { needInvoice: true, title, taxNo: invoiceTaxNo.value.trim(), type: 'electronic' }
    }
    if (isDirect.value) {
      payload.items = [{
        productId: Number(route.query.productId),
        quantity: Number(route.query.quantity || 1),
        skuId: Number(route.query.skuId) || 0,
        seckillId: seckill.value ? seckill.value.id : 0
      }]
    }
    const order = await createOrder(payload)
    if (!addresses.value.length) {
      localStorage.setItem('lastAddress', JSON.stringify({ receiver: receiver.value, address: address.value }))
    }
    if (!isDirect.value) await cart.init()
    router.replace(`/pay/${order.id}`)
  } catch (e) {
    showToast(e.message)
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  try {
    if (isDirect.value) {
      const p = await getProduct(route.query.productId)
      const sid = Number(route.query.skuId) || 0
      const sku = sid > 0 ? p.skus?.find(s => s.id === sid) : null
      // 秒杀：校验活动仍进行中后用秒杀价展示
      let sk = null
      try { sk = await getSeckillByProduct(route.query.productId) } catch { sk = null }
      const skId = Number(route.query.seckillId) || 0
      const useSeckill = !!(sk && sk.status === 'active' && (!skId || sk.id === skId))
      seckill.value = useSeckill ? sk : null
      lines.value = [{
        ...p,
        quantity: Number(route.query.quantity || 1),
        skuId: sid,
        skuSpecsText: sku ? formatSku(sku.specs) : '',
        price: useSeckill ? sk.seckill_price : (sku ? sku.price : p.price),
        image: sku?.image || p.image,
        isSeckill: useSeckill,
        seckillId: useSeckill ? sk.id : 0
      }]
    } else {
      await cart.init()
      lines.value = cart.checkedList
      if (!lines.value.length) {
        showToast('请先勾选要结算的商品')
        router.replace('/cart')
        return
      }
    }
    const [addrs, avail, w] = await Promise.all([
      getAddresses(),
      getAvailableCoupons(goods.value, lines.value.map(l => l.category_id).filter(Boolean)),
      getWallet().catch(() => null)
    ])
    addresses.value = addrs
    selected.value = addrs.find(a => a.is_default) || addrs[0] || null
    coupons.value = avail
    wallet.value = w
    if (!addrs.length) {
      const saved = JSON.parse(localStorage.getItem('lastAddress') || 'null')
      if (saved) {
        receiver.value = saved.receiver
        address.value = saved.address
      }
    }
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="checkout">
    <van-nav-bar title="订单结算" left-arrow fixed placeholder @click-left="router.back()" />

    <van-loading v-if="loading" class="loading" />
    <template v-else>
      <div v-if="addresses.length" class="address-card" @click="showAddress = true">
        <van-icon name="location-o" class="addr-icon" />
        <div class="addr-info">
          <div class="addr-line1">
            <span class="addr-receiver">{{ selected.receiver }}</span>
            <span class="addr-phone">{{ selected.phone }}</span>
            <van-tag v-if="selected.is_default" type="danger">默认</van-tag>
          </div>
          <div class="addr-detail">{{ selected.detail }}</div>
        </div>
        <van-icon name="arrow" class="addr-arrow" />
      </div>
      <van-cell-group v-else inset class="address-manual">
        <van-field v-model="receiver" label="收货人" placeholder="请输入收货人姓名" />
        <van-field v-model="address" label="收货地址" type="textarea" rows="2" autosize placeholder="请输入收货地址" />
        <van-cell title="维护地址簿" icon="add-o" is-link @click="router.push('/addresses?add=1')" />
      </van-cell-group>

      <div class="goods-card">
        <div v-for="l in lines" :key="l.id" class="goods-item">
          <img :src="l.image" :alt="l.name" loading="lazy" />
          <div class="info">
            <div class="name">{{ l.name }}</div>
            <div v-if="l.skuSpecsText" class="sku">{{ l.skuSpecsText }}</div>
            <div class="sub">{{ formatPrice(l.price) }} × {{ l.quantity }}</div>
          </div>
        </div>
        <van-cell title="商品金额" :value="formatPrice(goods)" />
        <van-cell title="运费" :value="freight > 0 ? formatPrice(freight) : '包邮'" />
        <van-cell title="优惠券" :value="couponText" is-link @click="showCoupon = true" />
        <van-field v-model="remark" label="订单备注" placeholder="选填，给商家留言" maxlength="100" />
      </div>

      <div class="wallet-deduct">
        <div class="wd-row">
          <div class="wd-info">
            <div class="wd-name">余额抵扣 <span class="wd-avail">可用 ¥{{ walletBalance.toFixed(2) }}</span></div>
            <div class="wd-sub">本次可抵 ¥{{ (useBalance ? balanceValue : 0).toFixed(2) }}</div>
          </div>
          <van-switch v-model="useBalance" size="20" />
        </div>
        <div class="wd-row">
          <div class="wd-info">
            <div class="wd-name">积分抵扣 <span class="wd-avail">{{ walletPoints }} 积分</span></div>
            <div class="wd-sub">100 积分抵 1 元，本次抵 ¥{{ pointsValue.toFixed(2) }}</div>
          </div>
          <div class="points-input">
            <input v-model="pointsToUse" type="number" min="0" placeholder="0" />
            <span class="use-all" @click="useAllPoints">全部</span>
          </div>
        </div>
        <div v-if="pointsValue > 0 || balanceValue > 0" class="wd-summary">
          <span v-if="pointsValue > 0">积分 -¥{{ pointsValue.toFixed(2) }}</span>
          <span v-if="balanceValue > 0">余额 -¥{{ balanceValue.toFixed(2) }}</span>
        </div>
      </div>

      <div class="invoice-card">
        <div class="inv-head">
          <span class="inv-name">开具发票</span>
          <van-switch v-model="needInvoice" size="20" />
        </div>
        <div v-if="needInvoice" class="inv-body">
          <van-field v-model="invoiceTitle" label="发票抬头" placeholder="个人或公司全称" maxlength="100" />
          <van-field v-model="invoiceTaxNo" label="税号" placeholder="选填，企业请填纳税人识别号" maxlength="30" />
          <div class="inv-tip">电子普通发票，下单后可在订单详情查看进度</div>
        </div>
      </div>

      <van-submit-bar
        :price="Math.round(total * 100)"
        button-text="提交订单"
        :loading="submitting"
        @submit="onSubmit"
      >
        <template v-if="totalDeduction > 0" #tip>已优惠 ¥{{ totalDeduction.toFixed(2) }}</template>
      </van-submit-bar>
    </template>

    <van-popup v-model:show="showAddress" position="bottom" round class="pick-popup">
      <div class="pick-title">选择收货地址</div>
      <div class="pick-list">
        <div v-for="a in addresses" :key="a.id" class="pick-item" @click="pickAddress(a)">
          <div class="pick-main">
            <div class="addr-line1">
              <span class="addr-receiver">{{ a.receiver }}</span>
              <span class="addr-phone">{{ a.phone }}</span>
              <van-tag v-if="a.is_default" type="danger">默认</van-tag>
            </div>
            <div class="addr-detail">{{ a.detail }}</div>
          </div>
          <van-icon v-if="selected?.id === a.id" name="success" class="pick-check" />
        </div>
      </div>
      <div class="pick-actions">
        <van-button round block plain type="danger" @click="router.push('/addresses')">管理地址</van-button>
      </div>
    </van-popup>

    <van-popup v-model:show="showCoupon" position="bottom" round class="pick-popup">
      <div class="pick-title">选择优惠券</div>
      <div class="pick-list">
        <div class="pick-item" @click="pickCoupon(null)">
          <div class="pick-main">不使用优惠券</div>
          <van-icon v-if="!coupon" name="success" class="pick-check" />
        </div>
        <div v-for="c in coupons" :key="c.id" class="pick-item" @click="pickCoupon(c)">
          <div class="pick-main">
            <div class="coupon-name">{{ c.name }}
              <span class="coupon-amount">{{ c.type === 'discount' ? `${(Number(c.discount) * 10).toFixed(1)}折` : `-¥${Number(c.amount)}` }}</span>
            </div>
            <div class="coupon-cond">{{ Number(c.min_amount) > 0 ? `满${Number(c.min_amount)}可用 · ` : '' }}{{ String(c.expire_at).replace('T', ' ').slice(0, 10) }} 到期</div>
          </div>
          <van-icon v-if="coupon?.id === c.id" name="success" class="pick-check" />
        </div>
        <div v-if="!coupons.length" class="coupon-empty">当前订单金额暂无可用优惠券</div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.checkout {
  padding-bottom: 60px;
}
.loading {
  margin: 60px auto;
}
.address-card {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--surface);
  border-radius: var(--radius-md);
  margin: 12px;
  padding: 14px 12px;
  cursor: pointer;
}
.addr-icon {
  font-size: 20px;
  color: var(--brand);
}
.addr-info {
  flex: 1;
  min-width: 0;
}
.addr-line1 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.addr-receiver {
  font-size: 15px;
  font-weight: 600;
}
.addr-phone {
  font-size: 13px;
  color: var(--text-3);
}
.addr-detail {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
  margin-top: 4px;
}
.addr-arrow {
  color: var(--text-5);
}
.address-manual {
  margin-top: 12px;
}
.goods-card {
  background: var(--surface);
  border-radius: var(--radius-md);
  margin: 12px;
  overflow: hidden;
}
.goods-item {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--fill-2);
}
.goods-item img {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
}
.info {
  flex: 1;
  min-width: 0;
}
.info .name {
  font-size: 14px;
  line-height: 1.4;
}
.info .sku {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 2px;
}
.info .sub {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 4px;
}
.pick-popup {
  padding-bottom: env(safe-area-inset-bottom);
}
.pick-title {
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  padding: 16px 0 8px;
}
.pick-list {
  max-height: 50vh;
  overflow-y: auto;
  padding: 4px 16px;
}
.pick-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--fill-2);
  cursor: pointer;
}
.pick-main {
  flex: 1;
  min-width: 0;
  font-size: 14px;
}
.pick-check {
  color: var(--brand);
  font-size: 18px;
}
.pick-actions {
  margin: 12px 16px 16px;
}
.coupon-name {
  font-size: 14px;
  font-weight: 600;
}
.coupon-amount {
  color: var(--brand);
  margin-left: 6px;
}
.coupon-cond {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 4px;
}
.coupon-empty {
  text-align: center;
  font-size: 13px;
  color: var(--text-4);
  padding: 20px 0;
}
.wallet-deduct {
  background: var(--surface);
  border-radius: var(--radius-md);
  margin: 12px;
  padding: 4px 12px;
}
.wd-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid var(--fill-2);
}
.wd-row:last-of-type { border-bottom: none; }
.wd-info { flex: 1; min-width: 0; }
.wd-name { font-size: 14px; font-weight: 500; }
.wd-avail { font-size: 11px; color: var(--text-4); font-weight: 400; margin-left: 6px; }
.wd-sub { font-size: 11px; color: var(--text-4); margin-top: 3px; }
.points-input {
  display: flex; align-items: center; gap: 6px;
}
.points-input input {
  width: 72px; height: 30px; border: 1px solid var(--border-2); border-radius: 6px;
  text-align: center; font-size: 13px; background: var(--bg);
}
.use-all {
  font-size: 12px; color: var(--brand); padding: 4px 8px;
  border: 1px solid var(--brand); border-radius: 12px; cursor: pointer;
}
.wd-summary {
  padding: 8px 0 12px; font-size: 12px; color: var(--brand);
  display: flex; gap: 12px;
}
.invoice-card {
  margin: 0 12px 10px;
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 4px 12px;
}
.inv-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 0;
}
.inv-name { font-size: 14px; font-weight: 600; }
.inv-tip { font-size: 11px; color: var(--text-light); padding: 2px 4px 10px; }
</style>
