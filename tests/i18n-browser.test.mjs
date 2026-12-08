import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync, readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../', import.meta.url));
const require=createRequire(root+'package.json');
const {chromium}=require('playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const context=await browser.newContext();
await context.route('**/*',async route=>{
 const url=new URL(route.request().url());
 if(url.hostname!=='tacit.test')return route.fulfill({status:200,body:'{}',contentType:'application/json'});
 const path=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
 if(path.endsWith('.js')&&!path.startsWith('/i18n/')&&path!=='/chrome.js')return route.fulfill({body:'',contentType:'text/javascript'});
 try {const body=readFileSync(root+'dapp'+path);await route.fulfill({body,contentType:path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':undefined});}
 catch {await route.fulfill({status:404,body:''});}
});
const page=await context.newPage();
const errors=[];
page.on('console',msg=>{if(msg.type()==='error'&&/Content Security Policy.*i18n|Refused.*i18n/.test(msg.text()))errors.push(msg.text());});
for(const width of [1280,390,320]){
 await page.setViewportSize({width,height:900});
 for(const path of ['/','/bridge/','/farm/','/btc/']){
  await page.goto('https://tacit.test'+path,{waitUntil:'domcontentloaded'});
  const toggle=page.locator('.i18n-toggle');
  await toggle.waitFor();
  const box=await toggle.boundingBox();
  assert.ok(box.x>=0&&box.x+box.width<=width,`${path} ${width}: toggle fits`);
  await toggle.click();await page.locator('[data-language="zh-Hant"]').click();
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hant');
  assert.ok(await page.locator('header.top').textContent().then(t=>t.includes('跨鏈橋')));
  await toggle.click();await page.locator('[data-language="zh-Hans"]').click();
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hans');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.lang==='zh-Hans');
  await toggle.click();await page.locator('[data-language="en"]').click();
  assert.ok(await page.locator('header.top').textContent().then(t=>t.includes('Bridge')));
  console.log('PASS',path,width,'EN/Hant/Hans, persistence, visible globe');
 }
}
await page.setViewportSize({width:1280,height:900});
const allPages=readdirSync(root+'dapp',{recursive:true}).map(p=>p.replaceAll('\\','/')).filter(p=>p.endsWith('.html')&&!p.startsWith('admin/'));
const failures=[];let checked=0;
for(const rel of allPages){
 const html=readFileSync(root+'dapp/'+rel,'utf8');
 if(!/<html\b/i.test(html)||/http-equiv=["']refresh["']/i.test(html))continue;
 try{
  await page.goto('https://tacit.test/'+rel,{waitUntil:'domcontentloaded'});
  await page.locator('.i18n-toggle').waitFor({timeout:5000});
  await page.locator('.i18n-toggle').click();
  await page.locator('[data-language="zh-Hant"]').click();
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hant');
  checked++;
 }catch(error){failures.push(rel+': '+error.message.split('\n')[0]);}
}
console.log('All-page locale/CSP smoke:',checked,'passed;',failures.length,'failed');
assert.deepEqual(failures,[]);
assert.deepEqual(errors,[]);
await browser.close();

