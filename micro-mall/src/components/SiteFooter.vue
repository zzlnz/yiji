<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
const year = new Date().getFullYear()
</script>

<template>
  <footer class="site-footer">
    <div class="site-footer__inner">
      <div class="site-footer__brand">
        <div class="site-footer__mark font-display">静物 JINGWU</div>
        <p class="site-footer__line">为日常挑选值得久穿的衣服。<br />不追逐热闹，只留下质地与剪裁。</p>
      </div>
      <nav class="site-footer__nav">
        <button type="button" @click="router.push('/category')">分类</button>
        <button type="button" @click="router.push('/topics')">专题</button>
        <button type="button" @click="router.push('/brands')">品牌</button>
        <button type="button" @click="router.push('/articles')">手记</button>
        <button type="button" @click="router.push('/coupon-center')">礼券</button>
      </nav>
    </div>
    <div class="site-footer__meta">
      <span>© {{ year }} JINGWU STUDIO</span>
      <span>SHANGHAI · DONGGUAN</span>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  border-top: 1px solid var(--border-1);
  padding: 56px var(--gutter) calc(28px + env(safe-area-inset-bottom, 0px));
  background: var(--fill-1);
}
.site-footer__inner {
  max-width: var(--container-max);
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.site-footer__mark {
  font-size: 24px;
  letter-spacing: 0.02em;
  color: var(--text-1);
}
.site-footer__line {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 1.8;
  color: var(--text-3);
}
.site-footer__nav {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
}
.site-footer__nav button {
  padding: 0;
  background: none;
  border: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--text-3);
  cursor: pointer;
}
.site-footer__nav button:hover {
  color: var(--accent);
}
.site-footer__meta {
  max-width: var(--container-max);
  margin: 40px auto 0;
  padding-top: 16px;
  border-top: 1px solid var(--border-1);
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  color: var(--text-4);
}
@media (min-width: 768px) {
  .site-footer {
    padding-top: 72px;
  }
  .site-footer__inner {
    flex-direction: row;
    justify-content: space-between;
    align-items: flex-end;
  }
  .site-footer__mark {
    font-size: 32px;
  }
  .site-footer__nav {
    justify-content: flex-end;
  }
}
</style>
