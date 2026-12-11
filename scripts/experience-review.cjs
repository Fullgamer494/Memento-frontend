const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
fs.mkdirSync('output/playwright',{recursive:true});
(async()=>{const browser=await chromium.launch({headless:true});try{
const p=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',async d=>{errors.push('Native dialog: '+d.type());await d.dismiss()});
await p.goto(process.env.UI_REVIEW_URL || 'http://localhost:5174');await p.locator('.photo-playground').waitFor();
await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(900);
assert.equal(await p.locator('.hero-photo img').evaluateAll(imgs=>imgs.filter(i=>i.complete&&i.naturalWidth>0).length),3);
for(let y=0;y<await p.evaluate(()=>document.body.scrollHeight);y+=700){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(160)}
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(700);await p.screenshot({path:'output/playwright/experience-landing-1440.png',fullPage:true});
await p.evaluate(()=>scrollTo(0,400));await p.waitForTimeout(120);assert.notEqual(await p.locator('main').evaluate(el=>el.style.getPropertyValue('--parallax')),'0px');
await p.getByRole('button',{name:'Volver a armar el ejemplo'}).click();assert.equal(await p.locator('.collage-photo').first().evaluate(el=>getComputedStyle(el).animationName),'collage-arrive');
await p.getByLabel('Ajustes de sonido').click();const sound=p.getByRole('checkbox',{name:'Sonidos de interfaz'});assert.equal(await sound.isChecked(),false);
await sound.check();await p.locator('#sound-volume').fill('0');await p.reload();await p.getByLabel('Ajustes de sonido').click();assert.equal(await sound.isChecked(),true);assert.equal(await p.locator('#sound-volume').inputValue(),'0');await p.locator('#sound-volume').fill('0.2');await p.getByLabel('Ajustes de sonido').click();
await p.evaluate(async()=>{const url=performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('@foleyjs_react.js'));window.reviewFoley=await import(url);window.reviewCues=[];window.reviewFoley.on('play',e=>window.reviewCues.push(e.name))});await p.getByRole('button',{name:'Volver a armar el ejemplo'}).click();assert.deepEqual(await p.evaluate(()=>window.reviewCues),['tap']);
await p.getByRole('button',{name:'Reproducir video de ejemplo'}).click();await p.waitForFunction(()=>{const v=document.querySelector('video');return v&&!v.paused&&v.readyState>=2},{timeout:20000});
assert.equal(await p.locator('video').evaluate(v=>v.videoWidth),1280);assert.equal(await p.evaluate(()=>window.reviewFoley.get().duck),0);const count=await p.evaluate(()=>window.reviewCues.length);await p.getByRole('button',{name:'Volver a armar el ejemplo'}).click();assert.equal(await p.evaluate(()=>window.reviewCues.length),count);await p.locator('video').evaluate(v=>v.pause());await p.waitForFunction(()=>window.reviewFoley.get().duck===1);await p.getByLabel('Ajustes de sonido').click();await sound.uncheck();assert.equal(await p.evaluate(()=>window.reviewFoley.get().muted),true);await p.getByLabel('Ajustes de sonido').click();await p.getByRole('button',{name:'Volver a armar el ejemplo'}).click();assert.equal(await p.evaluate(()=>window.reviewCues.length),count);
await p.emulateMedia({reducedMotion:'reduce'});await p.evaluate(()=>scrollTo(0,100));await p.waitForTimeout(100);
assert.equal(await p.locator('main').evaluate(el=>el.style.getPropertyValue('--parallax')),'0px');assert.equal(await p.locator('.hero-photo').first().evaluate(el=>getComputedStyle(el).animationName),'none');
await p.emulateMedia({reducedMotion:'no-preference'});
for(const width of [768,390,320]){await p.setViewportSize({width,height:1000});for(let y=0;y<await p.evaluate(()=>document.body.scrollHeight);y+=750){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(60)}await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(650);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow at '+width);await p.screenshot({path:'output/playwright/experience-landing-'+width+'.png',fullPage:true})}
assert.deepEqual(errors,[]);console.log('PASS: local photos/video playback, collage replay, parallax, reduced motion, sound opt-in/persistence/zero volume, responsive landing 320/390/768/1440; no page errors.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

