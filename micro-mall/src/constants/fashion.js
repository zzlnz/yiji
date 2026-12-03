// 服饰静态元数据：颜色色卡（与种子封闭 13 色词表一致）+ 分类图标（Vant outline 线性）
export const COLOR_HEX = {
  '米白': '#F2EEE6', '燕麦': '#D9CBB4', '奶油白': '#EFE7DA', '沙色': '#C9B79C',
  '驼色': '#A9825B', '深棕': '#4A372C', '炭灰': '#3B3B3B', '石墨灰': '#55585C',
  '雾蓝': '#9FB2C0', '靛蓝': '#3A4A63', '橄榄绿': '#6B6F4E', '酒红': '#6F2C36', '浅灰': '#C9C9C7'
}

// 一级分类 → Vant 线性图标（禁 emoji）
export const CATEGORY_ICONS = {
  1: 'shopping-cart-o',   // 外套与大衣
  2: 'flower-o',          // 针织与毛衣
  3: 'label-o',           // 衬衫与上衣
  4: 'gift-o',            // 连衣裙
  5: 'bars',              // 裤装与半裙
  6: 'apps-o',            // 套装与连体
  7: 'gem-o'              // 配饰
}

// 商品名拆分：主体 + 颜色段（颜色降级为次要小字）
export function splitName(name = '') {
  const i = name.indexOf(' · ')
  if (i < 0) return { base: name, color: '' }
  return { base: name.slice(0, i), color: name.slice(i + 3) }
}