<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showConfirmDialog, showDialog } from 'vant'
import { getOrder, cancelOrder, receiveOrder, applyInvoice } from '@/api/shop'
import { formatPrice, orderStatusText, formatTime, formatSku } from '@/utils/format'
import OrderActions from '@/components/OrderActions.vue'
import PageState from '@/components/PageState.vue'

const route = useRoute()
const router = useRouter()
const order = ref(null)
const loading = ref(true)
const error = ref(false)
const actions = ref(null)

// 发票：展示开票信息 / 未开票可申请补开
const showInvoice = ref(false)
const invTitle = ref('')
const invTaxNo = ref('')
const applying = ref(false)
const openApplyInvoice = () => {
  invTitle.value = ''
  invTaxNo.value = ''
  showInvoice.value = true
}
const submitApplyInvoice = async () => {
  const title = invTitle.value.trim()
  if (!title) return showToast('请填写发票抬头')
  applying.value = true
  try {
    await applyInvoice(order.value.id, { title, taxNo: invTaxNo.value.trim(), type: 'electronic' })
    showInvoice.value = false
    showToast('已提交开票申请')
    fetchOrder()
  } catch (e) {
    showToast(e.message)
  } finally {
    applying.value = false
  }
}
const viewInvoice = () => {
  const inv = order.value?.invoice
  if (!inv) return
  showDialog({
    title: '电子普通发票（演示）',
    message: `抬头：${inv.title}\n税号：${inv.tax_no || '—'}\n金额：¥${Number(inv.amount).toFixed(2)}\n发票号：INV-${inv.id}\n开具时间：${formatTime(inv.issued_at)}`,
    confirmButtonText: '知道了'
  }).catch(() => {})
}

const PAY_METHOD_TEXT = { weixin: '微信支付', alipay: '支付宝', balance: '余额支付', cod: '货到付款' }
const CARRIERS = ['顺丰速运', '中通快递', '圆通速递', '韵达快递', '京东物流', '德邦快递']
const padTrack = id => `${CARRIERS[id % CARRIERS.length].slice(0, 2)}${String(1000000 + id).slice(-7)}`

const fetchOrder = async () => {
  error.value = false
  try {
    order.value = await getOrder(route.params.id)
  } catch {
    error.value = true
  }
}

// 运单信息（老数据无运单时按订单号生成确定性模拟值）
const shipped = computed(() => ['pending_receipt', 'pending_review', 'completed', 'after_sale'].includes(order.value?.status))
const trackingInfo = computed(() => {
  const o = order.value
  if (!o) return null
  const id = Number(o.id)
  const carrier = o.carrier || CARRIERS[id % CARRIERS.length]
  const trackingNo = o.tracking_no || padTrack(id)
  return { carrier, trackingNo }
})
const copyTracking = () => {
  const t = trackingInfo.value
  if (!t) return
  navigator.clipboard?.writeText(t.trackingNo)
  showToast('运单号已复制')
}
const mapOrigin = '杭州仓'
const mapDest = computed(() => {
  const addr = order.value?.address || ''
  return addr ? addr.slice(0, 6) : '收货地'
})
const mapReached = computed(() => ['pending_review', 'completed'].includes(order.value?.status))

