import AdminLayout from '@/views/admin/AdminLayout.vue'

export const adminRoutes = [
  { path: '/admin/login', name: 'admin-login', component: () => import('@/views/admin/Login.vue'), meta: { title: '后台登录' } },
  {
    path: '/admin',
    component: AdminLayout,
    redirect: '/admin/dashboard',
    children: [
      { path: 'dashboard', name: 'admin-dashboard', component: () => import('@/views/admin/Dashboard.vue'), meta: { title: '后台首页', requiresAuth: 'admin' } },
      { path: 'categories', name: 'admin-categories', component: () => import('@/views/admin/CategoryManage.vue'), meta: { title: '分类管理', requiresAuth: 'admin' } },
      { path: 'products', name: 'admin-products', component: () => import('@/views/admin/ProductManage.vue'), meta: { title: '商品管理', requiresAuth: 'admin' } },
      { path: 'orders', name: 'admin-orders', component: () => import('@/views/admin/OrderManage.vue'), meta: { title: '订单管理', requiresAuth: 'admin' } },
      { path: 'after-sales', name: 'admin-after-sales', component: () => import('@/views/admin/AfterSaleManage.vue'), meta: { title: '售后管理', requiresAuth: 'admin' } },
      { path: 'users', name: 'admin-users', component: () => import('@/views/admin/UserManage.vue'), meta: { title: '用户管理', requiresAuth: 'admin' } },
      { path: 'coupons', name: 'admin-coupons', component: () => import('@/views/admin/CouponManage.vue'), meta: { title: '优惠券管理', requiresAuth: 'admin' } },
      { path: 'seckill', name: 'admin-seckill', component: () => import('@/views/admin/SeckillManage.vue'), meta: { title: '秒杀活动', requiresAuth: 'admin' } },
      { path: 'banners', name: 'admin-banners', component: () => import('@/views/admin/BannerManage.vue'), meta: { title: '轮播管理', requiresAuth: 'admin' } },
      { path: 'articles', name: 'admin-articles', component: () => import('@/views/admin/ArticleManage.vue'), meta: { title: '资讯管理', requiresAuth: 'admin' } },
      { path: 'topics', name: 'admin-topics', component: () => import('@/views/admin/TopicManage.vue'), meta: { title: '专题管理', requiresAuth: 'admin' } },
      { path: 'reviews', name: 'admin-reviews', component: () => import('@/views/admin/ReviewManage.vue'), meta: { title: '评价审核', requiresAuth: 'admin' } },
      { path: 'invoices', name: 'admin-invoices', component: () => import('@/views/admin/InvoiceManage.vue'), meta: { title: '发票管理', requiresAuth: 'admin' } },
      { path: 'service', name: 'admin-service', component: () => import('@/views/admin/ServiceWorkbench.vue'), meta: { title: '客服工作台', requiresAuth: 'admin' } },
      { path: 'logs', name: 'admin-logs', component: () => import('@/views/admin/AdminLog.vue'), meta: { title: '操作日志', requiresAuth: 'admin' } },
      { path: 'profile', name: 'admin-profile', component: () => import('@/views/admin/Profile.vue'), meta: { title: '个人中心', requiresAuth: 'admin' } }
    ]
  }
]
