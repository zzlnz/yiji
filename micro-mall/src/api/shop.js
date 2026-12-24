import request from './request'
import { withCache } from '@/utils/apiCache'

// 低频变动数据做内存缓存（TTL 5 分钟），减少重复请求
export const getCategories = withCache('categories', () => request.get('/categories'))
export const getProducts = params => request.get('/products', { params })
export const getProduct = id => request.get(`/products/${id}`)
export const getProductReviews = id => request.get(`/products/${id}/reviews`)

// 首页轮播图：不做缓存，后台改完轮播/专题后刷新首页即可生效
export const getBanners = () => request.get('/banners')

// 猜你喜欢
export const getRecommend = params => request.get('/recommend', { params })

// 筛选面板选项（分类 + 品牌）
export const getProductFilters = withCache('productFilters', () => request.get('/products/filters'))

// 购物车
export const getCart = () => request.get('/cart')
export const addCart = data => request.post('/cart', data)
export const mergeCart = items => request.post('/cart/merge', { items })
export const updateCartItem = (id, data) => request.put(`/cart/${id}`, data)
export const removeCartItem = id => request.delete(`/cart/${id}`)

// 订单
export const createOrder = data => request.post('/orders', data)
export const getOrders = params => request.get('/orders', { params })
export const getOrder = id => request.get(`/orders/${id}`)
export const payOrder = (id, method) => request.post(`/orders/${id}/pay`, method ? { method } : {})
export const receiveOrder = id => request.post(`/orders/${id}/receive`)
export const cancelOrder = id => request.post(`/orders/${id}/cancel`)
export const applyInvoice = (id, data) => request.post(`/orders/${id}/invoice`, data)
export const reviewOrder = (id, data) => request.post(`/orders/${id}/review`, data)
export const applyAfterSale = (id, data) =>
  request.post(`/orders/${id}/after-sale`, typeof data === 'string' ? { reason: data } : data)
export const getMyAfterSales = params => request.get('/orders/after-sales', { params })
export const getAfterSale = id => request.get(`/orders/after-sales/${id}`)

// 我的评价
export const getMyReviews = () => request.get('/reviews/mine')

// 消息群组 / 客服聊天
export const getMessageGroups = () => request.get('/messages/groups')
export const getChat = groupId => request.get(`/messages/${groupId}`)
export const sendMessage = (groupId, content) => request.post(`/messages/${groupId}`, { content })

// 收货地址簿
export const getAddresses = () => request.get('/addresses')
export const addAddress = data => request.post('/addresses', data)
export const updateAddress = (id, data) => request.put(`/addresses/${id}`, data)
export const removeAddress = id => request.delete(`/addresses/${id}`)
export const setDefaultAddress = id => request.put(`/addresses/${id}/default`)

// 优惠券
export const getMyCoupons = params => request.get('/coupons/mine', { params })
export const getAvailableCoupons = (amount, categoryIds, categoryAmounts) =>
  request.get('/coupons/available', {
    params: {
      amount,
      categoryIds: categoryIds?.join(','),
      ...(categoryAmounts ? { categoryAmounts: JSON.stringify(categoryAmounts) } : {})
    }
  })
export const getCouponCenter = () => request.get('/coupons/center')

// 秒杀
export const getSeckillList = () => request.get('/seckill')
export const getSeckillByProduct = productId => request.get(`/seckill/product/${productId}`)
export const receiveCoupon = couponId => request.post('/coupons/receive', { couponId })

// 签到 / 抽奖
export const getCheckinStatus = () => request.get('/checkin/status')
export const doCheckin = () => request.post('/checkin')
export const drawLottery = () => request.post('/checkin/lottery')

// 钱包 / 积分
export const getWallet = () => request.get('/wallet')
export const rechargeWallet = amount => request.post('/wallet/recharge', { amount })
export const getWalletLogs = () => request.get('/wallet/logs')
export const getExchangeCoupons = () => request.get('/wallet/exchange-coupons')
export const exchangeCoupon = couponId => request.post('/wallet/exchange', { couponId })

// 批量商品（收藏/浏览历史）
export const getProductsByIds = ids => request.get('/products/batch', { params: { ids: ids.join(',') } })

// 头像上传
export const uploadAvatar = file => {
  const fd = new FormData()
  fd.append('file', file)
  return request.post('/upload/avatar', fd)
}

// 售后凭证上传
export const uploadProof = file => {
  const fd = new FormData()
  fd.append('file', file)
  return request.post('/upload/proof', fd)
}

// 资讯 / 攻略文章
export const getArticles = params => request.get('/articles', { params })
export const getArticle = id => request.get(`/articles/${id}`)

// 专题 / 活动页
export const getTopics = () => request.get('/topics')
export const getTopic = id => request.get(`/topics/${id}`)

// 评价点赞
export const likeReview = id => request.post(`/reviews/${id}/like`)

// 品牌馆（t23）
export const getBrands = () => request.get('/brands')

// 商品问答（问大家）
export const getProductQA = id => request.get(`/products/${id}/qa`)
export const askQuestion = (id, question) => request.post(`/products/${id}/qa`, { question })
export const replyQuestion = (id, qaId, content, parentId = null, target = null) => {
  const body = { content }
  if (parentId) body.parentId = parentId
  if (target) body.target = target
  return request.post(`/products/${id}/qa/${qaId}/replies`, body)
}

// 系统通知（t21 通知中心）
export const getNotifications = params => request.get('/notifications', { params })
export const markNotificationRead = id => request.put(`/notifications/${id}/read`)
export const markAllNotificationsRead = () => request.put('/notifications/read-all')
