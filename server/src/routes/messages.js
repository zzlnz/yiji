import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

// 简单客服自动回复（关键词匹配）
const cannedReply = text => {
  if (/发货|物流|快递|多久|到货/.test(text)) return '您好，本店商品 48 小时内发货，默认快递 3-5 天送达，偏远地区除外哦~'
  if (/退|换|售后|退款/.test(text)) return '您好，本店支持 7 天无理由退换。您可在「我的订单」中申请售后，我们会尽快为您处理。'
  if (/优惠|券|折扣|便宜|价格|多少钱/.test(text)) return '您好，当前新品限时特惠，关注店铺可领取优惠券，下单更划算哦~'
  if (/发票/.test(text)) return '您好，本店支持开具电子发票，下单时备注发票抬头即可。'
  if (/你好|您好|在吗|hi|hello/i.test(text)) return '您好，欢迎光临！客服在线，请问有什么可以帮您？'
  return '您好，已收到您的消息，客服会尽快为您解答。如需退换货请在订单中申请售后哦~'
}

// 消息群组列表
router.get('/groups', async (req, res, next) => {
  try {
    // 每个群组的摘要和未读数严格按当前用户隔离，避免私信泄露给其他用户
    const [rows] = await pool.query(
      `SELECT g.id, g.name, g.avatar,
        COALESCE(
          (SELECT cr.content FROM chat_record cr WHERE cr.user_id = ? AND cr.group_id = g.id ORDER BY cr.id DESC LIMIT 1),
          g.last_content
        ) AS last_content,
        COALESCE(
          (SELECT cr.created_at FROM chat_record cr WHERE cr.user_id = ? AND cr.group_id = g.id ORDER BY cr.id DESC LIMIT 1),
          g.last_time
        ) AS last_time,
        (SELECT COUNT(*) FROM chat_record cr
         WHERE cr.user_id = ? AND cr.group_id = g.id
           AND cr.sender = 'service' AND cr.is_read = 0) AS unread
       FROM message_group g
       ORDER BY last_time DESC, g.id`,
      [req.user.id, req.user.id, req.user.id]
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

// 聊天记录（无记录时自动写入一条客服欢迎语）
router.get('/:groupId', async (req, res, next) => {
  try {
    const [groups] = await pool.query('SELECT * FROM message_group WHERE id = ?', [req.params.groupId])
    if (!groups.length) return fail(res, '消息群组不存在', 404)
    let [records] = await pool.query(
      'SELECT * FROM chat_record WHERE user_id = ? AND group_id = ? ORDER BY id',
      [req.user.id, req.params.groupId]
    )
    if (!records.length) {
      const welcome = `您好，欢迎光临「${groups[0].name}」，客服在线，请问有什么可以帮您？`
      const [result] = await pool.query(
        'INSERT INTO chat_record (user_id, group_id, sender, content, is_read) VALUES (?, ?, ?, ?, ?)',
        [req.user.id, req.params.groupId, 'service', welcome, 1]
      )
      records = [{ id: result.insertId, user_id: req.user.id, group_id: Number(req.params.groupId), sender: 'service', content: welcome, is_read: 1, created_at: new Date() }]
    } else {
      // 用户打开会话即视为读完客服消息，下一次群组列表不再计入未读
      await pool.query(
        "UPDATE chat_record SET is_read = 1 WHERE user_id = ? AND group_id = ? AND sender = 'service'",
        [req.user.id, req.params.groupId]
      )
    }
    ok(res, { group: groups[0], records })
  } catch (e) { next(e) }
})

// 发送消息：入库 + 客服自动回复入库，更新群组摘要
router.post('/:groupId', async (req, res, next) => {
  try {
    const text = String(req.body?.content || '').trim()
    if (!text) return fail(res, '消息内容不能为空')
    if (text.length > 500) return fail(res, '消息不能超过 500 字')
    const [groups] = await pool.query('SELECT * FROM message_group WHERE id = ?', [req.params.groupId])
    if (!groups.length) return fail(res, '消息群组不存在', 404)

    const [userResult] = await pool.query(
      'INSERT INTO chat_record (user_id, group_id, sender, content) VALUES (?, ?, ?, ?)',
      [req.user.id, req.params.groupId, 'user', text]
    )
    const reply = cannedReply(text)
    // 自动回复会立即出现在用户当前聊天窗口，直接标记为已读，避免用户自己发消息后出现红点
    const [replyResult] = await pool.query(
      'INSERT INTO chat_record (user_id, group_id, sender, content, is_read) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, req.params.groupId, 'service', reply, 1]
    )
    ok(res, {
      userMsg: { id: userResult.insertId, sender: 'user', content: text, created_at: new Date() },
      replyMsg: { id: replyResult.insertId, sender: 'service', content: reply, created_at: new Date() }
    })
  } catch (e) { next(e) }
})

export default router
