import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.runtime/test-results/test-results.json')
const API = process.env.API_BASE || 'http://localhost:3030'
const results=[]
const req=async(method,path,body,token)=>{
  const h={'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token
  const r=await fetch(API+path,{method,headers:h,body:body?JSON.stringify(body):undefined})
  let j;try{j=await r.json()}catch{j={}}
  return {status:r.status,j}
}
const login=async(u,p,kind)=>{const {j}=await req('POST',`/api/auth/${kind}/login`,{username:u,password:p});return j.data}
const rec=(id,name,pass,detail)=>{results.push({id,name,pass,detail});console.log(`${pass?'PASS':'FAIL'} ${id} ${name} — ${detail}`)}
const run=async(id,name,fn)=>{try{const d=await fn();rec(id,name,true,d)}catch(e){rec(id,name,false,e.message)}}
const assert=(c,m)=>{if(!c)throw new Error(m)}

const usr=await login('test','123456','user'); const UT=usr?.token
const adm=await login('admin','123456','admin'); const AT=adm?.token

// ===== 前台 =====
await run('F01','首页轮播加载',async()=>{const {j}=await req('GET','/api/banners');assert(j.code===0&&j.data.length>=3,'banners<3');return `${j.data.length} 张轮播`})
await run('F02','分类树(7一级+21二级)',async()=>{const {j}=await req('GET','/api/categories');const top=j.data.length;const sub=j.data.reduce((s,c)=>s+(c.children?.length||0),0);assert(top===7&&sub===21,`top=${top} sub=${sub}`);return `${top} 一级 / ${sub} 二级`})
await run('F03','商品列表分页',async()=>{const {j}=await req('GET','/api/products?pageSize=10&page=1');const n=j.data.list?.length||j.data.length;assert(n===10,`n=${n}`);return `本页 ${n} 条`})
await run('F04','价格区间筛选(300-600)',async()=>{const {j}=await req('GET','/api/products?priceMin=300&priceMax=600&pageSize=50');const list=j.data.list||j.data;assert(list.length>0&&list.every(p=>p.price>=300&&p.price<=600),'越界');return `${list.length} 件均在 ¥300-600`})
await run('F05','商品详情SKU规格',async()=>{const {j}=await req('GET','/api/products/1');const g=j.data.specGroups?.map(x=>x.name).join('/');const n=j.data.skus?.length;assert(g==='颜色/尺码'&&n>=9,`g=${g} n=${n}`);return `规格 ${g}，${n} SKU`})
await run('F06','SKU库存差异(缺货置灰依据)',async()=>{const {j}=await req('GET','/api/products/1');const stocks=j.data.skus.map(s=>Number(s.stock));const zero=stocks.filter(s=>s===0).length;assert(new Set(stocks).size>1,'库存无差异');return `库存范围 ${Math.min(...stocks)}-${Math.max(...stocks)}，缺货SKU ${zero}`})
await run('F07','买家登录',async()=>{assert(UT,'无token');return `test 登录成功，role=${usr.userInfo.role}`})
await run('F08','加入购物车',async()=>{const {j}=await req('POST','/api/cart',{productId:9,quantity:1,skuId:0},UT);assert(j.code===0,JSON.stringify(j).slice(0,60));return '加购成功'})
await run('F09','购物车列表与小计',async()=>{const {j}=await req('GET','/api/cart',null,UT);const list=j.data.list||j.data;assert(Array.isArray(list)&&list.length>0,'空车');return `${list.length} 条目`})
await run('F10','提交订单金额一致',async()=>{const {j}=await req('POST','/api/orders',{receiver:'王女士',address:'广东省东莞市大学路1号',fromCart:false,items:[{productId:9,quantity:2,skuId:0}]},UT);assert(j.code===0,'下单失败:'+JSON.stringify(j).slice(0,60));const oid=j.data.id||j.data.orderId;const {j:d}=await req('GET',`/api/orders/${oid}`,null,UT);const o=d.data;const sum=(o.items||[]).reduce((s,it)=>s+it.price*it.quantity,0);assert(Math.abs(Number(o.total_amount)-sum)<0.01,`总额${o.total_amount}≠明细${sum}`);return `订单#${oid} 总额¥${o.total_amount}=明细¥${sum}`})
await run('F11','商品评价加载',async()=>{const {j}=await req('GET','/api/products/1/reviews');assert(j.code===0,'失败');return `${j.data.count??j.data.list?.length??0} 条评价`})
await run('F12','关键词搜索(大衣)',async()=>{const {j}=await req('GET','/api/products?keyword='+encodeURIComponent('大衣')+'&pageSize=50');const list=j.data.list||j.data;assert(list.length>0&&list.every(p=>p.name.includes('大衣')),'不匹配');return `${list.length} 件含"大衣"`})
await run('F13','收货地址列表',async()=>{const {j}=await req('GET','/api/addresses',null,UT);assert(j.code===0,'失败');const n=(j.data.list||j.data).length;return `${n} 个地址`})
await run('F14','优惠券中心',async()=>{const {j}=await req('GET','/api/coupons/center',null,UT);assert(j.code===0,'失败');return `${(j.data.list||j.data).length} 张可领`})

// ===== 后台 =====
await run('B01','管理员登录',async()=>{assert(AT,'无token');return `admin 登录，role=${adm.userInfo.role}`})
await run('B02','仪表盘概览',async()=>{const {j}=await req('GET','/api/stats/overview',null,AT);const d=j.data;assert(d.productCount===40&&d.categoryCount===28,`商品${d.productCount} 分类${d.categoryCount}`);return `商品${d.productCount} 分类${d.categoryCount} 订单${d.orderCount} 访问${d.visitCount}`})
await run('B03','商品管理列表',async()=>{const {j}=await req('GET','/api/admin/products?pageSize=10',null,AT);const total=j.data.total;assert(total===40,`total=${total}`);return `共 ${total} 商品`})
let newPid=null
await run('B04','新增商品',async()=>{const {j}=await req('POST','/api/admin/products',{name:'测试羊绒围巾 · 驼色',categoryId:701,price:299,stock:50,brand:'OBJET',description:'测试用'},AT);assert(j.code===0,'失败:'+JSON.stringify(j).slice(0,60));newPid=j.data.id;return `新增商品#${newPid}`})
await run('B05','编辑商品改价',async()=>{assert(newPid,'无前置');const {j}=await req('PUT',`/api/admin/products/${newPid}`,{name:'测试羊绒围巾 · 驼色',categoryId:701,price:359,stock:60},AT);assert(j.code===0,'失败');const {j:d}=await req('GET',`/api/admin/products/${newPid}`,null,AT);assert(Number(d.data.price)===359,`价=${d.data.price}`);return `价格改为 ¥${d.data.price}，库存 ${d.data.stock}`})
await run('B06','商品上下架',async()=>{assert(newPid,'无前置');const {j}=await req('POST','/api/admin/products/batch',{ids:[newPid],action:'offSale'},AT);assert(j.code===0,'失败:'+JSON.stringify(j).slice(0,50));return '批量下架成功'})
await run('B07','分类管理树',async()=>{const {j}=await req('GET','/api/admin/categories',null,AT);const flat=j.data.list||j.data;const n=Array.isArray(flat)?flat.length:0;assert(n>=28,`n=${n}`);return `${n} 个分类节点`})
await run('B08','订单管理列表',async()=>{const {j}=await req('GET','/api/admin/orders?pageSize=10',null,AT);assert(j.code===0&&j.data.total>0,'空');return `共 ${j.data.total} 订单`})
await run('B09','订单详情',async()=>{const {j:l}=await req('GET','/api/admin/orders?page=1&pageSize=1',null,AT);const id=l.data.list?.[0]?.id;assert(id,'无订单可查');const {j}=await req('GET',`/api/admin/orders/${id}`,null,AT);assert(j.code===0,'失败');return `订单#${id} 状态${j.data.status} 总额¥${j.data.total_amount}`})
await run('B10','优惠券管理',async()=>{const {j}=await req('GET','/api/admin/coupons',null,AT);assert(j.code===0,'失败');return `${j.data.total??(j.data.list||j.data).length} 张券`})
await run('B11','用户管理',async()=>{const {j}=await req('GET','/api/admin/users',null,AT);const list=j.data.list||j.data;assert(list.some(u=>u.username==='test'),'无test');return `${j.data.total??list.length} 用户，含 test`})
await run('B12','评价审核列表',async()=>{const {j}=await req('GET','/api/admin/reviews',null,AT);assert(j.code===0,'失败');return `${j.data.total??(j.data.list||j.data).length} 条评价`})
await run('B13','只读角色权限拦截',async()=>{const ro=await login('readonly','123456','admin');const {status,j}=await req('POST','/api/admin/products',{name:'越权测试',categoryId:701,price:1},ro.token);assert(status===403||j.code===403,`未拦截 status=${status} code=${j.code}`);return `readonly 新增商品被拒(${status||j.code})`})
await run('B14','删除测试商品(清理)',async()=>{assert(newPid,'无前置');const {j}=await req('DELETE',`/api/admin/products/${newPid}`,null,AT);assert(j.code===0,'失败');return `已删除#${newPid}`})

const pass=results.filter(r=>r.pass).length
console.log(`\n总计 ${results.length} 用例，通过 ${pass}，失败 ${results.length-pass}`)
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
