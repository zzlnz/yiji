<script setup>
import { useRouter } from 'vue-router'
import SectionHead from './SectionHead.vue'

const router = useRouter()
const cards = [
  {
    key: 'layer',
    no: '01',
    en: 'LAYER',
    title: '冬日叠穿',
    desc: '燕麦大衣 · 奶油针织 · 炭灰阔腿裤',
    image: '/images/fashion/editorial/look-winter-layering.jpg',
    to: '/topics/1'
  },
  {
    key: 'commute',
    no: '02',
    en: 'COMMUTE',
    title: '通勤胶囊',
    desc: '石墨灰西装 · 米白衬衫',
    image: '/images/fashion/editorial/look-commute-capsule.jpg',
    to: '/topics/3'
  },
  {
    key: 'still',
    no: '03',
    en: 'STILL',
    title: '面料静物',
    desc: '羊毛 · 羊绒 · 亚麻的触感',
    image: '/images/fashion/editorial/look-fabric-flatlay.jpg',
    to: '/topics/2'
  },
  {
    key: 'cream',
    no: '04',
    en: 'CREAM',
    title: '奶油与沙',
    desc: '奶油针织 · 米白大衣 · 沙色半裙',
    image: '/images/fashion/editorial/topic-cream-sand.jpg',
    to: '/topics/4'
  },
  {
    key: 'olive',
    no: '05',
    en: 'OLIVE',
    title: '橄榄周末',
    desc: '工装夹克 · 连体裤 · 原色牛仔',
    image: '/images/fashion/editorial/topic-olive-weekend.jpg',
    to: '/topics/5'
  },
  {
    key: 'deep',
    no: '06',
    en: 'DEEP',
    title: '深色留白',
    desc: '酒红针织 · 丝绒长裙 · 炭灰阔腿裤',
    image: '/images/fashion/editorial/topic-deep-silence.jpg',
    to: '/topics/6'
  }
]
const go = to => router.push(to)
</script>

<template>
  <section class="lookbook ed-section" data-reveal>
    <div class="editorial-container">
      <SectionHead index="05" en="LOOKBOOK" title="造型手记" link-text="全部专题" to="/topics" />
      <div class="lb-grid">
        <button type="button" class="lb-card lb-card--wide" @click="go(cards[0].to)">
          <img :src="cards[0].image" :alt="cards[0].title" loading="lazy" />
          <span class="lb-no">{{ cards[0].no }}</span>
          <span class="lb-copy">
            <span class="lb-en eyebrow">{{ cards[0].en }}</span>
            <strong class="lb-title font-display">{{ cards[0].title }}</strong>
            <span class="lb-desc">{{ cards[0].desc }}</span>
          </span>
        </button>
        <div class="lb-side">
          <button v-for="card in cards.slice(1, 3)" :key="card.key" type="button" class="lb-card" @click="go(card.to)">
            <img :src="card.image" :alt="card.title" loading="lazy" />
            <span class="lb-no">{{ card.no }}</span>
            <span class="lb-copy">
              <span class="lb-en eyebrow">{{ card.en }}</span>
              <strong class="lb-title font-display">{{ card.title }}</strong>
              <span class="lb-desc">{{ card.desc }}</span>
            </span>
          </button>
        </div>
      </div>

      <div class="lb-more">
        <p class="lb-more__label eyebrow">MORE STORIES / 更多企划</p>
        <div class="lb-more__grid">
          <button v-for="card in cards.slice(3)" :key="card.key" type="button" class="lb-card lb-card--tall" @click="go(card.to)">
            <img :src="card.image" :alt="card.title" loading="lazy" />
            <span class="lb-no">{{ card.no }}</span>
            <span class="lb-copy">
              <span class="lb-en eyebrow">{{ card.en }}</span>
              <strong class="lb-title font-display">{{ card.title }}</strong>
              <span class="lb-desc">{{ card.desc }}</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lb-grid {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 12px;
}
.lb-card {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: var(--fill-2);
  overflow: hidden;
  text-align: left;
  cursor: pointer;
}
.lb-card--wide { aspect-ratio: 3 / 2; }
.lb-side {
  display: grid;
  grid-template-rows: 1fr 1fr;
  gap: 12px;
  min-height: 0;
}
.lb-side .lb-card { height: 100%; }
.lb-card img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.8s var(--ease-out);
}
.lb-card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(20, 18, 14, 0.62) 0%, rgba(20, 18, 14, 0.16) 48%, transparent 72%);
  pointer-events: none;
}
.lb-card:hover img { transform: scale(1.035); }
.lb-no {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 1;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  color: rgba(247, 245, 241, 0.78);
}
.lb-copy {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 15px;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #f7f5f1;
}
.lb-en {
  color: rgba(247, 245, 241, 0.72);
  font-size: 9px;
  letter-spacing: 0.18em;
}
.lb-title {
  font-size: 26px;
  line-height: 1.15;
  font-weight: 400;
  letter-spacing: 0.01em;
}
.lb-desc {
  font-size: 11px;
  line-height: 1.5;
  color: rgba(247, 245, 241, 0.8);
}
.lb-side .lb-title { font-size: 20px; }

.lb-more { margin-top: 28px; }
.lb-more__label {
  margin: 0 0 10px;
  color: var(--text-4);
  font-size: 10px;
  letter-spacing: 0.2em;
}
.lb-more__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.lb-card--tall { aspect-ratio: 4 / 5; }
.lb-card--tall img { object-position: 66% 16%; }
.lb-card--tall .lb-title { font-size: 22px; }

@media (min-width: 721px) {
  /* 侧栏是横版裁切，取上半身，避免只剩腰部 */
  .lb-side .lb-card img { object-position: 50% 18%; }
}

@media (max-width: 720px) {
  .lb-grid { grid-template-columns: 1fr; gap: 10px; }
  .lb-card--wide { aspect-ratio: 3 / 2; }
  .lb-side {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: none;
    gap: 10px;
  }
  .lb-side .lb-card { aspect-ratio: 1 / 1.12; }
  .lb-copy { left: 12px; right: 12px; bottom: 12px; }
  .lb-title { font-size: 22px; }
  .lb-side .lb-title { font-size: 16px; }
  .lb-desc { font-size: 10px; }

  .lb-more { margin-top: 22px; }
  .lb-more__grid {
    grid-auto-flow: column;
    grid-auto-columns: 78%;
    grid-template-columns: none;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }
  .lb-more__grid::-webkit-scrollbar { display: none; }
  .lb-more__grid .lb-card {
    aspect-ratio: 3 / 4;
    scroll-snap-align: start;
  }
  .lb-more__grid .lb-title { font-size: 20px; }
}
</style>
