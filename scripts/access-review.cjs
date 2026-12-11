const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const output='output/playwright/';require('node:fs').mkdirSync(output,{recursive:true});
(async()=>{const b=await chromium.launch({headless:true});try{
const p=await b.newPage(); const errors=[]; const calls=[];
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/auth/v1/**',r=>{
 const url=new URL(r.request().url());calls.push({path:url.pathname,body:r.request().postDataJSON()});
 if(url.pathname.endsWith('/token'))return r.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'invalid_grant',error_description:'No se pudo iniciar sesión. Revisa tu correo y contraseña.'})});
 if(url.pathname.endsWith('/signup'))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({user:{id:'review',email:'demo@example.test'},session:null})});
 if(url.pathname.endsWith('/otp'))return r.fulfill({status:200,contentType:'application/json',body:'{}'});
 return r.fulfill({status:200,contentType:'application/json',body:'{}'});
});
const overflow=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
for(const w of [1440,768,390,320]){
 await p.setViewportSize({width:w,height:1000});await p.goto(process.env.UI_REVIEW_URL || 'http://localhost:5173');await p.getByRole('heading',{name:/Tus recuerdos/}).waitFor();await overflow();await p.screenshot({path:output+'public-landing-'+w+'.png',fullPage:true});
 await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.getByRole('heading',{name:'Entra a tu espacio.'}).waitFor();await overflow();await p.screenshot({path:output+'public-login-'+w+'.png',fullPage:true});
 const inputs=await p.locator('.access-form input').evaluateAll(els=>els.map(el=>({x:el.getBoundingClientRect().left,w:el.getBoundingClientRect().width})));
 const button=await p.locator('.access-form .main-button').boundingBox();
 assert.ok(inputs.every(i=>Math.abs(i.x-inputs[0].x)<1 && Math.abs(i.w-inputs[0].w)<1 && Math.abs(i.w-button.width)<1),'Form alignment');
 await p.locator('.access-mode').getByRole('button',{name:'Crear cuenta',exact:true}).click();await p.getByLabel('Nombre',{exact:true}).waitFor();await overflow();await p.screenshot({path:output+'public-register-'+w+'.png',fullPage:true});
}
await p.getByLabel('Nombre',{exact:true}).fill('María López');await p.getByLabel('Correo electrónico',{exact:true}).fill('demo@example.test');await p.getByLabel('Contraseña',{exact:true}).fill('test-password-123');
await p.getByLabel('Confirmar contraseña',{exact:true}).fill('different-password');await p.locator('.access-form').getByRole('button',{name:'Crear cuenta',exact:true}).click();await p.getByText('Las contraseñas no coinciden.',{exact:true}).waitFor();assert.equal(calls.filter(c=>c.path.endsWith('/signup')).length,0);await p.getByLabel('Confirmar contraseña',{exact:true}).fill('test-password-123');await p.locator('.access-form').getByRole('button',{name:'Crear cuenta',exact:true}).click();await p.getByRole('heading',{name:'Revisa tu correo.'}).waitFor();await p.screenshot({path:output+'public-register-confirmation-320.png',fullPage:true});
assert.ok(calls.some(c=>c.path.endsWith('/signup')&&c.body.email==='demo@example.test'));
await p.getByRole('button',{name:'Volver al acceso',exact:true}).click();await p.locator('.access-mode').getByRole('button',{name:'Iniciar sesión',exact:true}).click();
await p.locator('.access-form').getByRole('button',{name:'Iniciar sesión',exact:true}).click();await p.locator('.access-error').waitFor();await p.screenshot({path:output+'public-login-error-320.png',fullPage:true});
await p.getByRole('button',{name:'Recibir un enlace de acceso por correo',exact:true}).click();await p.getByRole('heading',{name:'Revisa tu correo.'}).waitFor();
assert.ok(calls.some(c=>c.path.endsWith('/otp')));assert.deepEqual(errors,[]);assert.equal(await p.locator('vite-error-overlay').count(),0);
console.log('PASS: landing, login, register at 320/390/768/1440; aligned fields/buttons; signup confirmation, login error, magic link; no overflow or page errors. Auth requests intercepted.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