// 富物流时间轴：节点带状态图标 / 地点 / 时间
const shipProgress = computed(() => {
  const o = order.value
  if (!o) return { current: '', nodes: [] }
  const fmt = t => (t ? formatTime(t) : '')
  const shift = (t, sec) => (t ? formatTime(new Date(new Date(t).getTime() + sec * 1000)) : '')
  const nodes = [{ icon: 'orders-o', title: '已下单', desc: '订单提交成功', loc: '微商城', time: fmt(o.created_at), done: true }]
  if (o.status === 'cancelled') {
    nodes.push({ icon: 'close', title: '订单已取消', desc: '库存已退回', loc: '-', time: '', done: true })
    return { current: '已取消', nodes }
  }
  if (o.status === 'pending_payment') {
    nodes.push({ icon: 'pay-circle', title: '等待付款', desc: '请尽快完成支付', loc: '-', time: '', done: false })
    return { current: '待付款', nodes }
  }
  nodes.push({ icon: 'success', title: '已付款', desc: `${PAY_METHOD_TEXT[o.pay_method] || '在线支付'} 支付成功`, loc: '线上支付', time: fmt(o.paid_at), done: true })
  if (shipped.value) {
    nodes.push({ icon: 'shop', title: '商家已发货', desc: '包裹已打包并交付承运商', loc: '杭州仓', time: shift(o.paid_at, 2 * 3600), done: true })
    nodes.push({ icon: 'logistics', title: '运输中', desc: '快件已到达分拨中心', loc: '上海转运中心', time: shift(o.paid_at, 8 * 3600), done: true })
  }
  if (o.status === 'pending_receipt') {
    nodes.push({ icon: 'location-o', title: '派送中', desc: '快递员正在为您派送，请保持电话畅通', loc: '收货城市', time: shift(o.paid_at, 20 * 3600), done: false })
    return { current: '派送中', nodes }
  }
  if (['pending_review', 'completed', 'after_sale'].includes(o.status)) {
    nodes.push({ icon: 'location-o', title: '派送中', desc: '快递员已完成派送', loc: '收货城市', time: shift(o.paid_at, 20 * 3600), done: true })
    nodes.push({ icon: 'success', title: '已签收', desc: '本人签收，感谢你的购买', loc: o.address || '收货地址', time: fmt(o.received_at), done: true })
    if (o.status === 'pending_review') return { current: '已签收，待评价', nodes }
    if (o.status === 'after_sale') {
      nodes.push({ icon: 'service', title: '售后处理中', desc: '客服正在处理你的申请', loc: '-', time: '', done: false })
      return { current: '售后处理中', nodes }
    }
    return { current: '已完成', nodes }
  }
  return { current: orderStatusText[o.status] || o.status, nodes }
})

const onCancel = async () => {
  try {
    await showConfirmDialog({ title: '取消订单', message: '确定取消该订单吗？库存将退回。' })
  } catch { return }
  try {
    await cancelOrder(order.value.id)
    showToast('订单已取消')
    fetchOrder()
  } catch (e) { showToast(e.message) }
}

const onReceive = async () => {
  try {
    await showConfirmDialog({ title: '确认收货', message: '请确认已收到商品，确认后订单完成并可立即评价。' })
  } catch { return }
  try {
    await receiveOrder(order.value.id)
    showToast('已确认收货')
    await fetchOrder()
    // 收货后自动唤起评价弹窗
    nextTick(() => actions.value?.openReview(order.value))
  } catch (e) { showToast(e.message) }
}

onMounted(async () => {
  await fetchOrder()
  loading.value = false
})
</script>

