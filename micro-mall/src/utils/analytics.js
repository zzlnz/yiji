const SESSION_KEY = 'yj_analytics_sid'
let memorySessionId = ''

const createId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const getAnalyticsSessionId = () => {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = createId()
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    if (!memorySessionId) memorySessionId = createId()
    return memorySessionId
  }
}

// 异步、失败静默：埋点绝不能阻塞加购、下单、支付等主流程
export const trackEvent = (event, payload = {}) => {
  try {
    const token = localStorage.getItem('token')
    const body = {
      event,
      sessionId: getAnalyticsSessionId(),
      path: `${window.location.pathname}${window.location.search}`,
      ...payload
    }
    fetch('/api/analytics/event', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(body),
      keepalive: true
    }).catch(() => {})
  } catch {
    /* 埋点失败不影响业务 */
  }
}
