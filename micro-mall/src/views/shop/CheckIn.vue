<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getCheckinStatus, doCheckin, drawLottery } from '@/api/shop'
import { hapticLight, hapticMedium, hapticHeavy } from '@/utils/haptics'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const loading = ref(true)
const error = ref(false)
const checking = ref(false)
const status = ref({ checkedToday: false, streak: 0, totalDays: 0, monthDays: [], lotteryLeft: 0 })

const load = async () => {
  loading.value = true
  error.value = false
  try {
    status.value = await getCheckinStatus()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)

/* ===== 签到日历（当月） ===== */
const now = new Date()
const year = now.getFullYear()
const month = now.getMonth()
const pad = n => String(n).padStart(2, '0')
const todayStr = `${year}-${pad(month + 1)}-${pad(now.getDate())}`
const cells = computed(() => {
  const checked = new Set(status.value.monthDays)
  const firstWeekday = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  const arr = Array.from({ length: firstWeekday }, () => null)
  for (let d = 1; d <= days; d++) {
    const date = `${year}-${pad(month + 1)}-${pad(d)}`
    arr.push({ day: d, checked: checked.has(date), today: date === todayStr })
  }
  return arr
})

/* ===== 结果弹窗（签到成功 / 中奖 / 未中） ===== */
const result = ref(null)
const showResult = ref(false)
const goCoupons = () => {
  showResult.value = false
  router.push('/coupons')
}

const onCheckin = async () => {
  if (status.value.checkedToday || checking.value) return
  checking.value = true
  try {
    const r = await doCheckin()
    status.value.checkedToday = true
    status.value.streak = r.streak
    status.value.totalDays += 1
    status.value.monthDays = [...status.value.monthDays, todayStr]
    status.value.lotteryLeft = r.lotteryLeft
    result.value = {
      title: '签到成功',
      lines: [
        `已连续签到 ${r.streak} 天`,
        `获得 ${r.pointsEarned || 10} 积分`,
        '获得 满29减3 优惠券',
        ...(r.bonus ? ['连签满 7 天，额外获得 满99减10 优惠券'] : []),
        '抽奖机会 +1，试试手气吧'
      ],
      coupon: true
    }
    hapticMedium()
    showResult.value = true
  } catch (e) {
    showToast(e.message)
    load()
  } finally {
    checking.value = false
  }
}

/* ===== 幸运转盘：扇区与服务端奖品池 index 一一对应 ===== */
const prizes = [
  { big: '¥5', small: '满39减5' },
  { big: '谢谢', small: '参与', miss: true },
  { big: '¥3', small: '满29减3' },
  { big: '¥10', small: '满99减10' },
  { big: '谢谢', small: '参与', miss: true },
  { big: '¥20', small: '满199减20' }
]
const rotation = ref(0)
const spinning = ref(false)

const onDraw = async () => {
  if (spinning.value) return
  if (status.value.lotteryLeft <= 0) return showToast('次数不足，每日签到可获得 1 次机会')
  spinning.value = true
  try {
    const r = await drawLottery()
    status.value.lotteryLeft = r.lotteryLeft
    result.value = r.couponId
      ? { title: '恭喜中奖', lines: [`获得 ${r.label}`, '已放入「我的优惠券」'], coupon: true }
      : { title: '很遗憾', lines: ['谢谢参与，明天签到再来抽奖'], coupon: false }
    // 目标：中奖扇区中心（i*60+30°）转到顶部指针处，至少多转 4 圈
    const target = 360 - (r.index * 60 + 30)
    const cur = ((rotation.value % 360) + 360) % 360
    const delta = (((target - cur) % 360) + 360) % 360
    rotation.value += 360 * 4 + delta
  } catch (e) {
    spinning.value = false
    showToast(e.message)
  }
}

// 转盘过渡结束再弹结果（reduced-motion 下过渡近乎瞬时，同样由此触发）
const onSpinEnd = e => {
  if (e.propertyName !== 'transform' || !spinning.value) return
  spinning.value = false
  showResult.value = true
  // 中奖强反馈，未中轻反馈
  if (result.value?.coupon) hapticHeavy()
  else hapticLight()
}
</script>

<template>
  <div class="checkin">
    <van-nav-bar title="签到领券" left-arrow fixed placeholder @click-left="router.back()" />

    <van-skeleton v-if="loading" title :row="4" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <template v-else>
      <div class="hero">
        <div class="streak"><span class="num">{{ status.streak }}</span><span class="unit">天</span></div>
        <div class="streak-label">连续签到 · 累计 {{ status.totalDays }} 天</div>
        <van-button
          round
          block
          :type="status.checkedToday ? 'default' : 'danger'"
          :disabled="status.checkedToday"
          :loading="checking"
          class="check-btn"
          @click="onCheckin"
        >
          {{ status.checkedToday ? '今日已签到' : '立即签到 · 领满29减3券' }}
        </van-button>
        <div class="hero-tip">连签每满 7 天额外得满99减10券 · 每次签到 +1 抽奖机会</div>
      </div>

      <div class="card">
        <div class="card-title">{{ year }}年{{ month + 1 }}月</div>
        <div class="weekdays"><span v-for="w in ['日', '一', '二', '三', '四', '五', '六']" :key="w">{{ w }}</span></div>
        <div class="days">
          <span
            v-for="(c, i) in cells"
            :key="i"
            class="day"
            :class="{ checked: c?.checked, today: c?.today, blank: !c }"
          >{{ c ? (c.checked ? '✓' : c.day) : '' }}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title">幸运转盘<span class="chances">剩余 {{ status.lotteryLeft }} 次</span></div>
        <div class="wheel-wrap">
          <div class="pointer" />
          <div class="wheel" :style="{ transform: `rotate(${rotation}deg)` }" @transitionend="onSpinEnd">
            <div v-for="(p, i) in prizes" :key="i" class="sector" :style="{ transform: `rotate(${i * 60 + 30}deg)` }">
              <div class="sector-text" :class="{ miss: p.miss }"><b>{{ p.big }}</b><i>{{ p.small }}</i></div>
            </div>
          </div>
          <button class="hub" :disabled="spinning" @click="onDraw">{{ spinning ? '抽奖中' : '抽奖' }}</button>
        </div>
        <div class="tip">奖品为真实优惠券，中奖后自动放入账户</div>
      </div>
    </template>

    <van-popup v-model:show="showResult" round class="result-popup">
      <van-icon :name="result?.coupon ? 'coupon-o' : 'smile-o'" size="44" :color="result?.coupon ? 'var(--brand)' : 'var(--text-4)'" />
      <div class="result-title">{{ result?.title }}</div>
      <div v-for="(l, i) in result?.lines || []" :key="i" class="result-line">{{ l }}</div>
      <div class="result-actions">
        <van-button v-if="result?.coupon" block round type="danger" @click="goCoupons">去查看优惠券</van-button>
        <van-button block round :plain="!!result?.coupon" @click="showResult = false">
          {{ result?.coupon ? '继续逛逛' : '知道了' }}
        </van-button>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.checkin {
  padding-bottom: 24px;
}
.skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 16px 12px;
}
.hero {
  margin: 12px;
  padding: 20px 16px;
  border-radius: var(--radius-lg);
  background: var(--brand-gradient);
  color: var(--on-brand);
  text-align: center;
}
.streak {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 4px;
}
.num {
  font-size: 44px;
  font-weight: 700;
  line-height: 1;
}
.unit {
  font-size: 14px;
  opacity: 0.9;
}
.streak-label {
  font-size: 12px;
  opacity: 0.9;
  margin: 6px 0 14px;
}
.check-btn {
  font-weight: 600;
}
.hero-tip {
  font-size: 11px;
  opacity: 0.85;
  margin-top: 10px;
}
.card {
  margin: 12px;
  padding: 14px;
  background: var(--surface);
  border-radius: var(--radius-lg);
}
.card-title {
  font-size: 15px;
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.chances {
  font-size: 12px;
  font-weight: 400;
  color: var(--brand);
}
.weekdays,
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px 0;
  text-align: center;
}
.weekdays span {
  font-size: 12px;
  color: var(--text-4);
  padding-bottom: 6px;
}
.day {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--text-2);
  border-radius: 50%;
  margin: 2px auto;
  width: 86%;
}
.day.blank {
  visibility: hidden;
}
.day.today {
  box-shadow: inset 0 0 0 1px var(--brand);
  color: var(--brand);
  font-weight: 600;
}
.day.checked {
  background: var(--brand);
  color: var(--on-brand);
  font-weight: 600;
  box-shadow: none;
}
.tip {
  font-size: 11px;
  color: var(--text-4);
  text-align: center;
  margin-top: 10px;
}

