// 服饰站种子数据 · 单一数据源（替换脚本与验收脚本共用）
// 商品 id 1–40 复用（订单/购物车/评价按 id 引用）；分类重建为 7 一级 + 21 二级 = 28 行。
// 价格 13–40 为定稿展示值；stock = Σ sku.stock 由替换脚本计算保证强一致。

export const COLOR_HEX = {
  '米白': '#F2EEE6', '燕麦': '#D9CBB4', '奶油白': '#EFE7DA', '沙色': '#C9B79C',
  '驼色': '#A9825B', '深棕': '#4A372C', '炭灰': '#3B3B3B', '石墨灰': '#55585C',
  '雾蓝': '#9FB2C0', '靛蓝': '#3A4A63', '橄榄绿': '#6B6F4E', '酒红': '#6F2C36', '浅灰': '#C9C9C7'
}

// 中文色名 → 图片色码（与 IMAGE-PROMPTS.md §3 封闭色表一致）
export const COLOR_CODE = {
  '米白': 'ivr', '燕麦': 'oat', '奶油白': 'crm', '沙色': 'snd', '驼色': 'cam',
  '深棕': 'esp', '炭灰': 'chr', '石墨灰': 'grp', '雾蓝': 'mbl', '靛蓝': 'ind',
  '橄榄绿': 'olv', '酒红': 'brg', '浅灰': 'lbl'
}

// 已生成颜色变体主图的商品：id → 色码集合；未列出的颜色回退到默认主图
export const VARIANT_CODES = {
  1: ['chr', 'cam', 'ivr'],
  2: ['cam', 'oat', 'ivr'],
  3: ['chr', 'oat'],
  5: ['ivr', 'chr'],
  9: ['snd', 'oat'],
  15: ['mbl'],
  27: ['chr']
}

export const BRANDS = {
  'ATELIER NORD': '北欧美利奴羊毛与再生面料，主打廓形外套与大衣，相信一件外套应该被穿很多年。',
  'MAISON LIN': '专注亚麻与羊绒针织，以柔软触感与克制色彩见长，做耐穿的日常基础款。',
  'FORME STUDIO': '研究版型与垂感，西装、裤装与套装的剪裁利落，通勤与日常皆宜。',
  'LIGNE': '衬衫、T 恤与卫衣的基础款工坊，精梳棉与重磅面料，宽松耐洗。',
  'SERIE': '连衣裙与半裙的系列化设计，针织、衬衫式与缎面礼服，覆盖日常到正式。',
  'OBJET': '配饰器物：真丝方巾、羊毛帽、植鞣革包袋与腰带，小批量手作。'
}

// 28 分类（7 一级 + 21 二级）
export const CATEGORIES = [
  [1, '外套与大衣', 1, null, 1], [2, '针织与毛衣', 1, null, 2], [3, '衬衫与上衣', 1, null, 3],
  [4, '连衣裙', 1, null, 4], [5, '裤装与半裙', 1, null, 5], [6, '套装与连体', 1, null, 6], [7, '配饰', 1, null, 7],
  [101, '毛呢大衣', 2, 1, 101], [102, '羽绒与棉服', 2, 1, 102], [103, '西装外套与夹克', 2, 1, 103],
  [201, '羊毛针织衫', 2, 2, 201], [202, '针织开衫', 2, 2, 202], [203, '高领与打底', 2, 2, 203],
  [301, '衬衫', 2, 3, 301], [302, 'T恤与背心', 2, 3, 302], [303, '卫衣与帽衫', 2, 3, 303],
  [401, '针织连衣裙', 2, 4, 401], [402, '衬衫式连衣裙', 2, 4, 402], [403, '吊带与礼服裙', 2, 4, 403],
  [501, '直筒与阔腿裤', 2, 5, 501], [502, '牛仔裤', 2, 5, 502], [503, '半裙', 2, 5, 503],
  [601, '西装套装', 2, 6, 601], [602, '针织与休闲套装', 2, 6, 602], [603, '连体裤', 2, 6, 603],
  [701, '围巾与披肩', 2, 7, 701], [702, '帽子', 2, 7, 702], [703, '包袋与腰带', 2, 7, 703]
]

