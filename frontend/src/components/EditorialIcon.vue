<script setup>
// A 静页线性图标：1.25 线宽、无填充，统一替代 Vant 面性图标
const props = defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 22 }
})

const ICONS = {
  home: '<path d="M3 11 12 4l9 7v9H3v-9Z"/><path d="M9 20v-6h6v6"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  chat: '<path d="M4 5h16v11H9l-5 4V5Z"/>',
  bag: '<path d="M3 5h2l2 10h11l2-7H6"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  menu: '<path d="M3 7h18M3 12h12M3 17h18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  chart: '<path d="M4 20h16M7 20v-7M12 20V6M17 20V9"/>',
  new: '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/>',
  coupon: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Z"/><path d="M12 7v10" stroke-dasharray="2 3"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2"/>',
  'arrow-right': '<path d="M4 12h15M13 6l6 6-6 6"/>',
  'arrow-left': '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  'chevron-right': '<path d="m9 5 7 7-7 7"/>',
  'chevron-down': '<path d="m5 9 7 7 7-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  filter: '<path d="M3 6h18M6 12h12M10 18h4"/>',
  location: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="13"/><path d="M3 10h18M16 14h2"/>',
  star: '<path d="m12 4 2.4 5 5.6.8-4 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.6-.8L12 4Z"/>',
  trash: '<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/>',
  card: '<rect x="3" y="5" width="18" height="14"/><path d="M3 10h18M7 15h3"/>',
  comment: '<path d="M4 4h16v12H9l-5 4V4Z"/><path d="M8 9h8M8 12h5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  gift: '<path d="M3 9h18v11H3zM3 9l2-4h5l2 4M21 9l-2-4h-5l-2 4M12 9v11"/>',
  calendar: '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  video: '<rect x="3" y="6" width="12" height="12"/><path d="m15 10 6-3v10l-6-3z"/>',
  book: '<path d="M4 4h9v16H4zM13 4h7v16h-7z"/><path d="M6 8h4M6 11h4"/>',
  medal: '<circle cx="12" cy="9" r="5"/><path d="m8 14-2 7 6-3 6 3-2-7"/>',
  diamond: '<path d="m12 3 9 9-9 9-9-9 9-9Z"/>',
  friends: '<circle cx="9" cy="9" r="4"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="8" r="3"/><path d="M16.5 14c3 .4 5 2.4 5 5.5"/>',
  balance: '<path d="M4 5h16M4 11h11M12 3v12m0 0-4-4m4 4 4-4M4 20h16"/>',
  sort: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
  play: '<path d="M8 5v14l11-7-11-7Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
  dot: '<circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>'
}
</script>

<template>
  <svg
    class="ed-ico"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.25"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    v-html="ICONS[name] || ICONS.dot"
  />
</template>

<style scoped>
.ed-ico {
  display: block;
  flex: none;
}
</style>
