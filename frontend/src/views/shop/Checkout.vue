<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProduct, createOrder, getAddresses, getAvailableCoupons, getWallet, getSeckillByProduct } from '@/api/shop'
import { useCartStore } from '@/stores/cart'
import { formatPrice, formatSku, formatDate } from '@/utils/format'
import { trackEvent } from '@/utils/analytics'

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
  return Math.min(Number(c.amount), goods.value)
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
const couponText = computed(() => {
  if (coupon.value) return `-${formatPrice(discount.value)}`
  return coupons.value.length ? `${coupons.value.length} 张可用` : '暂无可用'
})
const totalQuantity = computed(() => lines.value.reduce((s, l) => s + Number(l.quantity || 0), 0))
// 「全部」只取本单真正用得上的积分，避免输入一个永远抵不完的大数字
const maxUsablePoints = computed(() => {
  const cap = Math.min(walletPoints.value, Math.floor(payableBase.value) * POINTS_PER_YUAN)
  return Math.floor(cap / POINTS_PER_YUAN) * POINTS_PER_YUAN
})

const useAllPoints = () => {
  pointsToUse.value = maxUsablePoints.value > 0 ? String(maxUsablePoints.value) : ''
}
const normalizePoints = () => {
  const n = Math.floor(Math.min(wantPoints.value, maxUsablePoints.value) / POINTS_PER_YUAN) * POINTS_PER_YUAN
  pointsToUse.value = n > 0 ? String(n) : ''
}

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
  if (!lines.value.length) {
    showToast('订单商品已失效，请重新选择')
    return
  }
  let payload
  if (addresses.value.length) {
    const a = selected.value || addresses.value.find(x => x.is_default) || addresses.value[0]
    if (!a) {
      showToast('请选择收货地址')
      return
    }
    selected.value = a
    payload = { receiver: a.receiver, address: a.phone ? `${a.phone} ${a.detail}` : a.detail }
  } else {
    if (!receiver.value.trim() || !address.value.trim()) {
      showToast('请填写收货人和收货地址')
      return
    }
    payload = { receiver: receiver.value.trim(), address: address.value.trim() }
  }

  payload.remark = remark.value.trim()
  if (coupon.value) payload.couponId = coupon.value.record_id
  payload.useBalance = useBalance.value
  payload.pointsToUse = pointsValue.value * POINTS_PER_YUAN
  if (seckill.value) payload.seckillId = seckill.value.id

  if (needInvoice.value) {
    const title = invoiceTitle.value.trim()
    if (!title) {
      showToast('请填写发票抬头')
      return
    }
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

  submitting.value = true
  try {
    const order = await createOrder(payload)
    trackEvent('order_created', {
      orderId: order.id,
      metadata: {
        amount: order.totalAmount ?? order.total_amount,
        itemCount: lines.value.reduce((n, item) => n + Number(item.quantity || 0), 0)
      }
    })
    if (!addresses.value.length) {
      localStorage.setItem('lastAddress', JSON.stringify({ receiver: receiver.value, address: address.value }))
    }
    if (!isDirect.value) cart.init().catch(() => {})
    router.replace(`/pay/${order.id}`)
  } catch (e) {
    showToast(e.message)
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  trackEvent('checkout', { metadata: { direct: isDirect.value } })
  try {
    if (isDirect.value) {
      const p = await getProduct(route.query.productId)
      const sid = Number(route.query.skuId) || 0
      const sku = sid > 0 ? p.skus?.find(s => s.id === sid) : null
      // 秒杀：校验活动仍进行中后用秒杀价展示
      let sk = null
      try { sk = await getSeckillByProduct(route.query.productId) } catch { sk = null }
      const skId = Number(route.query.seckillId) || 0
      const useSeckill = !!(sid === 0 && sk && sk.status === 'active' && (!skId || sk.id === skId))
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
    const categoryAmounts = {}
    for (const l of lines.value) {
      const cid = Number(l.category_id)
      if (cid) categoryAmounts[cid] = (categoryAmounts[cid] || 0) + Number(l.price) * Number(l.quantity)
    }
    const [addrs, avail, w] = await Promise.all([
      getAddresses(),
      getAvailableCoupons(goods.value, lines.value.map(l => l.category_id).filter(Boolean), categoryAmounts),
      getWallet().catch(() => null)
    ])
    addresses.value = Array.isArray(addrs) ? addrs : []
    selected.value = addresses.value.find(a => a.is_default) || addresses.value[0] || null
    coupons.value = Array.isArray(avail) ? avail : []
    wallet.value = w
    if (!addresses.value.length) {
      try {
        const saved = JSON.parse(localStorage.getItem('lastAddress') || 'null')
        if (saved) {
          receiver.value = saved.receiver || ''
          address.value = saved.address || ''
        }
      } catch {
        // 本地缓存损坏时保持手填为空，不影响结算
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
    <van-nav-bar title="结算" left-arrow fixed placeholder @click-left="router.back()" />

    <van-loading v-if="loading" class="loading" />
    <template v-else>
      <div class="checkout-shell">
        <div class="checkout-main">
          <header class="checkout-head">
            <div>
              <p class="checkout-eyebrow">CHECKOUT / 结算</p>
              <h1 class="checkout-title">确认订单</h1>
            </div>
            <span class="checkout-count">{{ totalQuantity }} 件</span>
          </header>

          <section class="co-section co-address">
            <div class="section-head">
              <div class="section-head__left">
                <span class="section-index">01</span>
                <span class="section-label">收货信息</span>
              </div>
              <button
                v-if="addresses.length"
                type="button"
                class="section-action"
                @click="showAddress = true"
              >更换</button>
              <button
                v-else
                type="button"
                class="section-action"
                @click="router.push('/addresses?add=1')"
              >地址簿</button>
            </div>

            <div v-if="selected" class="address-card" @click="showAddress = true">
              <van-icon name="location-o" class="addr-icon" />
              <div class="addr-info">
                <div class="addr-line1">
                  <span class="addr-receiver">{{ selected.receiver }}</span>
                  <span class="addr-phone">{{ selected.phone }}</span>
                  <span v-if="selected.is_default" class="addr-default">默认</span>
                </div>
                <div class="addr-detail">{{ selected.detail }}</div>
              </div>
              <van-icon name="arrow" class="addr-arrow" />
            </div>

            <div v-else class="manual-address">
              <van-field v-model="receiver" label="收货人" placeholder="请输入收货人姓名" />
              <van-field
                v-model="address"
                label="收货地址"
                type="textarea"
                rows="2"
                autosize
                placeholder="请输入收货地址"
              />
            </div>
          </section>

          <section class="co-section co-goods">
            <div class="section-head">
              <div class="section-head__left">
                <span class="section-index">02</span>
                <span class="section-label">商品清单</span>
              </div>
              <span class="section-meta">{{ totalQuantity }} 件</span>
            </div>

            <div class="goods-list">
              <div v-for="l in lines" :key="l.id" class="goods-item">
                <img :src="l.image" :alt="l.name" />
                <div class="goods-info">
                  <div class="goods-name">{{ l.name }}</div>
                  <div v-if="l.skuSpecsText" class="goods-sku">{{ l.skuSpecsText }}</div>
                  <div class="goods-meta">
                    <span>{{ formatPrice(l.price) }} × {{ l.quantity }}</span>
                    <span class="goods-line">{{ formatPrice(Number(l.price) * l.quantity) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="fee-block">
              <div class="fee-row">
                <span>商品金额</span>
                <span>{{ formatPrice(goods) }}</span>
              </div>
              <div class="fee-row">
                <span>运费</span>
                <span>{{ freight > 0 ? formatPrice(freight) : '包邮' }}</span>
              </div>
              <button type="button" class="fee-row fee-row--link" @click="showCoupon = true">
                <span>优惠券</span>
                <span class="fee-value" :class="{ 'is-deduct': discount > 0 }">
                  {{ couponText }}
                  <van-icon name="arrow" />
                </span>
              </button>
            </div>

            <label class="remark-field">
              <span class="remark-label">订单备注</span>
              <input
                v-model="remark"
                type="text"
                maxlength="100"
                placeholder="选填，给商家留言"
              />
            </label>
          </section>

          <section class="co-section co-deduct">
            <div class="section-head">
              <div class="section-head__left">
                <span class="section-index">03</span>
                <span class="section-label">账户抵扣</span>
              </div>
              <span class="section-meta">可选</span>
            </div>

            <div class="wd-row">
              <div class="wd-info">
                <div class="wd-name">余额抵扣 <span class="wd-avail">可用 ¥{{ walletBalance.toFixed(2) }}</span></div>
                <div class="wd-sub">本次可抵 ¥{{ (useBalance ? balanceValue : 0).toFixed(2) }}</div>
              </div>
              <van-switch v-model="useBalance" size="20" :disabled="walletBalance <= 0" />
            </div>

            <div class="wd-row">
              <div class="wd-info">
                <div class="wd-name">积分抵扣 <span class="wd-avail">{{ walletPoints }} 积分</span></div>
                <div class="wd-sub">100 积分抵 1 元，本次抵 ¥{{ pointsValue.toFixed(2) }}</div>
              </div>
              <div class="points-input">
                <input
                  v-model="pointsToUse"
                  type="number"
                  min="0"
                  placeholder="0"
                  :disabled="walletPoints <= 0"
                  @blur="normalizePoints"
                />
                <button
                  type="button"
                  class="use-all"
                  :disabled="walletPoints <= 0"
                  @click="useAllPoints"
                >全部</button>
              </div>
            </div>

            <div v-if="pointsValue > 0 || balanceValue > 0" class="wd-summary">
              <span v-if="pointsValue > 0">积分 -¥{{ pointsValue.toFixed(2) }}</span>
              <span v-if="balanceValue > 0">余额 -¥{{ balanceValue.toFixed(2) }}</span>
            </div>
          </section>

          <section class="co-section co-invoice">
            <div class="inv-head">
              <div class="section-head__left">
                <span class="section-index">04</span>
                <span class="section-label">发票</span>
              </div>
              <van-switch v-model="needInvoice" size="20" />
            </div>

            <div v-if="needInvoice" class="inv-body">
              <van-field v-model="invoiceTitle" label="发票抬头" placeholder="个人或公司全称" maxlength="100" />
              <van-field v-model="invoiceTaxNo" label="税号" placeholder="选填，企业请填纳税人识别号" maxlength="30" />
              <p class="inv-tip">电子普通发票，下单后可在订单详情查看进度</p>
            </div>
          </section>

          <div class="checkout-note">
            <span>{{ freight > 0 ? '运费按实际收取' : '本单包邮' }}</span>
            <span>48 小时内发出</span>
            <span>7 天无理由退换</span>
          </div>
        </div>

        <aside class="checkout-aside">
          <div class="summary-card">
            <div class="summary-head">
              <p class="summary-eyebrow">ORDER SUMMARY</p>
              <h2 class="summary-title">订单摘要</h2>
            </div>
            <div class="summary-rows">
              <div class="summary-row">
                <span>商品金额</span>
                <span>{{ formatPrice(goods) }}</span>
              </div>
              <div class="summary-row">
                <span>运费</span>
                <span>{{ freight > 0 ? formatPrice(freight) : '包邮' }}</span>
              </div>
              <button type="button" class="summary-row summary-row--link" @click="showCoupon = true">
                <span>优惠券</span>
                <span class="summary-value" :class="{ 'is-deduct': discount > 0 }">
                  {{ couponText }}
                  <van-icon name="arrow" class="summary-arrow" />
                </span>
              </button>
              <div v-if="pointsValue > 0" class="summary-row">
                <span>积分抵扣</span>
                <span class="is-deduct">-{{ formatPrice(pointsValue) }}</span>
              </div>
              <div v-if="balanceValue > 0" class="summary-row">
                <span>余额抵扣</span>
                <span class="is-deduct">-{{ formatPrice(balanceValue) }}</span>
              </div>
            </div>
            <div class="summary-total">
              <span>应付合计</span>
              <strong>{{ formatPrice(total) }}</strong>
            </div>
            <button type="button" class="summary-submit" :disabled="submitting" @click="onSubmit">
              {{ submitting ? '提交中...' : '提交订单' }}
            </button>
          </div>
        </aside>
      </div>

      <Teleport to="body">
        <van-submit-bar
          v-show="!showAddress && !showCoupon"
          class="checkout-submit-bar"
          :price="Math.round(total * 100)"
          button-text="提交订单"
          :loading="submitting"
          @submit="onSubmit"
        />
      </Teleport>
    </template>

    <van-popup v-model:show="showAddress" position="bottom" class="pick-popup">
      <div class="pick-title">选择收货地址</div>
      <div class="pick-list">
        <div v-for="a in addresses" :key="a.id" class="pick-item" @click="pickAddress(a)">
          <div class="pick-main">
            <div class="addr-line1">
              <span class="addr-receiver">{{ a.receiver }}</span>
              <span class="addr-phone">{{ a.phone }}</span>
              <span v-if="a.is_default" class="addr-default">默认</span>
            </div>
            <div class="addr-detail">{{ a.detail }}</div>
          </div>
          <van-icon v-if="selected?.id === a.id" name="success" class="pick-check" />
        </div>
      </div>
      <div class="pick-actions">
        <van-button block plain class="pick-manage" @click="router.push('/addresses')">管理地址</van-button>
      </div>
    </van-popup>

    <van-popup v-model:show="showCoupon" position="bottom" class="pick-popup">
      <div class="pick-title">选择优惠券</div>
      <div class="pick-list">
        <div class="pick-item" @click="pickCoupon(null)">
          <div class="pick-main">不使用优惠券</div>
          <van-icon v-if="!coupon" name="success" class="pick-check" />
        </div>
        <div v-for="c in coupons" :key="c.record_id" class="pick-item" @click="pickCoupon(c)">
          <div class="pick-main">
            <div class="coupon-name">{{ c.name }}
              <span class="coupon-amount">{{ c.type === 'discount' ? `${(Number(c.discount) * 10).toFixed(1)}折` : `-¥${Number(c.amount)}` }}</span>
            </div>
            <div class="coupon-cond">{{ Number(c.min_amount) > 0 ? `满${Number(c.min_amount)}可用 · ` : '' }}{{ formatDate(c.expire_at) }} 到期</div>
          </div>
          <van-icon v-if="coupon?.record_id === c.record_id" name="success" class="pick-check" />
        </div>
        <div v-if="!coupons.length" class="coupon-empty">当前订单金额暂无可用优惠券</div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.checkout {
  background: var(--bg);
  min-height: 100vh;
  color: var(--text-1);
}
.checkout-shell {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 0 calc(104px + env(safe-area-inset-bottom, 0px));
}
.checkout-main { min-width: 0; }
.checkout-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  padding: 20px var(--gutter) 14px;
}
.checkout-eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.2em;
  color: var(--text-4);
}
.checkout-title {
  margin: 8px 0 0;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 300;
  line-height: 1.12;
  letter-spacing: -0.01em;
  color: var(--text-1);
}
.checkout-count {
  flex: none;
  padding-bottom: 4px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.14em;
  color: var(--text-4);
}
.loading { margin: 60px auto; }

/* 连续纸面：不再给每个模块套一张厚卡片，改用发丝线和留白分组 */
.co-section {
  padding: 0 var(--gutter);
  border-top: 1px solid var(--border-1);
}
.co-invoice { border-bottom: 1px solid var(--border-1); }
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 13px 0 9px;
}
.section-head__left {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.section-index {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.12em;
  color: var(--text-5);
}
.section-label {
  font-size: 12px;
  letter-spacing: 0.08em;
  color: var(--text-2);
}
.section-meta {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  color: var(--text-4);
}
.section-action {
  flex: none;
  border: 0;
  border-bottom: 1px solid var(--border-2);
  background: transparent;
  padding: 0 0 2px;
  font-family: inherit;
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--text-3);
  cursor: pointer;
}
.section-action:hover {
  color: var(--brand-deep);
  border-color: var(--brand-deep);
}

/* 收货信息 */
.address-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 2px 0 14px;
  cursor: pointer;
}
.addr-icon {
  flex: none;
  font-size: 17px;
  color: var(--text-3);
}
.addr-info { flex: 1; min-width: 0; }
.addr-line1 {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}
.addr-receiver {
  font-size: 14px;
  letter-spacing: 0.04em;
  color: var(--text-1);
}
.addr-phone {
  font-size: 11px;
  color: var(--text-4);
  font-variant-numeric: tabular-nums;
}
.addr-default {
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding: 0 5px;
  border: 1px solid var(--border-2);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.08em;
  color: var(--brand-deep);
}
.addr-detail {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--text-3);
}
.addr-arrow { flex: none; color: var(--text-5); }
.manual-address { padding-bottom: 8px; }

/* Vant 输入行统一成纸面细线，不用圆角白卡 */
.checkout :deep(.van-cell) {
  background: transparent;
  padding: 12px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}
.checkout :deep(.van-cell::after) {
  left: 0;
  right: 0;
  border-color: var(--border-1);
}
.checkout :deep(.van-field__label) {
  width: 74px;
  color: var(--text-4);
  font-size: 11px;
}
.checkout :deep(.van-field__control) {
  color: var(--text-1);
  font-size: 12px;
}
.checkout :deep(.van-field__control::placeholder) {
  color: var(--text-5);
}

/* 商品 */
.goods-list { margin-top: 2px; }
.goods-item {
  display: flex;
  gap: 14px;
  padding: 12px 0;
  border-top: 1px solid var(--border-1);
}
.goods-item:first-child { border-top: 0; padding-top: 4px; }
.goods-item img {
  width: 72px;
  height: 92px;
  flex: 0 0 72px;
  display: block;
  object-fit: cover;
  background: var(--fill-2);
}
.goods-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.goods-name {
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-1);
}
.goods-sku {
  margin-top: 4px;
  font-size: 10px;
  letter-spacing: 0.02em;
  color: var(--text-4);
}
.goods-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-top: auto;
  padding-top: 10px;
  font-size: 11px;
  color: var(--text-4);
  font-variant-numeric: tabular-nums;
}
.goods-line {
  font-family: var(--font-display);
  font-size: 14px;
  color: var(--text-1);
}

/* 金额行 */
.fee-block { border-top: 1px solid var(--border-1); }
.fee-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border: 0;
  background: transparent;
  font-family: inherit;
  font-size: 11px;
  color: var(--text-3);
  text-align: left;
}
.fee-row + .fee-row { border-top: 1px solid var(--border-1); }
.fee-row > span:last-child { color: var(--text-1); }
.fee-row--link { cursor: pointer; }
.fee-row--link:hover > span:first-child { color: var(--text-1); }
.fee-value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2) !important;
}
.fee-value .van-icon { color: var(--text-5); }
.is-deduct { color: var(--brand-deep) !important; }

