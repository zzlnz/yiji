import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
const OUT = fileURLToPath(new URL('../../artifacts/test-results', import.meta.url))
fs.mkdirSync(OUT, { recursive: true })
const r=await fetch('http://localhost:3000/api/auth/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'123456'})});const j=await r.json();const sess=j.data
if(!sess){console.log('admin login fail',JSON.stringify(j));process.exit(1)}
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:'new',args:['--no-sandbox','--hide-scrollbars']})
const p=await b.newPage();await p.setViewport({width:1440,height:900,deviceScaleFactor:1})
const errs=[];p.on('pageerror',e=>errs.push(e.message))
await p.evaluateOnNewDocument(s=>{localStorage.setItem('token',s.token);localStorage.setItem('userInfo',JSON.stringify(s.userInfo));localStorage.setItem('refreshToken',s.refreshToken)},sess)
await p.goto('http://localhost:5173/admin/products',{waitUntil:'networkidle0',timeout:60000});await new Promise(r=>setTimeout(r,2000))
await p.screenshot({path:`${OUT}/admin-products.png`})
console.log('URL:',p.url())
console.log('表格首行商品:',await p.evaluate(()=>{const rows=document.querySelectorAll('.el-table__row');return rows.length?rows[0].textContent.slice(0,80):'no rows'}))
console.log('errors:',errs.slice(0,3))
await b.close()
