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
      <header class="c-head">
        <p class="eyebrow">CHECK IN / 签到</p>
        <h1 class="c-title">连续 <em>{{ status.streak }}</em> 天</h1>
        <p class="c-sub">累计签到 {{ status.totalDays }} 天 · 每日签到得积分与优惠券</p>
        <button
          class="c-btn"
          :class="{ done: status.checkedToday }"
          :disabled="status.checkedToday || checking"
          @click="onCheckin"
        >
          {{ checking ? '签到中…' : status.checkedToday ? '今日已签到' : '立即签到 · 领满29减3券' }}
        </button>
        <p class="c-tip">连签每满 7 天额外得满99减10券 · 每次签到 +1 抽奖机会</p>
      </header>

      <section class="calendar">
        <div class="cal-head">
          <h2 class="sec-title">{{ year }}年{{ month + 1 }}月</h2>
          <span class="cal-legend"><i /> 已签到</span>
        </div>
        <div class="weekdays"><span v-for="w in ['日', '一', '二', '三', '四', '五', '六']" :key="w">{{ w }}</span></div>
        <div class="days">
          <span
            v-for="(c, i) in cells"
            :key="i"
            class="day"
            :class="{ checked: c?.checked, today: c?.today, blank: !c }"
          >{{ c ? c.day : '' }}<i v-if="c?.checked" class="dot" /></span>
        </div>
      </section>

      <section class="lottery">
        <div class="lot-head">
          <h2 class="sec-title">幸运转盘</h2>
          <span class="chances">剩余 {{ status.lotteryLeft }} 次</span>
        </div>
        <div class="wheel-wrap">
          <div class="pointer" />
          <div class="wheel" :style="{ transform: `rotate(${rotation}deg)` }" @transitionend="onSpinEnd">
            <div v-for="(p, i) in prizes" :key="i" class="sector" :style="{ transform: `rotate(${i * 60 + 30}deg)` }">
              <div class="sector-text" :class="{ miss: p.miss }"><b>{{ p.big }}</b><i>{{ p.small }}</i></div>
            </div>
          </div>
          <button class="hub" :disabled="spinning" @click="onDraw">{{ spinning ? '抽奖中' : '抽奖' }}</button>
        </div>
        <p class="tip">奖品为真实优惠券，中奖后自动放入账户</p>
      </section>
    </template>

    <van-popup v-model:show="showResult" class="result-popup">
      <p class="r-eyebrow">RESULT / 结果</p>
      <div class="result-title">{{ result?.title }}</div>
      <div v-for="(l, i) in result?.lines || []" :key="i" class="result-line">{{ l }}</div>
      <div class="result-actions">
        <button v-if="result?.coupon" class="c-btn block" @click="goCoupons">去查看优惠券</button>
        <button class="ghost-btn block" @click="showResult = false">
          {{ result?.coupon ? '继续逛逛' : '知道了' }}
        </button>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.checkin {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 40px;
}
.skeleton {
  margin: 16px var(--gutter);
  background: transparent;
}

.c-head {
  padding: 26px var(--gutter) 22px;
  border-bottom: 1px solid var(--border-1);
}
.eyebrow,
.r-eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.c-title {
  margin: 10px 0 0;
  font-family: var(--font-display);
  font-size: 40px;
  font-weight: 400;
  line-height: 1.1;
  color: var(--text-1);
}
.c-title em {
  font-style: normal;
  color: var(--brand-deep);
}
.c-sub {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--text-4);
}
.c-btn {
  width: 100%;
  height: 50px;
  margin-top: 22px;
  border: 1px solid var(--action-solid-bg);
  border-radius: 0;
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
  font-family: inherit;
  font-size: 13px;
  letter-spacing: .08em;
  cursor: pointer;
}
.c-btn.done {
  background: transparent;
  color: var(--text-4);
  border-color: var(--border-2);
  cursor: default;
}
.c-btn:disabled { opacity: .6; }
.c-btn.block { margin-top: 20px; }
.c-tip {
  margin: 12px 0 0;
  font-size: 10px;
  line-height: 1.6;
  color: var(--text-4);
}

.sec-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 400;
  color: var(--text-1);
}
.calendar {
  margin: 0 var(--gutter);
  padding: 26px 0 28px;
  border-bottom: 1px solid var(--border-1);
}
.cal-head,
.lot-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 18px;
}
.cal-legend {
  font-size: 10px;
  color: var(--text-4);
}
.cal-legend i {
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-right: 5px;
  border-radius: 50%;
  background: var(--brand);
  vertical-align: 2px;
}
.weekdays,
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px 0;
  text-align: center;
}
.weekdays span {
  font-size: 10px;
  letter-spacing: .06em;
  color: var(--text-4);
  padding-bottom: 10px;
}
.day {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 42px;
  font-size: 13px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
.day.blank { visibility: hidden; }
.day.today {
  color: var(--text-1);
  font-weight: 600;
}
.day.today::before {
  content: '';
  position: absolute;
  inset: 4px 6px;
  border: 1px solid var(--border-2);
}
.day.checked { color: var(--brand-deep); }
.dot {
  position: absolute;
  bottom: 4px;
  left: 50%;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--brand);
  transform: translateX(-50%);
}

.lottery {
  margin: 0 var(--gutter);
  padding: 26px 0 0;
}
.chances {
  font-size: 11px;
  color: var(--text-4);
}
.wheel-wrap {
  position: relative;
  width: 246px;
  height: 246px;
  margin: 4px auto 0;
}
.wheel {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 1px solid var(--border-2);
  background: conic-gradient(
    var(--brand-soft-2) 0deg 60deg,
    var(--fill-1) 60deg 120deg,
    var(--brand-soft-2) 120deg 180deg,
    var(--fill-1) 180deg 240deg,
    var(--brand-soft-2) 240deg 300deg,
    var(--fill-1) 300deg 360deg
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
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 16px;
  color: var(--brand-deep);
}
.sector-text i {
  display: block;
  font-style: normal;
  font-size: 8px;
  color: var(--text-4);
  margin-top: 2px;
}
.sector-text.miss b {
  font-size: 12px;
  color: var(--text-4);
}
.pointer {
  position: absolute;
  top: -1px;
  left: 50%;
  transform: translateX(-50%);
  width: 0;
  height: 0;
  border-left: 6px solid transparent;
  border-right: 6px solid transparent;
  border-top: 10px solid var(--text-1);
  z-index: 2;
}
.hub {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 62px;
  height: 62px;
  border-radius: 50%;
  border: 1px solid var(--action-solid-bg);
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
  font-family: inherit;
  font-size: 12px;
  letter-spacing: .06em;
  cursor: pointer;
  z-index: 2;
}
.hub:disabled { opacity: .7; cursor: default; }
.tip {
  font-size: 10px;
  color: var(--text-4);
  text-align: center;
  margin: 14px 0 0;
}

.result-popup {
  width: min(320px, 86vw);
  padding: 26px 22px 22px;
  background: var(--bg);
  border: 1px solid var(--border-1);
  text-align: left;
}
.result-title {
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 400;
  margin: 10px 0 10px;
  color: var(--text-1);
}
.result-line {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.9;
}
.result-actions {
  margin-top: 22px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ghost-btn {
  height: 48px;
  border: 1px solid var(--border-2);
  border-radius: 0;
  background: transparent;
  color: var(--text-1);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}
.ghost-btn.block { width: 100%; }
</style>
