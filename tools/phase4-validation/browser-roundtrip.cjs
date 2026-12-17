
const path = require('node:path');
const fs = require('node:fs');
const {chromium, expect} = require(path.resolve('node_modules/@playwright/test'));
const TARGET = 'http://127.0.0.1:4174';
(async()=> {
 const browser = await chromium.launch({headless:true});
 const context = await browser.newContext({viewport:{width:1440,height:900}});
 await context.route('**/*',r=>{
   const url = new URL(r.request().url());
   return ['127.0.0.1','localhost'].includes(url.hostname) ? r.continue() : r.abort();
 });
 const p = await context.newPage();
 const results=[];
 let fatal=null;
 try{
   await p.goto(TARGET+'/login');
   await p.fill('#login-email','admin@smarthome.test');
   await p.fill('#login-password','AdminPass123!');
   await p.click('button[type="submit"]');
   await expect(p.getByTestId('emulator-mode-banner')).toBeVisible({timeout:25000});
   await p.goto(TARGET+'/devices');
   for(const id of ['lamp-01','fan-01']){
     const card=p.getByTestId('device-card-'+id), on=card.getByRole('button',{name:/^(Bật|Turn ON)$/i}), off=card.getByRole('button',{name:/^(Tắt|Turn OFF)$/i});
     await expect(on).toBeEnabled({timeout:25000});
     for(let i=0;i<50;i++){
       const power=i%2===0?'ON':'OFF';
       const t0=await p.evaluate(()=>performance.now());
       try {
         const result=p.waitForResponse(r=> r.url().includes('/sendDeviceCommand') && r.request().method()==='POST',{timeout:12000});
         await (power==='ON'?on:off).click({timeout:12000});
         const response=await result;
         const data=await response.json();
         if(!response.ok() || !data.result?.data?.commandId) throw Error('Callable did not accept');
         await expect(power==='ON'?off:on).toBeEnabled({timeout:12000});
         await expect(card.locator('[data-status="SUCCESS"]')).toBeVisible({timeout:12000});
         results.push({id,power,ms:Math.round((await p.evaluate(()=>performance.now()))-t0),pass:true});
       }catch(e){results.push({id,power,pass:false,error:String(e).split('\n')[0]});throw e;}
     }
   }
 }catch(e){fatal=String(e).split('\n')[0]; console.error(fatal);}
 finally{await browser.close();}
 const times=results.filter(r=>r.pass).map(r=>r.ms).sort((a,b)=>a-b);
 const pct=(p)=>times.length?times[Math.ceil(times.length*p)-1]:null;
 const report={scope:'Browser UI to confirmed state and enabled next action; Windows Local Emulator + real Mosquitto + simulated ESP32 only',samples:results.length,passed:times.length,p50_ms:pct(.50),p95_ms:pct(.95),max_ms:pct(1),fatal,results};
 fs.writeFileSync(path.resolve('reports/phase-4/evidence/browser-roundtrip-metrics.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({...report,results:undefined}));
 process.exitCode=times.length===100 && report.p95_ms<=3000?0:1;
})().catch(e=>{console.error(String(e));process.exitCode=1});
