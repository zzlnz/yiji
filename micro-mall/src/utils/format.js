export const formatPrice = n => `¥${Number(n).toFixed(2)}`

export const orderStatusText = {
  pending_payment: '待付款',
  pending_receipt: '待收货',
  pending_review: '待评价',
  completed: '已完成',
  cancelled: '已取消',
  after_sale: '售后中'
}

export const afterSaleStatusText = {
  processing: '审核中',
  approved: '退款中',
  completed: '退款完成',
  rejected: '已拒绝',
  done: '退款完成'
}

export const afterSaleTypeText = {
  refund: '仅退款',
  return_refund: '退货退款'
}

export const formatTime = t => (t ? String(t).replace('T', ' ').slice(0, 16) : '')