// 面料 → 成分 / 洗护
const FAB = {
  '羊毛混纺': { comp: '羊毛 70% · 聚酯纤维 30%；里衬 铜氨丝 100%', care: 'wool' },
  '双面羊毛呢': { comp: '羊毛 100%（双面呢工艺）', care: 'wool' },
  '羊绒混纺': { comp: '羊绒 30% · 羊毛 70%', care: 'wool' },
  '再生羊毛': { comp: '再生羊毛 60% · 聚酯纤维 40%', care: 'wool' },
  '90 白鸭绒': { comp: '面料 聚酯纤维 100%；填充 白鸭绒 90%（充绒量 180g）', care: 'down' },
  '绗缝棉': { comp: '面料 聚酯纤维 100%；填充 聚酯纤维 100%', care: 'down' },
  '羊毛面料': { comp: '羊毛 80% · 聚酯纤维 20%', care: 'wool' },
  '重磅棉': { comp: '棉 100%（320g 重磅）', care: 'cotton' },
  '美利奴羊毛': { comp: '美利奴羊毛 100%（16.5 微米）', care: 'wool' },
  '羊绒': { comp: '羊绒 100%', care: 'wool' },
  '羊毛罗纹': { comp: '羊毛 90% · 氨纶 10%', care: 'wool' },
  '粗棒针羊毛': { comp: '羊毛 80% · 腈纶 20%', care: 'wool' },
  '亚麻混纺': { comp: '亚麻 55% · 棉 45%', care: 'linen' },
  '棉质条纹': { comp: '棉 100%', care: 'cotton' },
  '精梳棉': { comp: '精梳棉 100%', care: 'cotton' },
  '丝光棉': { comp: '丝光棉 100%', care: 'cotton' },
  '磨毛棉': { comp: '棉 100%（磨毛工艺）', care: 'cotton' },
  '美利奴针织': { comp: '美利奴羊毛 100%', care: 'wool' },
  '棉质': { comp: '棉 100%', care: 'cotton' },
  '醋酸缎面': { comp: '醋酸纤维 70% · 聚酯纤维 30%', care: 'silk' },
  '丝绒': { comp: '聚酯纤维 90% · 氨纶 10%', care: 'silk' },
  '垂感面料': { comp: '聚酯纤维 95% · 氨纶 5%', care: 'cotton' },
  '牛仔布': { comp: '棉 98% · 氨纶 2%（12oz）', care: 'denim' },
  '水洗牛仔': { comp: '棉 100%（水洗工艺）', care: 'denim' },
  '桑蚕丝': { comp: '桑蚕丝 100%（16 姆米）', care: 'silk' },
  '羊毛毛毡': { comp: '羊毛 100%（毛毡定型）', care: 'wool' },
  '植鞣革': { comp: '头层牛皮（植鞣工艺）', care: 'leather' },
  '头层牛皮': { comp: '头层牛皮', care: 'leather' },
  '羊绒针织': { comp: '羊绒 70% · 羊毛 30%', care: 'wool' },
  '棉质工装': { comp: '棉 100%（工装斜纹）', care: 'cotton' }
}
const CARE = {
  wool: '建议专业干洗；不可水洗、不可漂白；阴凉处平铺晾干；低温垫布熨烫。',
  down: '30℃ 轻柔手洗或专业湿洗；不可漂白、不可干洗；悬挂晾干后轻拍恢复蓬松。',
  cotton: '30℃ 轻柔机洗；不可漂白；悬挂晾干；中温熨烫。',
  linen: '30℃ 轻柔机洗或手洗；不可漂白；悬挂晾干；中温熨烫（微湿更佳）。',
  denim: '翻面冷水机洗；不可漂白、不可浸泡；悬挂阴干；少洗以养色。',
  silk: '建议专业干洗；不可水洗、不可漂白；低温垫布熨烫；避免暴晒。',
  leather: '软布擦拭清洁；避免暴晒与潮湿；定期专业皮革护理；不可水洗。'
}

