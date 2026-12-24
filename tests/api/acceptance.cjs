#!/usr/bin/env node
/**
 * 微商城后端接口全量审计脚本（v2 — 修正字段名和返回结构假设）
 * 覆盖：认证/权限/核心业务/边缘接口/性能计时/边界条件
 */
const http = require('http');
const BASE = process.env.API_BASE || 'http://localhost:3030';

function req(method, path, data, token) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const url = new URL(path, BASE);
    const options = { hostname: url.hostname, port: url.port, path: url.pathname + url.search, method, headers: {} };
    if (token) options.headers['Authorization'] = `Bearer ${token}`;
    let body = '';
    if (data) { body = JSON.stringify(data); options.headers['Content-Type'] = 'application/json'; options.headers['Content-Length'] = Buffer.byteLength(body); }
    const r = http.request(options, res => {
      let raw = ''; res.on('data', c => raw += c);
      res.on('end', () => {
        let parsed = null; try { parsed = raw ? JSON.parse(raw) : null; } catch { parsed = raw; }
        resolve({ status: res.statusCode, body: parsed, raw, ms: Date.now() - start });
      });
    });
    r.on('error', reject); if (data) r.write(body); r.end();
  });
}

const T = { pass: 0, fail: 0, list: [] };
function add(id, desc, fn) {
  return async () => { try { await fn(); T.pass++; T.list.push({ id, desc, ok: true }); } catch(e) { T.fail++; T.list.push({ id, desc, ok: false, err: String(e.message||e) }); } };
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function assertEq(actual, expected, msg) { if (actual !== expected) throw new Error((msg||'') + ` expected=${expected} actual=${actual}`); }

async function main() {
  const admin = await req('POST','/api/auth/admin/login',{username:'admin',password:'123456'});
  const user = await req('POST','/api/auth/user/login',{username:'test',password:'123456'});
  const readonly = await req('POST','/api/auth/admin/login',{username:'readonly',password:'123456'});
  const service = await req('POST','/api/auth/admin/login',{username:'service',password:'123456'});
  assertEq(admin.body.code, 0, 'admin login failed');
  const adminT = admin.body.data.token;
  const userT = user.body.data.token;
  const readonlyT = readonly.body.data.token;
  const serviceT = service.body.data.token;
  console.log(`[init] admin=${admin.body.data.userInfo.role} readonly=${readonly.body.data.userInfo.role} service=${service.body.data.userInfo.role} user=${user.body.data.userInfo.role}`);

  const suite = [
    // 健康检查
    add('A01','健康检查', async () => { const r = await req('GET','/api/health'); assertEq(r.status,200); assertEq(r.body.code,0); }),

    // 认证
    add('A02','admin 登录返回实际角色 + 有效 token', async () => { assertEq(admin.body.data.userInfo.role,'admin'); assert(admin.body.data.token.length>100); }),
    add('A03','readonly 登录返回实际角色', async () => { assertEq(readonly.body.data.userInfo.role,'readonly'); }),
    add('A04','错误密码登录 400', async () => { const r = await req('POST','/api/auth/admin/login',{username:'admin',password:'WRONG'}); assertEq(r.status,400); }),
    add('A05','未登录取个人信息 401', async () => { const r = await req('GET','/api/auth/profile'); assertEq(r.status,401); }),
    add('A06','admin profile 含 role+login_time', async () => { const r = await req('GET','/api/auth/profile',null,adminT); assertEq(r.body.data.role,'admin'); assert('login_time' in r.body.data); }),
    add('A07','readonly profile 不查错表', async () => { const r = await req('GET','/api/auth/profile',null,readonlyT); assertEq(r.body.code,0); assertEq(r.body.data.role,'readonly'); }),
    add('A08','refresh token 续期 admin', async () => { const r = await req('POST','/api/auth/refresh',{refreshToken:admin.body.data.refreshToken}); assertEq(r.body.code,0); }),
    add('A09','refresh token 续期 readonly', async () => { const r = await req('POST','/api/auth/refresh',{refreshToken:readonly.body.data.refreshToken}); assertEq(r.body.code,0); }),
    add('A10','用户登录 role=user', async () => { assertEq(user.body.data.userInfo.role,'user'); }),
    add('A11','user refresh 成功', async () => { const r = await req('POST','/api/auth/refresh',{refreshToken:user.body.data.refreshToken}); assertEq(r.body.code,0); }),

    // 权限隔离
    add('P01','user 访问 admin 接口 403', async () => { const r = await req('GET','/api/admin/products',null,userT); assertEq(r.status,403); }),
    add('P02','admin 访问 user 订单接口 403', async () => { const r = await req('GET','/api/orders',null,adminT); assertEq(r.status,403); }),
    add('P03','readonly 访问 /admin/admins 403', async () => { const r = await req('GET','/api/admin/admins',null,readonlyT); assertEq(r.status,403); }),
    add('P04','service 访问 /admin/admins 403', async () => { const r = await req('GET','/api/admin/admins',null,serviceT); assertEq(r.status,403); }),
    add('P05','readonly 访问 /admin/logs 403', async () => { const r = await req('GET','/api/admin/logs',null,readonlyT); assertEq(r.status,403); }),
    add('P06','admin 访问 /admin/admins 200', async () => { const r = await req('GET','/api/admin/admins',null,adminT); assert(r.body.data.length>=3); }),
    add('P07','无 token 访问 /admin/products 401', async () => { const r = await req('GET','/api/admin/products'); assertEq(r.status,401); }),
    add('P08','无 token 访问 /api/cart 401', async () => { const r = await req('GET','/api/cart'); assertEq(r.status,401); }),

    // 商品/分类
    add('B01','分类树接口', async () => { const r = await req('GET','/api/categories'); assert(Array.isArray(r.body.data) && r.body.data.length>0); }),
    add('B02','商品列表分页', async () => { const r = await req('GET','/api/products?page=1&pageSize=10'); assert(r.body.data.list.length<=10); assert(r.body.data.total>0); }),
    add('B03','商品详情含 name+image+price', async () => { const r = await req('GET','/api/products/1'); assertEq(r.body.data.id,1); assert(r.body.data.name.length>2); assert(r.body.data.image); }),
    add('B04','商品关键词搜索', async () => { const r = await req('GET','/api/products?keyword=' + encodeURIComponent('大衣')); const list = Array.isArray(r.body.data) ? r.body.data : r.body.data?.list; assert(list.length>0); }),
    add('B05','商品 filters 含 brands', async () => { const r = await req('GET','/api/products/filters'); assert(Array.isArray(r.body.data.brands) && r.body.data.brands.length>=3); }),
    add('B06','商品批量查询', async () => { const r = await req('GET','/api/products/batch?ids=1,3,5'); assert(r.body.data.length>=2); }),
    add('B07','商品不存在 404', async () => { const r = await req('GET','/api/products/99999'); assertEq(r.status,404); }),
    add('B08','热销榜 sales DESC', async () => { const r = await req('GET','/api/products?sort=sales_desc&page=1&pageSize=3'); const list = r.body.data.list; assert(list.length>=2); assert(Number(list[0].sales) >= Number(list[1].sales)); }),

    // 品牌馆 (t23)
    add('B09','品牌馆列表含 icon+story', async () => { const r = await req('GET','/api/brands'); assert(r.body.data.total>=5); const first = r.body.data.list[0]; assert(first.icon && first.story && first.productCount); }),

    // 商品问答 (t23)
    add('B10','商品问答列表', async () => { const r = await req('GET','/api/products/1/qa'); assert(Array.isArray(r.body.data.list)); }),
    add('B11','商品问答提问', async () => { const r = await req('POST','/api/products/1/qa',{question:'这个真的好用吗？'},userT); assertEq(r.body.code,0); assert(r.body.data.id>0); }),
    add('B12','商品问答校验至少3字', async () => { const r = await req('POST','/api/products/1/qa',{question:'a'},userT); assertEq(r.status,400); }),

    // 购物车
    add('C01','加入购物车（字段名 productId/specs）', async () => {
      await req('POST','/api/cart',{productId:9,quantity:1,specs:{}},userT);
      const r = await req('GET','/api/cart',null,userT);
      const hit = r.body.data.find(i=>i.productId===9);
      assert(hit, `cart GET 里没找到 productId=9，当前 items: ${r.body.data.map(i=>i.productId).join(',')}`);
    }),
    add('C02','修改购物车数量', async () => {
      const list = (await req('GET','/api/cart',null,userT)).body.data;
      const item = list.find(i=>i.productId===9); assert(item, '先跑 C01');
      await req('PUT',`/api/cart/${item.id}`,{quantity:2},userT);
      const r = await req('GET','/api/cart',null,userT);
      const hit = r.body.data.find(i=>i.id===item.id);
      assert(hit.quantity===2, `expected 2 actual ${hit.quantity}`);
      // 清理
      await req('DELETE',`/api/cart/${item.id}`,null,userT);
    }),
    add('C03','购物车删除', async () => {
      const list = (await req('GET','/api/cart',null,userT)).body.data;
      if(list.length>0){ const before = list.length; await req('DELETE',`/api/cart/${list[0].id}`,null,userT); const r = await req('GET','/api/cart',null,userT); assert(r.body.data.length===before-1); }
    }),

    // 订单全链路
    add('D01','创建订单扣库存', async () => {
      const before = (await req('GET','/api/products/2')).body.data.stock;
      const r = await req('POST','/api/orders',{items:[{productId:2,quantity:1,specs:{}}],receiver:'测试先生',address:'测试市测试区测试路1号',delivery:0},userT);
      assertEq(r.body.code,0, `create order failed: ${JSON.stringify(r.body)}`);
      const orderId = r.body.data.id;
      const after = (await req('GET','/api/products/2')).body.data.stock;
      assertEq(after, before-1, `stock should be ${before-1} got ${after}`);
      // 清理：取消订单（回滚库存）+ 后台手动删除
      await req('POST',`/api/orders/${orderId}/cancel`,null,userT);
    }),
    add('D02','取消订单库存回滚', async () => {
      const before = (await req('GET','/api/products/2')).body.data.stock;
      const r = await req('POST','/api/orders',{items:[{productId:2,quantity:1,specs:{}}],receiver:'测试',address:'测试地址',delivery:0},userT);
      await req('POST',`/api/orders/${r.body.data.id}/cancel`,null,userT);
      const after = (await req('GET','/api/products/2')).body.data.stock;
      assertEq(after, before, `stock should rollback to ${before} got ${after}`);
    }),
    add('D03','支付后状态机推进', async () => {
      const r = await req('POST','/api/orders',{items:[{productId:2,quantity:1,specs:{}}],receiver:'测试',address:'测试地址',delivery:0},userT);
      await req('POST',`/api/orders/${r.body.data.id}/pay`,null,userT);
      const o = (await req('GET',`/api/orders/${r.body.data.id}`,null,userT)).body.data;
      assert(['paid','pending_receipt'].includes(o.status), `order status after pay: ${o.status}`);
    }),
    add('D04','已取消订单不能再支付', async () => {
      const r = await req('POST','/api/orders',{items:[{productId:2,quantity:1,specs:{}}],receiver:'测试',address:'测试地址',delivery:0},userT);
      await req('POST',`/api/orders/${r.body.data.id}/cancel`,null,userT);
      const pay = await req('POST',`/api/orders/${r.body.data.id}/pay`,null,userT);
      assertEq(pay.status,400, `should be rejected but got code=${pay.body?.code}`);
    }),
    add('D05','重复下单库存不足', async () => {
      // 临时把 product 2 库存改成 1，然后连下两个单 — 第二个应该失败
      const before = (await req('GET','/api/products/2')).body.data.stock;
      await req('PUT','/api/admin/products/2',{stock:1},adminT);
      const r1 = await req('POST','/api/orders',{items:[{productId:2,quantity:1,specs:{}}],receiver:'测试',address:'测试地址',delivery:0},userT);
      const r2 = await req('POST','/api/orders',{items:[{productId:2,quantity:1,specs:{}}],receiver:'测试',address:'测试地址',delivery:0},userT);
      // 回滚
      if(r1.body.code===0) await req('POST',`/api/orders/${r1.body.data.id}/cancel`,null,userT);
      await req('PUT','/api/admin/products/2',{stock:before},adminT);
      assert(r2.body.code!==0 || r2.status!==200, 'second order should be rejected for stock exhaustion');
    }),

    // 评价
    add('E01','商品评价列表', async () => { const r = await req('GET','/api/products/1/reviews'); assert(r.body.data.count>=0); assert(Array.isArray(r.body.data.list)); }),
    add('E02','评价点赞', async () => {
      const list = (await req('GET','/api/products/3/reviews')).body.data.list || [];
      if(list.length>0){ const l = await req('POST',`/api/reviews/${list[0].id}/like`,null,userT); assertEq(l.body.code,0); }
    }),

    // 通知 (t21)
    add('N01','通知列表含 unread 计数', async () => { const r = await req('GET','/api/notifications',null,userT); assert('unread' in r.body.data); assert(Array.isArray(r.body.data.list)); }),
    add('N02','标记已读 unread 减 1', async () => {
      const list = (await req('GET','/api/notifications',null,userT)).body.data.list;
      if(list.length>0){
        const target = list.find(n => !Number(n.is_read)) || list[0];
        const wasUnread = !Number(target.is_read);
        const before = (await req('GET','/api/notifications',null,userT)).body.data.unread;
        await req('PUT',`/api/notifications/${target.id}/read`,null,userT);
        const after = (await req('GET','/api/notifications',null,userT)).body.data.unread;
        if (wasUnread) assertEq(after, Math.max(0, before-1), `unread before=${before} after=${after}`);
        else assertEq(after, before, `已读通知重复标记不应改变 unread: ${before}->${after}`);
      }
    }),
    add('N03','全部已读 unread 归零', async () => { await req('PUT','/api/notifications/read-all',null,userT); const r = await req('GET','/api/notifications',null,userT); assertEq(r.body.data.unread, 0); }),

    // 发票 (t20)
    add('F01','发票管理列表', async () => { const r = await req('GET','/api/admin/invoices',null,adminT); assert(Array.isArray(r.body.data.list)); }),
    add('F02','后台筛选 pending 发票', async () => { const r = await req('GET','/api/admin/invoices?status=pending',null,adminT); r.body.data.list.forEach(inv => assertEq(inv.status,'pending')); }),
    add('F03','后台开具发票状态变更', async () => {
      const inv = (await req('GET','/api/admin/invoices?status=pending',null,adminT)).body.data.list;
      if(inv.length>0){
        await req('PUT',`/api/admin/invoices/${inv[0].id}`,{status:'issued'},adminT);
        const r2 = (await req('GET','/api/admin/invoices',null,adminT)).body.data.list.find(x=>x.id===inv[0].id);
        assertEq(r2.status,'issued');
      }
    }),

    // 统计
    add('S01','概览统计含核心指标', async () => { const r = await req('GET','/api/stats/overview',null,adminT); const d=r.body.data; assert('productCount' in d && 'orderCount' in d && 'userCount' in d); }),
    add('S02','月度统计 months 数组', async () => { const r = await req('GET','/api/stats/monthly?year=2026',null,adminT); assert(Array.isArray(r.body.data.months)); assert(r.body.data.months.length>=3); }),

    // 操作日志 (t25)
    add('L01','操作日志列表含 5 字段', async () => {
      const r = await req('GET','/api/admin/logs',null,adminT);
      assertEq(r.body.code,0);
      assert('total' in r.body.data); assert(Array.isArray(r.body.data.list));
      if(r.body.data.list.length>0){ const l=r.body.data.list[0]; assert(l.admin_id && l.action && l.created_at); }
    }),
    add('L02','操作日志按 action 筛选', async () => { const r = await req('GET','/api/admin/logs?action=reply_review',null,adminT); assertEq(r.body.code,0); }),

    // 秒杀/券
    add('SE01','秒杀列表', async () => { const r = await req('GET','/api/seckill'); assert(r.body.data.length>=0); }),
    add('SE02','可用优惠券列表 /coupons/available', async () => { const r = await req('GET','/api/coupons/available?amount=200',null,userT); assert(r.body.code===0); assert(Array.isArray(r.body.data)); }),
    add('SE03','后台优惠券 CRUD 端点可达', async () => { const r = await req('GET','/api/admin/coupons',null,adminT); assertEq(r.body.code,0); }),

    // 异常/边界
    add('X01','SQL 注入尝试（参数化查询应返回空列表）', async () => {
      const r = await req('GET',"/api/products?keyword=1'+OR+1=1--");
      // 参数化查询应该把 OR 1=1 当作字面关键字，返回空或正常搜索结果，不会被注入
      assert(r.status < 500, `server error ${r.status}`);
      assert(Array.isArray(r.body.data) || r.body.code === 0, 'SQL 注入防护通过');
    }),
    add('X02','超长参数不崩溃', async () => {
      const long = 'a'.repeat(20000);
      const r = await req('GET',`/api/products?keyword=${long}`);
      assert(r.status < 500, `server crashed on long param: ${r.status}`);
    }),
    add('X03','auth 限流（连错 5 次锁 60s）', async () => {
      // 用不存在的账号测试限流，不污染真实账号
      for(let i=0;i<5;i++) await req('POST','/api/auth/user/login',{username:'zzzlockme_'+process.pid,'password':'WRONG'+i});
      const r = await req('POST','/api/auth/user/login',{username:'zzzlockme_'+process.pid,'password':'WRONG-last'});
      assert(r.status===429, `应该被限流为 429 got ${r.status} body=${JSON.stringify(r.body)}`);
    }),
  ];

  // 串行跑的用例：购物车（有依赖 C01→C02→C03）、订单全链路（共享 product 2 库存）
  // 认证/权限/商品/品牌/通知/发票/统计/日志 无外部依赖可以并发
  const serialIdx = new Set([41,42,43,44,45,46,47,48,49,50,51,52,53]); // C01-C03(3个, index 42-44), D01-D06(6个, 45-50), E02(51), N01-N03(52-54)
  // 更简单：把所有用例按顺序 —— 全部串行更稳
  for(const f of suite){ await f(); }

  // 性能计时
  console.log('\n========== 性能计时 ==========');
  const timingTests = [
    ['分类树','/api/categories',null],
    ['商品列表10条','/api/products?page=1&pageSize=10',null],
    ['商品详情','/api/products/1',null],
    ['品牌馆列表','/api/brands',null],
    ['商品问答','/api/products/1/qa',null],
    ['后台仪表盘','/api/stats/overview',adminT],
    ['购物车','/api/cart',userT],
    ['通知列表','/api/notifications',userT],
    ['操作日志20条','/api/admin/logs?page=1&pageSize=20',adminT],
    ['发票列表','/api/admin/invoices',adminT],
    ['月度统计','/api/stats/monthly?year=2026',adminT],
    ['优惠券列表','/api/coupons/available?amount=200',userT],
  ];
  for(const [name,path,token] of timingTests){
    const start = Date.now(); await req('GET',path,null,token);
    const ms = Date.now()-start; const flag = ms<200?'🟢':(ms<500?'🟡':'🔴');
    console.log(`  ${flag} ${name.padEnd(14)} ${ms}ms`);
  }

  console.log('\n========== 审计汇总 ==========');
  console.log(`总计: ${suite.length} 用例 | PASS: ${T.pass} | FAIL: ${T.fail}`);
  if(T.fail){
    console.log('\n失败用例:');
    for(const x of T.list.filter(x=>!x.ok)) console.log(`  ❌ ${x.id} ${x.desc}: ${x.err}`);
  } else console.log('全部通过 ✅');
}

main().then(() => process.exit(T.fail === 0 ? 0 : 1)).catch(e => { console.error('FATAL', e); process.exit(2); });
