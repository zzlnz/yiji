import ShopLayout from '@/views/shop/ShopLayout.vue'

export const shopRoutes = [
  { path: '/login', name: 'shop-login', component: () => import('@/views/shop/Login.vue'), meta: { title: '登录' } },
  { path: '/register', name: 'shop-register', component: () => import('@/views/shop/Register.vue'), meta: { title: '注册' } },
  { path: '/search', name: 'search', component: () => import('@/views/shop/Search.vue'), meta: { title: '搜索' } },
  { path: '/checkout', name: 'checkout', component: () => import('@/views/shop/Checkout.vue'), meta: { title: '结算', requiresAuth: 'user' } },
  { path: '/pay/:id', name: 'pay', component: () => import('@/views/shop/Pay.vue'), meta: { title: '模拟支付', requiresAuth: 'user' } },
  { path: '/orders', name: 'orders', component: () => import('@/views/shop/Orders.vue'), meta: { title: '我的订单', requiresAuth: 'user' } },
  { path: '/order/:id', name: 'order-detail', component: () => import('@/views/shop/OrderDetail.vue'), meta: { title: '订单详情', requiresAuth: 'user' } },
  { path: '/after-sales', name: 'after-sales', component: () => import('@/views/shop/AfterSales.vue'), meta: { title: '我的售后', requiresAuth: 'user' } },
  { path: '/after-sale/:id', name: 'after-sale-detail', component: () => import('@/views/shop/AfterSaleDetail.vue'), meta: { title: '售后详情', requiresAuth: 'user' } },
  { path: '/reviews', name: 'reviews', component: () => import('@/views/shop/Reviews.vue'), meta: { title: '我的评价', requiresAuth: 'user' } },
  { path: '/addresses', name: 'addresses', component: () => import('@/views/shop/Addresses.vue'), meta: { title: '收货地址', requiresAuth: 'user' } },
  { path: '/coupons', name: 'coupons', component: () => import('@/views/shop/Coupons.vue'), meta: { title: '我的优惠券', requiresAuth: 'user' } },
  { path: '/coupon-center', name: 'coupon-center', component: () => import('@/views/shop/CouponCenter.vue'), meta: { title: '领券中心', requiresAuth: 'user' } },
  { path: '/seckill', name: 'seckill', component: () => import('@/views/shop/Seckill.vue'), meta: { title: '限时秒杀' } },
  { path: '/group-buy', name: 'group-buy', component: () => import('@/views/shop/GroupBuy.vue'), meta: { title: '拼团专区' } },
  { path: '/bargain', name: 'bargain', component: () => import('@/views/shop/Bargain.vue'), meta: { title: '好友砍价' } },
  { path: '/brands', name: 'brands', component: () => import('@/views/shop/BrandList.vue'), meta: { title: '品牌馆' } },
  { path: '/brand/:name', name: 'brand-detail', component: () => import('@/views/shop/BrandDetail.vue'), meta: { title: '品牌详情' } },
  { path: '/live', name: 'live', component: () => import('@/views/shop/LiveRoom.vue'), meta: { title: '直播间' } },
  { path: '/articles', name: 'articles', component: () => import('@/views/shop/ArticleList.vue'), meta: { title: '资讯攻略' } },
  { path: '/articles/:id', name: 'article-detail', component: () => import('@/views/shop/ArticleDetail.vue'), meta: { title: '文章详情' } },
  { path: '/topics', name: 'topics', component: () => import('@/views/shop/TopicList.vue'), meta: { title: '专题活动' } },
  { path: '/topics/:id', name: 'topic-detail', component: () => import('@/views/shop/TopicDetail.vue'), meta: { title: '专题详情' } },
  { path: '/checkin', name: 'checkin', component: () => import('@/views/shop/CheckIn.vue'), meta: { title: '签到领券', requiresAuth: 'user' } },
  { path: '/wallet', name: 'wallet', component: () => import('@/views/shop/WalletCenter.vue'), meta: { title: '充值中心', requiresAuth: 'user' } },
  { path: '/points-mall', name: 'points-mall', component: () => import('@/views/shop/PointsMall.vue'), meta: { title: '积分兑换', requiresAuth: 'user' } },
  { path: '/profile', name: 'user-profile', component: () => import('@/views/shop/UserProfile.vue'), meta: { title: '个人资料', requiresAuth: 'user' } },
  { path: '/favorites', name: 'favorites', component: () => import('@/views/shop/Favorites.vue'), meta: { title: '我的收藏' } },
  { path: '/history', name: 'history', component: () => import('@/views/shop/History.vue'), meta: { title: '浏览历史' } },
  {
    path: '/',
    component: ShopLayout,
    children: [
      { path: '', name: 'home', component: () => import('@/views/shop/Home.vue'), meta: { title: '首页', tab: true } },
      { path: 'category', name: 'category', component: () => import('@/views/shop/Category.vue'), meta: { title: '分类', tab: true } },
      { path: 'message', name: 'message', component: () => import('@/views/shop/Message.vue'), meta: { title: '消息', tab: true, requiresAuth: 'user' } },
      { path: 'message/:id', name: 'chat', component: () => import('@/views/shop/Chat.vue'), meta: { title: '客服聊天', requiresAuth: 'user' } },
      { path: 'cart', name: 'cart', component: () => import('@/views/shop/Cart.vue'), meta: { title: '购物车', tab: true } },
      { path: 'mine', name: 'mine', component: () => import('@/views/shop/Mine.vue'), meta: { title: '我的', tab: true } },
      { path: 'product/:id', name: 'product-detail', component: () => import('@/views/shop/ProductDetail.vue'), meta: { title: '商品详情' } }
    ]
  }
]