// 尺码表（按品类）
const SIZE_TABLES = {
  coat: { head: ['尺码', '胸围', '衣长', '肩宽', '袖长'], rows: [['S', 108, 108, 44, 58], ['M', 112, 110, 45, 59], ['L', 116, 112, 46, 60]] },
  top: { head: ['尺码', '胸围', '衣长', '肩宽', '袖长'], rows: [['S', 96, 60, 40, 56], ['M', 100, 62, 41, 57], ['L', 104, 64, 42, 58], ['XL', 108, 66, 43, 59]] },
  pants: { head: ['尺码', '腰围', '臀围', '裤长', '脚口'], rows: [['S', 66, 92, 98, 18], ['M', 70, 96, 100, 19], ['L', 74, 100, 102, 20], ['XL', 78, 104, 104, 21]] },
  dress: { head: ['尺码', '胸围', '腰围', '裙长'], rows: [['S', 88, 72, 110], ['M', 92, 76, 112], ['L', 96, 80, 114]] },
  skirt: { head: ['尺码', '腰围', '臀围', '裙长'], rows: [['S', 66, 92, 78], ['M', 70, 96, 80], ['L', 74, 100, 82]] },
  acc: { head: ['规格', '尺寸'], rows: [['均码', '见详情']] }
}

// 40 商品：id, base, color, brand, price, was, cat, fabric, fit, sizeType, colors[], sizes[], sales, isNew, isHot
// colors[0] 为主色（与主图一致）；sizes 为空表示配饰均码
const P = [
  [1, '羊毛混纺廓形大衣', '燕麦', 'ATELIER NORD', 1290, 1590, 101, '羊毛混纺', '廓形版型', 'coat', ['燕麦', '米白', '驼色', '炭灰'], ['S', 'M', 'L'], 1860, 1, 1],
  [2, '双面呢中长款大衣', '炭灰', 'ATELIER NORD', 1190, 1490, 101, '双面羊毛呢', '中长版型', 'coat', ['炭灰', '驼色', '米白', '燕麦'], ['S', 'M', 'L'], 1520, 0, 1],
  [3, '羊绒混纺系带大衣', '驼色', 'ATELIER NORD', 1590, 1890, 101, '羊绒混纺', '系带收腰', 'coat', ['驼色', '燕麦', '炭灰'], ['S', 'M', 'L'], 980, 1, 1],
  [4, '再生羊毛短款大衣', '米白', 'MAISON LIN', 890, 1090, 101, '再生羊毛', '短款廓形', 'coat', ['米白', '燕麦'], ['S', 'M', 'L'], 760, 1, 0],
  [5, '90 白鸭绒轻量羽绒服', '雾蓝', 'ATELIER NORD', 1190, 1390, 102, '90 白鸭绒', '轻量长版', 'top', ['雾蓝', '炭灰', '米白'], ['S', 'M', 'L', 'XL'], 2100, 0, 1],
  [6, '绗缝短款棉服', '深棕', 'FORME STUDIO', 690, 890, 102, '绗缝棉', '短款绗缝', 'top', ['深棕', '橄榄绿'], ['S', 'M', 'L', 'XL'], 880, 0, 0],
  [7, '单排扣羊毛西装外套', '石墨灰', 'FORME STUDIO', 990, 1190, 103, '羊毛面料', '单排扣修身', 'top', ['石墨灰', '炭灰'], ['S', 'M', 'L', 'XL'], 1240, 1, 1],
  [8, '棉质工装夹克', '橄榄绿', 'FORME STUDIO', 590, 790, 103, '重磅棉', '工装口袋', 'top', ['橄榄绿', '沙色'], ['S', 'M', 'L', 'XL'], 1680, 0, 1],
  [9, '美利奴细针圆领针织衫', '奶油白', 'MAISON LIN', 390, 490, 201, '美利奴羊毛', '细针圆领', 'top', ['奶油白', '燕麦', '沙色'], ['S', 'M', 'L', 'XL'], 2400, 0, 1],
  [10, '羊绒混纺落肩针织衫', '酒红', 'MAISON LIN', 590, 690, 201, '羊绒混纺', '落肩廓形', 'top', ['酒红', '米白'], ['S', 'M', 'L', 'XL'], 1320, 1, 1],
  [11, '羊毛罗纹开衫', '沙色', 'MAISON LIN', 490, 590, 202, '羊毛罗纹', '罗纹排扣', 'top', ['沙色', '奶油白'], ['S', 'M', 'L', 'XL'], 940, 0, 0],
  [12, '粗棒针短款开衫', '米白', 'MAISON LIN', 459, 559, 202, '粗棒针羊毛', '粗针短款', 'top', ['米白', '燕麦'], ['S', 'M', 'L'], 680, 1, 0],
  [13, '羊绒高领打底衫', '米白', 'MAISON LIN', 459, 559, 203, '羊绒', '高领贴身', 'top', ['米白', '炭灰'], ['S', 'M', 'L', 'XL'], 1560, 0, 1],
  [14, '美利奴半高领打底衫', '炭灰', 'MAISON LIN', 329, 399, 203, '美利奴羊毛', '半高领贴身', 'top', ['炭灰', '米白'], ['S', 'M', 'L', 'XL'], 1180, 0, 0],
  [15, '亚麻混纺立领衬衫', '米白', 'LIGNE', 359, 459, 301, '亚麻混纺', '立领宽松', 'top', ['米白', '雾蓝'], ['S', 'M', 'L', 'XL'], 2050, 1, 1],
  [16, '棉质条纹宽松衬衫', '雾蓝', 'LIGNE', 329, 399, 301, '棉质条纹', '条纹宽松', 'top', ['雾蓝', '米白'], ['S', 'M', 'L', 'XL'], 1420, 0, 0],
  [17, '精梳棉宽松 T 恤', '燕麦', 'LIGNE', 169, 219, 302, '精梳棉', '宽松落肩', 'top', ['燕麦', '米白'], ['S', 'M', 'L', 'XL'], 3200, 0, 1],
  [18, '丝光棉罗纹背心', '奶油白', 'LIGNE', 159, 199, 302, '丝光棉', '罗纹修身', 'top', ['奶油白', '炭灰'], ['S', 'M', 'L', 'XL'], 1880, 0, 0],
  [19, '重磅棉连帽卫衣', '炭灰', 'LIGNE', 399, 499, 303, '重磅棉', '连帽廓形', 'top', ['炭灰', '燕麦'], ['S', 'M', 'L', 'XL'], 2600, 1, 1],
  [20, '磨毛圆领帽衫', '沙色', 'LIGNE', 359, 459, 303, '磨毛棉', '圆领磨毛', 'top', ['沙色', '米白'], ['S', 'M', 'L', 'XL'], 1740, 0, 1],
  [21, '美利奴针织长连衣裙', '炭灰', 'SERIE', 690, 890, 401, '美利奴针织', '长款针织', 'dress', ['炭灰', '酒红'], ['S', 'M', 'L'], 860, 1, 1],
  [22, '羊毛罗纹针织连衣裙', '驼色', 'SERIE', 659, 799, 401, '羊毛罗纹', '罗纹收腰', 'dress', ['驼色', '炭灰'], ['S', 'M', 'L'], 720, 0, 0],
  [23, '棉质衬衫式连衣裙', '米白', 'SERIE', 459, 559, 402, '棉质', '衬衫式剪裁', 'dress', ['米白', '雾蓝'], ['S', 'M', 'L'], 1080, 1, 0],
  [24, '亚麻混纺长款衬衫裙', '沙色', 'SERIE', 499, 599, 402, '亚麻混纺', '长款宽松', 'dress', ['沙色', '米白'], ['S', 'M', 'L'], 640, 0, 0],
  [25, '醋酸缎面吊带连衣裙', '深棕', 'SERIE', 559, 699, 403, '醋酸缎面', '缎面吊带', 'dress', ['深棕', '酒红'], ['S', 'M', 'L'], 1260, 1, 1],
  [26, '丝绒礼服长裙', '酒红', 'SERIE', 890, 1090, 403, '丝绒', '礼服长裙', 'dress', ['酒红', '深棕'], ['S', 'M', 'L'], 540, 0, 1],
  [27, '羊毛混纺阔腿长裤', '石墨灰', 'FORME STUDIO', 499, 599, 501, '羊毛混纺', '阔腿垂感', 'pants', ['石墨灰', '炭灰'], ['S', 'M', 'L', 'XL'], 1620, 0, 1],
  [28, '垂感直筒西装裤', '炭灰', 'FORME STUDIO', 459, 559, 501, '垂感面料', '直筒垂感', 'pants', ['炭灰', '石墨灰'], ['S', 'M', 'L', 'XL'], 1980, 0, 1],
  [29, '高腰直筒牛仔裤', '靛蓝', 'LIGNE', 399, 499, 502, '牛仔布', '高腰直筒', 'pants', ['靛蓝', '炭灰'], ['S', 'M', 'L', 'XL'], 2800, 1, 1],
  [30, '水洗宽松牛仔裤', '靛蓝', 'LIGNE', 369, 459, 502, '水洗牛仔', '水洗宽松', 'pants', ['靛蓝', '浅灰'], ['S', 'M', 'L', 'XL'], 2200, 0, 1],
  [31, '羊毛混纺 A 字半裙', '炭灰', 'SERIE', 429, 529, 503, '羊毛混纺', 'A 字版型', 'skirt', ['炭灰', '驼色'], ['S', 'M', 'L'], 780, 0, 0],
  [32, '醋酸缎面中长半裙', '沙色', 'SERIE', 399, 499, 503, '醋酸缎面', '缎面中长', 'skirt', ['沙色', '深棕'], ['S', 'M', 'L'], 920, 1, 0],
  [33, '羊毛混纺西装套装', '石墨灰', 'FORME STUDIO', 1290, 1590, 601, '羊毛混纺', '两件套西装', 'coat', ['石墨灰', '炭灰'], ['S', 'M', 'L'], 460, 1, 1],
  [34, '亚麻混纺短裤套装', '米白', 'FORME STUDIO', 559, 699, 602, '亚麻混纺', '短裤两件套', 'top', ['米白', '沙色'], ['S', 'M', 'L'], 580, 0, 0],
  [35, '羊绒针织套装', '奶油白', 'MAISON LIN', 890, 1090, 602, '羊绒针织', '针织两件套', 'top', ['奶油白', '燕麦'], ['S', 'M', 'L'], 640, 1, 1],
  [36, '棉质工装连体裤', '橄榄绿', 'FORME STUDIO', 590, 759, 603, '棉质工装', '工装连体', 'pants', ['橄榄绿', '炭灰'], ['S', 'M', 'L'], 420, 0, 0],
  [37, '真丝方巾', '沙色', 'OBJET', 259, 329, 701, '桑蚕丝', '手工卷边', 'acc', ['沙色', '米白', '酒红'], [], 1340, 1, 1],
  [38, '羊毛贝雷帽', '米白', 'OBJET', 199, 259, 702, '羊毛毛毡', '毛毡定型', 'acc', ['米白', '炭灰', '驼色'], [], 1620, 0, 1],
  [39, '植鞣革托特包', '深棕', 'OBJET', 690, 890, 703, '植鞣革', '手缝托特', 'acc', ['深棕', '米白'], [], 880, 1, 1],
  [40, '牛皮细腰带', '深棕', 'OBJET', 229, 299, 703, '头层牛皮', '细款针扣', 'acc', ['深棕', '炭灰'], [], 1480, 0, 0]
]

