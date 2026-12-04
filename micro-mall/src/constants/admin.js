// 后台角色、模块权限与导航的唯一来源。
// 菜单、路由守卫、页面按钮和后端 READ_ROLES 保持一致，避免“菜单藏了、路由还能进”。
export const ADMIN_ROLES = ['admin', 'operator', 'service', 'readonly']

export const ADMIN_ROLE_LABELS = {
  admin: '超级管理员',
  operator: '运营',
  service: '客服',
  readonly: '只读'
}

// P0 采用保守矩阵：只读账号先只开放首页/订单/个人中心，商品与内容的只读放到 P1。
export const ADMIN_ACCESS = {
  dashboard: ['admin', 'operator', 'service', 'readonly'],
  categories: ['admin', 'operator'],
  products: ['admin', 'operator'],
  orders: ['admin', 'operator', 'service', 'readonly'],
  'after-sales': ['admin', 'operator', 'service'],
  users: ['admin', 'operator'],
  coupons: ['admin', 'operator'],
  seckill: ['admin', 'operator'],
  banners: ['admin', 'operator'],
  articles: ['admin', 'operator'],
  topics: ['admin', 'operator'],
  reviews: ['admin', 'operator'],
  invoices: ['admin', 'operator'],
  service: ['admin', 'service'],
  logs: ['admin'],
  profile: ['admin', 'operator', 'service', 'readonly']
}

// 可写角色：用于页面按钮显隐；服务端仍会再次校验。
export const ADMIN_WRITE_ROLES = {
  orders: ['admin', 'operator'],
  'after-sales': ['admin', 'operator', 'service'],
  reviews: ['admin', 'operator']
}

export const ADMIN_NAV_GROUPS = [
  {
    label: '概览',
    items: [{ key: 'dashboard', path: '/admin/dashboard', label: '首页' }]
  },
  {
    label: '商品与内容',
    items: [
      { key: 'categories', path: '/admin/categories', label: '分类管理' },
      { key: 'products', path: '/admin/products', label: '商品管理' },
      { key: 'banners', path: '/admin/banners', label: '轮播管理' },
      { key: 'articles', path: '/admin/articles', label: '资讯管理' },
      { key: 'topics', path: '/admin/topics', label: '专题管理' }
    ]
  },
  {
    label: '交易',
    items: [
      { key: 'orders', path: '/admin/orders', label: '订单管理' },
      { key: 'after-sales', path: '/admin/after-sales', label: '售后管理' },
      { key: 'invoices', path: '/admin/invoices', label: '发票管理' }
    ]
  },
  {
    label: '营销',
    items: [
      { key: 'coupons', path: '/admin/coupons', label: '优惠券' },
      { key: 'seckill', path: '/admin/seckill', label: '秒杀活动' },
      { key: 'reviews', path: '/admin/reviews', label: '评价审核' }
    ]
  },
  {
    label: '服务与系统',
    items: [
      { key: 'service', path: '/admin/service', label: '客服工作台' },
      { key: 'users', path: '/admin/users', label: '用户管理' },
      { key: 'logs', path: '/admin/logs', label: '操作日志' }
    ]
  }
]

export const canAccess = (role, key) => (ADMIN_ACCESS[key] || []).includes(role)
export const canWrite = (role, key) => (ADMIN_WRITE_ROLES[key] || []).includes(role)