/* 备注 */
.remark-field {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 13px 0 16px;
  border-top: 1px solid var(--border-1);
  cursor: text;
}
.remark-label {
  flex: 0 0 74px;
  font-size: 11px;
  color: var(--text-4);
}
.remark-field input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  padding: 0;
  background: transparent;
  font-family: inherit;
  font-size: 12px;
  color: var(--text-1);
}
.remark-field input::placeholder { color: var(--text-5); }

/* 抵扣 */
.wd-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-top: 1px solid var(--border-1);
}
.wd-row:first-of-type { border-top: 0; }
.wd-info { flex: 1; min-width: 0; }
.wd-name { font-size: 12px; color: var(--text-1); }
.wd-avail {
  margin-left: 6px;
  font-size: 9px;
  letter-spacing: 0.02em;
  color: var(--text-4);
}
.wd-sub {
  margin-top: 3px;
  font-size: 10px;
  color: var(--text-4);
  letter-spacing: 0.02em;
}
.points-input { display: flex; align-items: center; gap: 6px; flex: none; }
.points-input input {
  width: 64px;
  height: 30px;
  padding: 0 6px;
  border: 1px solid var(--border-2);
  border-radius: 0;
  background: transparent;
  font-family: inherit;
  font-size: 12px;
  text-align: center;
  color: var(--text-1);
  outline: none;
}
.points-input input:focus { border-color: var(--text-2); }
.points-input input:disabled { opacity: 0.45; }
.use-all {
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--border-2);
  border-radius: 0;
  background: transparent;
  font-family: inherit;
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-3);
  cursor: pointer;
}
.use-all:hover { color: var(--text-1); border-color: var(--text-2); }
.use-all:disabled { opacity: 0.45; cursor: default; }
.wd-summary {
  display: flex;
  gap: 14px;
  padding: 10px 0 14px;
  border-top: 1px solid var(--border-1);
  font-size: 10px;
  color: var(--brand-deep);
}