const pad2 = id => String(id).padStart(2, '0')
const productImg = (id, color) => `/images/fashion/products/p${pad2(id)}-${COLOR_CODE[color] || 'ivr'}-main.jpg`
const detailImg = (id, color, role) => `/images/fashion/details/p${pad2(id)}-${COLOR_CODE[color] || 'ivr'}-${role}.jpg`

// 图集：Tier A 主推款 5 张（主图 + 平铺 + 面料 + 背面 + 场景），Tier B 2 张（主图 + 细节）
function galleryOf(p) {
  const base = productImg(p.id, p.color)
  if (p.id <= 12) {
    return [base, detailImg(p.id, p.color, 'flat'), detailImg(p.id, p.color, 'detail'), detailImg(p.id, p.color, 'back'), detailImg(p.id, p.color, 'look')]
  }
  return [base, detailImg(p.id, p.color, 'detail')]
}

// 富文本详情（纯语义标签，不写内联 style）
function richDetail(p) {
  const f = FAB[p.fabric]
  const st = SIZE_TABLES[p.sizeType]
  const head = st.head.map(h => `<th>${h}</th>`).join('')
  const body = st.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')
  const unit = p.sizeType === 'acc' ? '' : '<p>单位 cm，平铺测量误差 ±2cm；模特身高 172cm / 体重 52kg，试穿 M 码。</p>'
  const fitNote = p.sizeType === 'acc' ? '' : `<p>落肩廓形可按常规尺码选择；偏好宽松可加一码。</p>`
  const story = p.id <= 12 ? detailImg(p.id, p.color, 'look') : detailImg(p.id, p.color, 'detail')
  return `<h3>面料成分</h3><p>${f.comp}</p>` +
    `<h3>尺码表</h3><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${unit}${fitNote}` +
    `<h3>模特与试穿</h3><p>${p.fit}，${p.color}为主色。${BRANDS[p.brand]}</p>` +
    `<img src="${story}" alt="${p.name} · ${p.color}">` +
    `<h3>洗护说明</h3><p>${CARE[f.care]}</p>` +
    `<h3>来源与工艺</h3><p>${p.brand} · ${p.fabric} · ${p.fit}。小批量制作，注重耐穿与触感。</p>`
}

