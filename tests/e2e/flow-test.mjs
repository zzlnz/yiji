import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
const OUT = fileURLToPath(new URL('../../.runtime/test-results', import.meta.url))
fs.mkdirSync(OUT, { recursive: true })
const API = process.env.API_BASE || 'http://localhost:3030'
const WEB = process.env.WEB_BASE || 'http://localhost:6100'
const CHROME_PATH = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
async function login(u,p){const r=await fetch(API+'/api/auth/user/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:u,password:p})});return (await r.json()).data}
const sess=await login('test','123456')
const b=await puppeteer.launch({executablePath:CHROME_PATH,headless:'new',args:['--no-sandbox','--hide-scrollbars']})
const p=await b.newPage(); await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
const errs=[]; p.on('pageerror',e=>errs.push(e.message))
await p.evaluateOnNewDocument(s=>{localStorage.setItem('token',s.token);localStorage.setItem('userInfo',JSON.stringify(s.userInfo));localStorage.setItem('refreshToken',s.refreshToken)},sess)
const clickText=async(sel,txt)=>{const els=await p.$$(sel);for(const el of els){const t=await el.evaluate(e=>e.textContent.trim());if(t.includes(txt)){await el.click();return true}}return false}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
// 1 详情页选色选码加购
await p.goto(`${WEB}/product/1`,{waitUntil:'networkidle0',timeout:60000}); await wait(1500)
await clickText('.van-action-bar-button','加入购物车'); await wait(800)
await clickText('.spec-tag','米白'); await wait(300)
await clickText('.spec-tag','M'); await wait(300)
await p.screenshot({path:`${OUT}/flow-1-sku.png`});
await clickText('.sku-actions .van-button','加入购物车'); await wait(1200)
console.log('加购 toast:', await p.evaluate(()=>document.querySelector('.van-toast')?.textContent||'none'))
// 2 购物车
await p.goto(`${WEB}/cart`,{waitUntil:'networkidle0',timeout:60000}); await wait(1500)
await p.screenshot({path:`${OUT}/flow-2-cart.png`})
const cartCount=await p.evaluate(()=>document.querySelectorAll('.cart-item').length)
console.log('购物车条目:',cartCount)
// 勾选商品
const cb=await p.$('.cart-item .van-checkbox'); if(cb) await cb.click(); await wait(600)
console.log('结算按钮:',await p.evaluate(()=>{const b=document.querySelector('.cart-bar__submit');return b?.textContent+' disabled='+b?.disabled}))
await clickText('.cart-bar__submit','去结算'); await wait(2000)
console.log('结算后 URL:', p.url())
await p.screenshot({path:`${OUT}/flow-3-checkout.png`})
// 3 提交订单
const submitOk=await clickText('.checkout-submit-bar .van-submit-bar__button','提交订单')||await clickText('.summary-submit','提交订单')
await wait(2500)
console.log('提交后 URL:', p.url(), 'toast:', await p.evaluate(()=>document.querySelector('.van-toast')?.textContent||'none'))
await p.screenshot({path:`${OUT}/flow-4-result.png`})
console.log('errors:',errs.slice(0,4))
await b.close()
