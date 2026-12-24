import request from './request'

// 分类管理
export const getAdminCategories = () => request.get('/admin/categories')
export const addCategory = data => request.post('/admin/categories', data)
export const updateCategory = (id, data) => request.put(`/admin/categories/${id}`, data)
export const deleteCategory = id => request.delete(`/admin/categories/${id}`)

// 商品管理
export const getAdminProducts = params => request.get('/admin/products', { params })
export const getAdminProduct = id => request.get(`/admin/products/${id}`)
export const addProduct = data => request.post('/admin/products', data)
export const updateProduct = (id, data) => request.put(`/admin/products/${id}`, data)
export const deleteProduct = id => request.delete(`/admin/products/${id}`)
export const batchProducts = data => request.post('/admin/products/batch', data)

// 订单管理
export const getAdminOrders = params => request.get('/admin/orders', { params })
export const getAdminOrderStats = params => request.get('/admin/orders/stats', { params })
export const getAdminOrder = id => request.get(`/admin/orders/${id}`)
export const refundOrder = id => request.post(`/admin/orders/${id}/refund`)
export const closeOrder = id => request.post(`/admin/orders/${id}/close`)
export const updateOrderTracking = (id, data) => request.put(`/admin/orders/${id}/tracking`, data)
export const exportOrders = params => request.get('/admin/orders/export', { params, responseType: 'blob' })

// 售后管理
export const getAdminAfterSales = params => request.get('/admin/after-sales', { params })
export const getAdminAfterSale = id => request.get(`/admin/after-sales/${id}`)
export const approveAfterSale = (id, data) => request.post(`/admin/after-sales/${id}/approve`, data)
export const rejectAfterSale = (id, data) => request.post(`/admin/after-sales/${id}/reject`, data)

// 用户管理
export const getAdminUsers = params => request.get('/admin/users', { params })
export const getAdminUser = id => request.get(`/admin/users/${id}`)
export const updateUserStatus = (id, status) => request.post(`/admin/users/${id}/status`, { status })
export const resetUserPassword = id => request.post(`/admin/users/${id}/reset-password`)

// 优惠券管理
export const getAdminCoupons = params => request.get('/admin/coupons', { params })
export const addCoupon = data => request.post('/admin/coupons', data)
export const updateCoupon = (id, data) => request.put(`/admin/coupons/${id}`, data)
export const updateCouponStatus = (id, status) => request.post(`/admin/coupons/${id}/status`, { status })
export const deleteCoupon = id => request.delete(`/admin/coupons/${id}`)
export const grantCoupon = (id, data) => request.post(`/admin/coupons/${id}/grant`, data)

// 秒杀活动管理
export const getAdminSeckills = params => request.get('/admin/seckill', { params })
export const addSeckill = data => request.post('/admin/seckill', data)
export const updateSeckill = (id, data) => request.put(`/admin/seckill/${id}`, data)
export const updateSeckillStatus = (id, status) => request.post(`/admin/seckill/${id}/status`, { status })
export const deleteSeckill = id => request.delete(`/admin/seckill/${id}`)

// 轮播图管理
export const getAdminBanners = params => request.get('/admin/banners', { params })
export const addBanner = data => request.post('/admin/banners', data)
export const updateBanner = (id, data) => request.put(`/admin/banners/${id}`, data)
export const updateBannerStatus = (id, status) => request.put(`/admin/banners/${id}/status`, { status })
export const deleteBanner = id => request.delete(`/admin/banners/${id}`)

// 评价审核管理
export const getAdminReviews = params => request.get('/admin/reviews', { params })
export const updateReviewStatus = (id, status) => request.put(`/admin/reviews/${id}/status`, { status })
export const replyReview = (id, reply) => request.put(`/admin/reviews/${id}/reply`, { reply })
export const deleteReview = id => request.delete(`/admin/reviews/${id}`)

// 客服工作台
export const getChatSessions = () => request.get('/admin/chat/sessions')
export const getChatMessages = userId => request.get(`/admin/chat/${userId}`)
export const sendChatReply = (userId, content) => request.post(`/admin/chat/${userId}`, { content })
export const markChatRead = userId => request.post(`/admin/chat/${userId}/read`)
export const getQuickReplies = () => request.get('/admin/quick-replies')
export const addQuickReply = data => request.post('/admin/quick-replies', data)
export const updateQuickReply = (id, data) => request.put(`/admin/quick-replies/${id}`, data)
export const deleteQuickReply = id => request.delete(`/admin/quick-replies/${id}`)

// 统计
export const getOverview = params => request.get('/stats/overview', { params })
export const getTrend = params => request.get('/stats/trend', { params })
export const getOrderStatus = params => request.get('/stats/order-status', { params })
export const getCategorySales = params => request.get('/stats/category-sales', { params })
export const getProductRanking = params => request.get('/stats/product-ranking', { params })
export const getFunnel = params => request.get('/stats/funnel', { params })
export const getMonthly = year => request.get('/stats/monthly', { params: { year } })
export const getCategoryDistribution = () => request.get('/stats/category-distribution')

// 个人中心
export const updateProfile = data => request.put('/admin/profile', data)
export const updatePassword = data => request.put('/admin/password', data)

// 媒体库 / 分类商品图片上传（≤500KB）
export const getAdminMedia = params => request.get('/admin/media', { params })
export const checkMedia = urls => request.post('/admin/media/check', { urls })
export const uploadImage = file => {
  const fd = new FormData()
  fd.append('file', file)
  return request.post('/upload/image', fd)
}

// 资讯 / 攻略管理
export const getAdminArticles = params => request.get('/admin/articles', { params })
export const getAdminArticle = id => request.get(`/admin/articles/${id}`)
export const addArticle = data => request.post('/admin/articles', data)
export const updateArticle = (id, data) => request.put(`/admin/articles/${id}`, data)
export const updateArticleStatus = (id, status) => request.put(`/admin/articles/${id}/status`, { status })
export const deleteArticle = id => request.delete(`/admin/articles/${id}`)

// 专题 / 活动页管理
export const getAdminTopics = params => request.get('/admin/topics', { params })
export const getAdminTopic = id => request.get(`/admin/topics/${id}`)
export const addTopic = data => request.post('/admin/topics', data)
export const updateTopic = (id, data) => request.put(`/admin/topics/${id}`, data)
export const updateTopicStatus = (id, status) => request.put(`/admin/topics/${id}/status`, { status })
export const deleteTopic = id => request.delete(`/admin/topics/${id}`)

// 评价精华
export const setReviewEssence = (id, isEssence) => request.put(`/admin/reviews/${id}/essence`, { isEssence })

// 发票管理
export const getAdminInvoices = params => request.get('/admin/invoices', { params })
export const issueInvoice = (id, data) => request.put(`/admin/invoices/${id}`, data)

// 操作日志 / 多角色管理（t25）
export const getAdminLogs = params => request.get('/admin/logs', { params })
export const exportAdminLogs = params => request.get('/admin/logs/export', { params })
export const getAdminAdmins = () => request.get('/admin/admins')
export const updateAdminRole = (id, role) => request.patch(`/admin/admins/${id}/role`, { role })