export const PRODUCTS = P.map(a => {
  const [id, base, color, brand, price, was, cat, fabric, fit, sizeType, colors, sizes, sales, isNew, isHot] = a
  const name = `${base} · ${color}`
  const specs = sizes.length
    ? JSON.stringify([{ name: '颜色', values: colors }, { name: '尺码', values: sizes }])
    : JSON.stringify([{ name: '颜色', values: colors }])
  const image = productImg(id, color)
  return {
    id, name, base, color, brand, price, original_price: was, category_id: cat,
    sales, freight: 0, specs, fabric, fit, sizeType, colors, sizes,
    description: `${fabric} · ${fit}。${BRANDS[brand]}`,
    image, gallery: galleryOf({ id, color }), is_new: isNew, is_hot: isHot, is_on_sale: 1,
    rich_detail: richDetail({ id, name, color, brand, fabric, fit, sizeType })
  }
})

// SKU 生成：颜色 × 尺码笛卡尔积；已生成的变体色绑定独立主图，其余回退默认主图
export function buildSkus() {
  const skus = []
  for (const p of PRODUCTS) {
    const sizes = p.sizes.length ? p.sizes : ['均码']
    let n = 0
    for (const c of p.colors) {
      const code = COLOR_CODE[c]
      const hasVariant = (VARIANT_CODES[p.id] || []).includes(code)
      const skuImage = hasVariant ? productImg(p.id, c) : p.image
      for (const s of sizes) {
        n++
        const isLastSize = s === sizes[sizes.length - 1]
        const stock = (c === p.colors[1] && isLastSize && p.colors.length > 1) ? 0 : (12 + (p.id * 3 + n * 5) % 30)
        skus.push({
          product_id: p.id,
          sku_code: `${p.brand.split(' ').map(w => w[0]).join('')}-${p.id}-${c}-${s}`.slice(0, 50),
          specs: JSON.stringify(p.sizes.length ? [{ name: '颜色', value: c }, { name: '尺码', value: s }] : [{ name: '颜色', value: c }]),
          price: p.price, stock, image: skuImage, status: 1
        })
      }
    }
  }
  return skus
}