/* 发票 */
.inv-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 13px 0 10px;
}
.inv-body { padding-bottom: 6px; }
.inv-body :deep(.van-cell) { border-top: 1px solid var(--border-1); }
.inv-tip {
  margin: 8px 0 14px;
  font-size: 10px;
  line-height: 1.6;
  color: var(--text-5);
}
.checkout-note { display: none; }

/* 桌面摘要 */
.checkout-aside { display: none; }
.summary-card { background: transparent; }
.summary-head {
  padding: 8px 0 16px;
  border-bottom: 1px solid var(--border-1);
}
.summary-eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.2em;
  color: var(--text-4);
}
.summary-title {
  margin: 8px 0 0;
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 300;
  line-height: 1.15;
  color: var(--text-1);
}
.summary-rows { padding: 4px 0 0; }
.summary-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border: 0;
  background: transparent;
  font-family: inherit;
  font-size: 11px;
  color: var(--text-3);
  text-align: left;
}
.summary-row + .summary-row { border-top: 1px solid var(--border-1); }
.summary-row > span:last-child {
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
.summary-row--link { cursor: pointer; }
.summary-row--link:hover > span:first-child { color: var(--text-1); }
.summary-value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.summary-arrow { font-size: 11px; color: var(--text-5); }
.summary-total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin-top: 8px;
  padding: 18px 0 16px;
  border-top: 1px solid var(--border-1);
}
.summary-total span { font-size: 11px; color: var(--text-3); }
.summary-total strong {
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 300;
  line-height: 1;
  color: var(--text-1);
}
.summary-submit {
  width: 100%;
  height: 48px;
  margin-top: 8px;
  border: 0;
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.16em;
  cursor: pointer;
}
.summary-submit:disabled { opacity: 0.6; cursor: not-allowed; }

