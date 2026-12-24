// Browser smoke test of the actual production Angular bundle, with HTTP and
// Stripe entirely mocked. All unmatched network requests are blocked.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../dist/lmc-ui/browser');
const ORIGIN = 'http://lmc-test.invalid';
const API_ORIGIN = 'https://lmc.louiiuol.dev';
const MIME = {
  '.html':'text/html', '.js':'application/javascript', '.mjs':'application/javascript',
  '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml',
  '.woff2':'font/woff2', '.woff':'font/woff', '.jpg':'image/jpeg', '.webp':'image/webp',
};
function pdfFixture() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((value,i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += (i+1)+' 0 obj\n'+value+'\nendobj\n';
  });
  const start = Buffer.byteLength(pdf);
  pdf += 'xref\n0 4\n0000000000 65535 f \n';
  pdf += offsets.slice(1).map(offset => String(offset).padStart(10,'0')+' 00000 n \n').join('');
  pdf += 'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
  return Buffer.from(pdf);
}
(async()=>{
  assert.ok(fs.existsSync(path.join(ROOT,'index.html')), 'Run npm run build first');
  const browser = await chromium.launch({
    headless:true,
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {}),
  });
  try {
    const context = await browser.newContext({ viewport:{width:1250,height:850}, serviceWorkers:'block' });
    await context.addCookies([{ name:'access_token',value:'synthetic-local-test-token',url:ORIGIN }]);
    await context.addInitScript(()=>localStorage.setItem('user',JSON.stringify({
      uuid:'test-only-user',email:'synthetic@example.test',currentLessonIndex:0,role:'USER',isActive:true,
    })));
    let full=false, checkout=false;
    const requests=[];
    const page=await context.newPage();
    await context.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.origin===ORIGIN) {
        const file=path.resolve(ROOT,'.'+(u.pathname==='/'?'/index.html':u.pathname));
        if(!file.startsWith(ROOT+'/')||!fs.existsSync(file)||fs.statSync(file).isDirectory())
          return route.fulfill({status:404,body:''});
        return route.fulfill({status:200,contentType:MIME[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
      }
      if(u.origin===API_ORIGIN && u.pathname.startsWith('/api/')) {
        const method=route.request().method();
        const p=u.pathname.slice(5);
        requests.push(method+' '+u.pathname);
        const headers={'access-control-allow-origin':'*'};
        if(method==='OPTIONS')return route.fulfill({status:204,headers:{...headers,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'}});
        if(p.includes('/files/'))return route.fulfill({status:200,contentType:'application/pdf',body:pdfFixture(),headers});
        let data;
        switch(p) {
          case 'access':
            data={enabled:true,testMode:true,freeLessons:3,priceCents:5000,accessMonths:12,currency:'eur',fullAccess:full,expiresAt:full?'2027-12-24T10:00:00Z':null};
            break;
          case 'courses':
            data=Array.from({length:26},(_,i)=>({uuid:'course-'+i,order:i,color:'#8ca6c0',script:true,phonemes:[]}));
            break;
          case 'access/checkout':
            data={url:'https://checkout.stripe.com/test-example'};
            break;
          case 'courses/currentLesson':
            data={currentLessonIndex:3};
            break;
          default:
            return route.fulfill({status:404,headers});
        }
        return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:200,data}),headers});
      }
      if(u.href==='https://checkout.stripe.com/test-example') {
        checkout=true;
        return route.fulfill({status:200,contentType:'text/html',body:'<p>Faux Stripe test</p>'});
      }
      return route.abort();
    });
    await page.goto(ORIGIN+'/#/app/dashboard');
    const locked=page.getByRole('button',{name:'Semaine 4, verrouillée',exact:true});
    await locked.waitFor({timeout:20000});
    await locked.click();
    await page.getByRole('heading',{name:'Débloquez La Méthode Claire'}).waitFor();
    assert.ok(!requests.some(r=>r.includes('/courses/4/files/')));
    assert.ok(!requests.some(r=>r==='PATCH /api/courses/currentLesson'));
    await page.getByText('Mode test · Aucun paiement réel').waitFor();
    await page.getByRole('button',{name:'Débloquer la méthode'}).click();
    await page.getByText('Faux Stripe test').waitFor();
    assert.equal(checkout,true);
    assert.ok(requests.includes('POST /api/access/checkout'));
    await page.goto(ORIGIN+'/#/app/dashboard?payment=success');
    await page.getByText('Paiement en cours de confirmation.').waitFor();
    // Return URL alone does not grant access. Only the server rights change.
    full=true;
    await page.getByText('Votre pass est actif.').waitFor({timeout:20000});
    const unlocked=page.getByRole('button',{name:'Semaine 4',exact:true});
    await unlocked.waitFor();
    const read=page.waitForRequest(req=>req.url().includes('/api/courses/4/files/script'));
    await unlocked.click();
    await read;
    assert.ok(requests.includes('PATCH /api/courses/currentLesson'));
    console.log('PASS : catalogue, semaine verrouillée, Checkout simulé, retour non autorisant et droits actualisés.');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exit(1);});