export const BANNERS = [
  { id: 1, image: '/images/fashion/banners/b1.jpg', title: '羊毛的重量 · 秋冬大衣系列', link: '/topics/1', sort: 3, status: 1 },
  { id: 2, image: '/images/fashion/banners/b2.jpg', title: '织物的温度 · 针织特辑', link: '/topics/2', sort: 2, status: 1 },
  { id: 3, image: '/images/fashion/banners/b3.jpg', title: '城市与身体 · 通勤系列', link: '/topics/3', sort: 1, status: 1 }
]

export const TOPICS = [
  { id: 1, title: '冬日静物诗', subtitle: '大衣 · 针织 · 围巾，关于触感与温度', cover: '/images/fashion/editorial/look-winter-layering.jpg', rule: '精选秋冬外套与针织，全场顺丰包邮；会员叠加满减券。', product_ids: '1,2,3,9,10,13,37', skin: '', sort: 3, status: 1 },
  { id: 2, title: '织物的温度', subtitle: '美利奴与羊绒的柔软日常', cover: '/images/fashion/banners/b2.jpg', rule: '针织特辑，第二件享 9 折；支持 7 天无理由。', product_ids: '9,10,11,12,13,14,35', skin: '', sort: 2, status: 1 },
  { id: 3, title: '城市与身体', subtitle: '利落通勤，从西装到阔腿裤', cover: '/images/fashion/banners/b3.jpg', rule: '通勤系列套装与裤装，满 1000 减 120。', product_ids: '7,27,28,33,36,39', skin: '', sort: 1, status: 1 }
]