<template>
  <div class="order-detail">
    <van-nav-bar title="订单详情" left-arrow fixed placeholder @click-left="router.back()" />
    <van-skeleton v-if="loading" title :row="8" class="detail-skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="fetchOrder" />
    <template v-else-if="order">
      <div class="status-card" :class="order.status">
        <div class="status-text">{{ orderStatusText[order.status] }}</div>
        <div class="order-no">订单编号：{{ order.order_no }}</div>
      </div>

      <van-cell-group inset class="card">
        <van-cell title="收货人" :value="order.receiver" />
        <van-cell title="收货地址" :value="order.address" />
        <van-cell v-if="order.remark" title="订单备注" :value="order.remark" />
      </van-cell-group>

      <div class="goods-card">
        <div v-for="it in order.items" :key="it.id" class="goods-item" @click="router.push(`/product/${it.product_id}`)">
          <img :src="it.image" :alt="it.product_name" loading="lazy" />
          <div class="info">
            <div class="name">{{ it.product_name }}</div>
            <div v-if="formatSku(it.sku_specs)" class="sku">{{ formatSku(it.sku_specs) }}</div>
            <div class="sub">{{ formatPrice(it.price) }} × {{ it.quantity }}</div>
          </div>
        </div>
        <van-cell v-if="Number(order.discount_amount) > 0" title="优惠券减免" :value="`-${formatPrice(order.discount_amount)}`" value-class="discount-value" />
        <van-cell title="实付款" :value="formatPrice(order.total_amount)" />
      </div>

      <van-cell-group inset class="card invoice-block">
        <template v-if="order.invoice">
          <van-cell title="发票抬头" :value="order.invoice.title || '-'" />
          <van-cell v-if="order.invoice.tax_no" title="税号" :value="order.invoice.tax_no" />
          <van-cell title="开票金额" :value="formatPrice(order.invoice.amount)" />
          <van-cell title="发票状态">
            <template #value>
              <van-tag :type="order.invoice.status === 'issued' ? 'success' : 'warning'">
                {{ order.invoice.status === 'issued' ? '已开票' : '待开票' }}
              </van-tag>
            </template>
          </van-cell>
          <van-cell v-if="order.invoice.status === 'issued'" title="查看发票" is-link @click="viewInvoice" />
        </template>
        <van-cell v-else title="申请开票" label="电子普通发票，下单后可补开" is-link @click="openApplyInvoice" />
      </van-cell-group>

      <div class="card logistics-card">
        <div class="lg-title">
          <span>订单进度</span>
          <em class="lg-current">{{ shipProgress.current }}</em>
        </div>
        <div v-if="shipped && trackingInfo" class="track-head">
          <div class="track-text">
            <span class="track-carrier">{{ trackingInfo.carrier }}</span>
            <span class="track-no">{{ trackingInfo.trackingNo }}</span>
          </div>
          <van-button size="small" plain @click="copyTracking">复制</van-button>
        </div>
        <div v-if="shipped" class="lmap">
          <div class="lmap-track">
            <span class="lmap-dot from"></span>
            <span class="lmap-line"></span>
            <span class="lmap-moving" :class="{ reached: mapReached }"><van-icon name="logistics" /></span>
            <span class="lmap-dot to"></span>
          </div>
          <div class="lmap-cities"><span>{{ mapOrigin }}</span><span>{{ mapDest }}</span></div>
        </div>
        <div class="timeline">
          <div v-for="(n, i) in shipProgress.nodes" :key="i" class="tl-item" :class="{ done: n.done, last: i === shipProgress.nodes.length - 1 }">
            <div class="tl-icon"><van-icon :name="n.icon" /></div>
            <div class="tl-body">
              <div class="tl-title">{{ n.title }}</div>
              <div class="tl-desc">{{ n.desc }}</div>
              <div class="tl-meta">
                <van-icon name="location-o" />{{ n.loc }}<span v-if="n.time"> · {{ n.time }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <van-cell-group v-if="order.afterSale" inset class="card" title="售后信息">
        <van-cell title="申请原因" :value="order.afterSale.reason" />
        <van-cell title="处理状态" :value="order.afterSale.status === 'processing' ? '处理中' : '已退款'" />
        <van-cell title="退款金额" :value="formatPrice(order.afterSale.refund_amount)" />
        <van-cell title="申请时间" :value="formatTime(order.afterSale.created_at)" />
        <van-cell v-if="order.afterSale.handled_at" title="处理时间" :value="formatTime(order.afterSale.handled_at)" />
      </van-cell-group>

      <van-cell-group v-if="order.reviews?.length" inset class="card" title="我的评价">
        <div v-for="r in order.reviews" :key="r.id" class="review-item">
          <van-rate :model-value="r.rating" readonly :size="14" color="var(--brand)" void-color="var(--border-1)" />
          <div class="review-content">{{ r.content || '用户未填写评价内容' }}</div>
          <div class="review-time">{{ formatTime(r.created_at) }}</div>
        </div>
      </van-cell-group>

      <div class="actions">
        <template v-if="order.status === 'pending_payment'">
          <van-button round plain @click="onCancel">取消订单</van-button>
          <van-button round type="danger" @click="router.push(`/pay/${order.id}`)">去支付</van-button>
        </template>
        <template v-else-if="order.status === 'pending_receipt'">
          <van-button round plain @click="actions.openAfterSale(order)">申请售后</van-button>
          <van-button round type="danger" @click="onReceive">确认收货</van-button>
        </template>
        <template v-else-if="order.status === 'pending_review'">
          <van-button round plain @click="actions.openAfterSale(order)">申请售后</van-button>
          <van-button round type="danger" @click="actions.openReview(order)">评价</van-button>
        </template>
        <van-button v-else-if="order.status === 'completed'" round plain @click="actions.openAfterSale(order)">
          申请售后
        </van-button>
      </div>

      <OrderActions ref="actions" @done="fetchOrder" />
    </template>

    <van-popup v-model:show="showInvoice" position="bottom" round aria-label="申请开票">
      <div class="inv-popup">
        <div class="inv-popup-title">申请开票</div>
        <van-field v-model="invTitle" label="发票抬头" placeholder="个人或公司全称" maxlength="100" />
        <van-field v-model="invTaxNo" label="税号" placeholder="选填，企业请填纳税人识别号" maxlength="30" />
        <div class="inv-popup-tip">电子普通发票，提交后由商家开具</div>
        <van-button block type="primary" :loading="applying" @click="submitApplyInvoice">提交申请</van-button>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.order-detail {
  padding-bottom: 24px;
}
.detail-skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 16px 12px;
}
.steps {
  padding: 12px 16px 4px;
}
.step-title {
  font-size: 13px;
  font-weight: 500;
}
.step-desc {
  font-size: 11px;
  color: var(--text-4);
  margin-top: 2px;
}
.status-card {
  margin: 12px;
  border-radius: var(--radius-lg);
  padding: 20px 16px;
  color: var(--on-brand);
  background: var(--brand-gradient);
}
.status-card.completed { background: var(--success-gradient); }
.status-card.cancelled { background: var(--neutral-gradient); }
.status-card.after_sale { background: var(--warning-gradient); }
.status-text {
  font-size: 20px;
  font-weight: 700;
}
.order-no {
  font-size: 12px;
  opacity: 0.85;
  margin-top: 6px;
}
.card {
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
  cursor: pointer;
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
:deep(.discount-value) {
  color: var(--brand);
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin: 16px 12px;
}
.review-item {
  padding: 10px 16px;
  border-bottom: 1px solid var(--fill-2);
}
.review-content {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 6px;
  line-height: 1.5;
}
.review-time {
  font-size: 11px;
  color: var(--text-5);
  margin-top: 4px;
}
.logistics-card { background: var(--surface); border-radius: var(--radius-lg); margin: 12px; padding: 14px 16px; }
.lg-title { display: flex; justify-content: space-between; align-items: center; font-size: 15px; font-weight: 600; margin-bottom: 10px; }
.lg-current { font-style: normal; font-size: 12px; font-weight: 500; color: var(--brand); background: var(--brand-soft); padding: 2px 8px; border-radius: var(--radius-round); }
.track-head { display: flex; align-items: center; justify-content: space-between; background: var(--fill-1); border-radius: var(--radius-md); padding: 8px 12px; margin-bottom: 12px; }
.track-text { display: flex; flex-direction: column; gap: 2px; }
.track-carrier { font-size: 13px; font-weight: 600; }
.track-no { font-size: 11px; color: var(--text-4); font-family: ui-monospace, monospace; }
.lmap { background: linear-gradient(135deg, #eef6ff, #f5f0ff); border-radius: var(--radius-md); padding: 16px 14px 10px; margin-bottom: 12px; }
.lmap-track { position: relative; display: flex; align-items: center; height: 26px; }
.lmap-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--brand); flex: 0 0 10px; }
.lmap-dot.to { background: var(--success); }
.lmap-line { flex: 1; height: 2px; background: repeating-linear-gradient(90deg, var(--brand) 0 6px, transparent 6px 12px); margin: 0 6px; }
.lmap-moving { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); width: 24px; height: 24px; border-radius: 50%; background: #fff; display: flex; align-items: center; justify-content: center; color: var(--brand); box-shadow: 0 2px 6px rgba(0,0,0,.15); font-size: 14px; animation: truckMove 3s ease-in-out infinite alternate; }
.lmap-moving.reached { left: auto; right: 14px; animation: none; color: var(--success); }
.lmap-cities { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-3); margin-top: 6px; }
@keyframes truckMove { from { left: 14px; } to { left: calc(100% - 38px); } }
.timeline { position: relative; }
.tl-item { display: flex; gap: 10px; position: relative; padding-bottom: 14px; }
.tl-item:not(.last)::before { content: ''; position: absolute; left: 11px; top: 24px; bottom: 0; width: 2px; background: var(--fill-2); }
.tl-item.done:not(.last)::before { background: var(--brand); }
.tl-icon { width: 24px; height: 24px; border-radius: 50%; background: var(--fill-2); color: var(--text-4); display: flex; align-items: center; justify-content: center; font-size: 13px; flex: 0 0 24px; z-index: 1; }
.tl-item.done .tl-icon { background: var(--brand); color: #fff; }
.tl-body { flex: 1; min-width: 0; }
.tl-title { font-size: 13px; font-weight: 600; color: var(--text-2); }
.tl-item.done .tl-title { color: var(--text-1); }
.tl-desc { font-size: 12px; color: var(--text-4); margin-top: 2px; }
.tl-meta { font-size: 11px; color: var(--text-5); margin-top: 3px; display: flex; align-items: center; gap: 3px; }
.tl-meta .van-icon { font-size: 11px; }
.invoice-block { margin: 12px; border-radius: var(--radius-lg); overflow: hidden; }
.inv-popup { padding: 8px 4px 16px; }
.inv-popup-title { font-size: 16px; font-weight: 600; text-align: center; padding: 12px 0; }
.inv-popup-tip { font-size: 11px; color: var(--text-light); padding: 6px 16px 12px; }
</style>