/* ===== 转盘 ===== */
.wheel-wrap {
  position: relative;
  width: 260px;
  height: 260px;
  margin: 6px auto 0;
}
.wheel {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 6px solid var(--brand);
  box-shadow: var(--shadow-md), inset 0 0 0 4px var(--surface);
  background: conic-gradient(
    var(--brand-soft) 0deg 60deg,
    var(--fill-1) 60deg 120deg,
    var(--brand-soft) 120deg 180deg,
    var(--fill-1) 180deg 240deg,
    var(--brand-soft) 240deg 300deg,
    color-mix(in srgb, var(--warning) 22%, var(--surface)) 300deg 360deg
  );
  transition: transform 4.2s cubic-bezier(0.12, 0.8, 0.2, 1);
}
.sector {
  position: absolute;
  inset: 0;
}
.sector-text {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  width: 64px;
  text-align: center;
}
.sector-text b {
  display: block;
  font-size: 15px;
  color: var(--brand);
}
.sector-text i {
  display: block;
  font-style: normal;
  font-size: 9px;
  color: var(--text-3);
  margin-top: 2px;
}
.sector-text.miss b {
  font-size: 13px;
  color: var(--text-4);
}
.pointer {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 0;
  height: 0;
  border-left: 10px solid transparent;
  border-right: 10px solid transparent;
  border-top: 18px solid var(--brand);
  z-index: 2;
  filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.2));
}
.hub {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 64px;
  height: 64px;
  border-radius: 50%;
  border: 4px solid var(--surface);
  background: var(--brand-gradient);
  color: var(--on-brand);
  font-size: 14px;
  font-weight: 700;
  box-shadow: var(--shadow-md);
  cursor: pointer;
  z-index: 2;
}
.hub:disabled {
  opacity: 0.7;
  cursor: default;
}
.hub:not(:disabled):active {
  transform: translate(-50%, -50%) scale(0.94);
}

/* ===== 结果弹窗 ===== */
.result-popup {
  width: 300px;
  padding: 24px 20px;
  text-align: center;
}
.result-title {
  font-size: 18px;
  font-weight: 700;
  margin: 10px 0 8px;
}
.result-line {
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.8;
}
.result-actions {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