export const ARTICLES = [
  { id: 1, title: '羊毛大衣选购指南：克重、支数与廓形', cover: '/images/fashion/banners/b1.jpg', summary: '看懂羊毛克重与支数，挑一件能穿很多年的大衣。', category: '选购指南', related_product_ids: '1,2,3', author: '静页编辑部', views: 1280, sort: 5, status: 1, content: '<h3>克重决定保暖与垂感</h3><p>秋冬大衣面料克重通常在 400–700g/m。克重越高越挺括保暖，但也越重。日常通勤 500g 左右兼顾保暖与轻盈。</p><h3>支数与手感</h3><p>支数越高纤维越细，手感越软糯，但耐磨性下降。美利奴羊毛 16.5 微米已属细针级别，贴肤不扎。</p><h3>廓形怎么选</h3><p>廓形大衣肩线落肩、胸围放宽，适合叠穿；系带款收腰显比例。按身高与穿搭习惯选择衣长。</p>' },
  { id: 2, title: '针织衫洗护：为什么羊绒不能水洗', cover: '/images/fashion/banners/b2.jpg', summary: '羊绒与美利奴的洗护要点，延长衣物寿命。', category: '使用技巧', related_product_ids: '9,10,13', author: '静页编辑部', views: 960, sort: 4, status: 1, content: '<h3>羊绒为何忌水洗</h3><p>羊绒纤维表面鳞片遇水与摩擦会毡化缩水，导致变形变硬。建议专业干洗，或冷水极轻柔手洗后平铺阴干。</p><h3>日常存放</h3><p>折叠平放而非悬挂，避免肩部变形；放防蛀片，远离潮湿。</p><h3>起球处理</h3><p>细针针织轻微起球属正常，用毛球修剪器轻修，勿用手扯。</p>' },
  { id: 3, title: '通勤胶囊衣橱：五件单品的一周搭配', cover: '/images/fashion/banners/b3.jpg', summary: '西装、阔腿裤、衬衫、针织、大衣的组合公式。', category: '选购指南', related_product_ids: '7,27,15,9,1', author: '静页编辑部', views: 1520, sort: 3, status: 1, content: '<h3>核心五件</h3><p>一件石墨灰西装、一条垂感阔腿裤、一件米白衬衫、一件奶油白针织、一件燕麦大衣，即可覆盖一周通勤。</p><h3>搭配公式</h3><p>衬衫 + 阔腿裤 + 西装为正式日；针织 + 牛仔裤为轻松日；大衣叠穿应对温差。</p>' },
  { id: 4, title: '真丝方巾的六种系法', cover: '/images/fashion/products/p37-snd-main.jpg', summary: '一条桑蚕丝方巾，颈间、包柄、发带的多种用法。', category: '使用技巧', related_product_ids: '37,38', author: '静页编辑部', views: 740, sort: 2, status: 1, content: '<h3>颈间系法</h3><p>对折成三角巾贴颈系结，或卷成细条绕颈打平结，点缀基础款上衣。</p><h3>包柄与发带</h3><p>缠绕托特包柄保护皮革并增色；折成发带系于低马尾，复古利落。</p>' },
  { id: 5, title: '植鞣革包袋养护入门', cover: '/images/fashion/products/p39-esp-main.jpg', summary: '植鞣革会随使用变色包浆，养护得当越用越好看。', category: '使用技巧', related_product_ids: '39,40', author: '静页编辑部', views: 620, sort: 1, status: 1, content: '<h3>什么是植鞣革</h3><p>以植物单宁鞣制的头层牛皮，无重金属，随光照与使用逐渐变深、形成包浆。</p><h3>养护要点</h3><p>避免暴晒与雨淋；沾水后软布吸干阴干；定期用皮革护理油薄涂；长期不用塞填充物防变形。</p>' }
]

// 秒杀 4 款（复用现有 seckill id，商品换服饰，时间滚动到当前有效）
export const SECKILL_PRODUCTS = [
  { pid: 5, price: 990, original: 1390, stock: 50, sold: 18 },
  { pid: 10, price: 490, original: 690, stock: 40, sold: 12 },
  { pid: 15, price: 299, original: 459, stock: 60, sold: 25 },
  { pid: 29, price: 329, original: 499, stock: 45, sold: 20 }
]

// 优惠券文案服饰化（保留 id/type/金额逻辑，仅改 name/description）
export const COUPON_NAMES = {
  // 按现有 coupon id 映射，替换脚本读取实际 id 后套用
}

export { FAB, CARE, SIZE_TABLES, productImg, detailImg, galleryOf }