import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const OUT = '/Users/zhanshuihua/Desktop/web期末大作业/report_work/backend_figures_work'
const r = await fetch('http://localhost:3000/api/auth/admin/login', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'123456'})})
const j = await r.json(); const sess = j.data
if (!sess) { console.log('login fail'); process.exit(1) }
const b = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:'new',args:['--no-sandbox','--hide-scrollbars']})
const p = await b.newPage()
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.evaluateOnNewDocument(s=>{localStorage.setItem('token',s.token);localStorage.setItem('userInfo',JSON.stringify(s.userInfo));localStorage.setItem('refreshToken',s.refreshToken)},sess)
await p.goto('http://localhost:5173/admin/dashboard',{waitUntil:'networkidle0',timeout:60000})
await new Promise(r=>setTimeout(r,3500))
console.log('url',p.url())
console.log('text',(await p.$eval('.dashboard',el=>el.innerText)).slice(0,800))
await p.addStyleTag({content: '.music-toggle{display:none!important}'})
await p.screenshot({path:`${OUT}/mobile-dashboard-new-viewport.png`})
await p.screenshot({path:`${OUT}/mobile-dashboard-new-full.png`,fullPage:true})
for (const [name,sel] of Object.entries({head:'.page-head',ops:'.ops-row',kpi:'.kpi-grid',account:'.account-card'})) {
  const el=await p.$(sel); if(!el){console.log('missing',name);continue}
  await el.screenshot({path:`${OUT}/mobile-new-${name}.png`}); console.log('shot',name)
}
await b.close()