/* 移动端底栏 */
:global(.checkout-submit-bar) {
  background: var(--bg);
  border-top: 1px solid var(--border-1);
  padding: 0 0 env(safe-area-inset-bottom) 0;
  z-index: 200;
}
:global(.checkout-submit-bar .van-submit-bar__bar) {
  height: 58px;
  padding: 0 var(--gutter);
}
:global(.checkout-submit-bar .van-submit-bar__price) {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 300;
  color: var(--text-1) !important;
}
:global(.checkout-submit-bar .van-submit-bar__button) {
  width: 46%;
  max-width: 220px;
  height: 44px;
  border: 0;
  border-radius: 0;
  background: var(--action-solid-bg) !important;
  color: var(--action-solid-fg) !important;
  font-size: 11px;
  letter-spacing: 0.16em;
}
:global(.checkout-submit-bar .van-submit-bar__button--disabled) {
  background: var(--fill-3);
  color: var(--text-5);
}

/* 弹层 */
.pick-popup {
  background: var(--bg);
  padding-bottom: env(safe-area-inset-bottom);
}
.pick-title {
  padding: 20px var(--gutter) 10px;
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 300;
  letter-spacing: 0.02em;
  color: var(--text-1);
}
.pick-list {
  max-height: 50vh;
  overflow-y: auto;
  padding: 0 var(--gutter);
}
.pick-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.pick-main {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--text-2);
}
.pick-check { flex: none; color: var(--brand-deep); font-size: 16px; }
.pick-actions { margin: 16px var(--gutter) 20px; }
.pick-actions :deep(.van-button) {
  height: 44px;
  border-color: var(--border-2);
  border-radius: 0;
  color: var(--text-2);
  font-size: 11px;
  letter-spacing: 0.1em;
}
.pick-actions :deep(.pick-manage) {
  border-color: var(--border-2);
  color: var(--text-2) !important;
}
.coupon-name { font-size: 12px; color: var(--text-1); }
.coupon-amount { margin-left: 8px; color: var(--brand-deep); }
.coupon-cond { margin-top: 4px; font-size: 10px; color: var(--text-4); }
.coupon-empty { padding: 24px 0; text-align: center; font-size: 11px; color: var(--text-4); }

@media (min-width: 768px) and (max-width: 899px) {
  .checkout-shell {
    max-width: 720px;
    padding-left: 16px;
    padding-right: 16px;
  }
  .checkout-head { padding-left: 0; padding-right: 0; }
  .co-section { padding-left: 0; padding-right: 0; }
}

@media (min-width: 900px) {
  .checkout-shell {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 48px;
    align-items: start;
    padding: 0 24px 64px;
  }
  .checkout-head { padding: 22px 0 20px; }
  .checkout-title { font-size: 34px; }
  .co-section { padding: 0; }
  .checkout-aside {
    display: block;
    position: sticky;
    top: 56px;
    padding-top: 10px;
  }
  .fee-block { display: none; }
  .remark-field { border-bottom: 0; }
  .checkout-note {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    padding: 14px 0;
    border-bottom: 1px solid var(--border-1);
    font-size: 10px;
    letter-spacing: 0.04em;
    color: var(--text-5);
  }
  :global(.checkout-submit-bar) { display: none; }
}
</style>
