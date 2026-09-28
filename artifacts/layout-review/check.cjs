const { chromium } = require('@playwright/test');
const fs = require('fs');
(async () => {
 const browser = await chromium.launch({ channel:'msedge',headless:true });
 const results=[]; const errors=[];
 for (const width of [1366,1024,768,390]) {
  for (const route of ['clients/create','clients/sample','clients','receivables/create','employees/create','work-orders/create','tenders/create','fund-request/create','organizations/create','payments/create']) {
   const page = await browser.newPage({ viewport: { width, height:768 } });
   page.on('pageerror', e=>errors.push({route,error:e.message}));
   await page.goto('file:///D:/gaar-production/artifacts/layout-review/index.html#/'+route);
   await page.getByRole('navigation',{name:'Page navigation',exact:true}).waitFor();
   await page.waitForTimeout(200);
   const metric=await page.evaluate(()=>({viewport:innerWidth,body:document.documentElement.scrollWidth,content:document.querySelector('#page-scroll-container').clientWidth,scroll:document.querySelector('#page-scroll-container').scrollWidth, crashed:document.body.innerText.includes('Something went wrong')}));
   results.push({width,route,...metric});
   if ((width===1366 || width===390) && ['clients/create','clients','receivables/create'].includes(route)) await page.screenshot({path:'artifacts/layout-review/'+route.replaceAll('/','-')+'-'+width+'.png',fullPage:true});
   await page.close();
  }
 }
 fs.writeFileSync('artifacts/layout-review/results.json',JSON.stringify({results,errors},null,2));
 console.log(JSON.stringify({cases:results.length,issues:results.filter(x=>x.body>x.viewport+1||x.scroll>x.content+1||x.crashed),errors}));
 await browser.close();
})();
