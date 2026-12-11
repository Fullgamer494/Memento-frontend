const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.UI_REVIEW_URL || 'http://localhost:5174';
const output = path.resolve('output/playwright');
fs.mkdirSync(output, { recursive: true });
const uid = '00000000-0000-4000-8000-000000000001';
const wid = '00000000-0000-4000-8000-000000000002';
const sharedId = '00000000-0000-4000-8000-000000000003';
const timestamp = '2026-12-12T10:00:00.000Z';
const base = { description: 'Fotos, voces y días compartidos para volver a vivir juntos.', tone: 'warm', status: 'collecting', settings: { mode: 'open' }, created_at: timestamp, updated_at: timestamp, max_assets: 100, max_renders: 5 };
const initialWorkspaces = [{ ...base, id: wid, name: 'Viaje en familia', role: 'owner' }, { ...base, id: sharedId, name: 'La celebración del grupo', role: 'contributor', settings: { mode: 'live' } }];
const user = { id: uid, email: 'demo@example.test', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: timestamp };
const jwt = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' + Buffer.from(JSON.stringify({ sub: uid, exp: 4102444800 })).toString('base64url') + '.ui-review';
const session = { access_token: jwt, refresh_token: 'review-only', expires_in: 36000000, expires_at: 4102444800, token_type: 'bearer', user };
const requests = [];
let workspaces = structuredClone(initialWorkspaces);
let role = 'owner';
let failList = false;
let delayList = false;
let plan = null;
let jobs = [];
let assets = [{ id: 'a1', workspace_id: wid, uploaded_by: uid, kind: 'note', mime_type: 'text/plain', original_name: null, size_bytes: 0, status: 'ready', captured_at: null, context_note: 'Una anécdota que queremos recordar.', created_at: timestamp }];
async function install(context, authenticated) {
  if (authenticated) await context.addInitScript(({session}) => localStorage.setItem('sb-memento-ui-auth-token', JSON.stringify(session)), { session });
  await context.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname, method = req.method();
    requests.push({ method, path: p, body: req.postDataJSON() });
    const send = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (method === 'OPTIONS') return route.fulfill({status:204});
    if (p === '/api/auth/me') return send({ profile: { id: uid, display_name: 'María López', avatar_url: null, preferences: {} }, email: user.email });
    if (p === '/api/workspaces' && method === 'GET') {
      if (delayList) await new Promise(r => setTimeout(r, 1200));
      if (failList) return send({ message: 'No se pudieron cargar tus espacios.', error: 'test' }, 503);
      return send({ workspaces });
    }
    if (p === '/api/workspaces' && method === 'POST') {
      const body = req.postDataJSON(); const workspace = { ...base, ...body, id: 'created', role: 'owner' }; workspaces.push(workspace); return send({ workspace }, 201);
    }
    if (/\/assets\/notes$/.test(p)) return send({ asset: { ...assets[0], id: 'new', context_note: req.postDataJSON().text } });
    if (/\/assets\/a1$/.test(p) && method === 'DELETE') { assets = []; return send({}); }
    if (/\/assets\/a1$/.test(p) && method === 'PATCH') { assets[0].context_note = req.postDataJSON().contextNote; return send({ asset: assets[0] }); }
    if (/\/assets$/.test(p)) return send({ assets: role === 'viewer' ? [] : assets });
    if (/\/jobs$/.test(p)) return send({ jobs });
    if (/\/events$/.test(p)) return send({ events: [] });
    if (/\/story-plan\/approve$/.test(p)) { plan.status = 'approved'; return send({ planVersion: 1, job: {id:'job1',status:'queued'} }); }
    if (/\/story-plan$/.test(p)) {
      if (method === 'PATCH') { plan = { ...plan, ...req.postDataJSON() }; return send({ plan }); }
      return send({ plan });
    }
    if (/\/deliverables$/.test(p)) return send({ deliverables: [{ id:'d1',kind:'video',version:1,status:'ready',url:null,created_at:timestamp }] });
    if (/\/deliverables\/d1$/.test(p)) return send({ deliverable:{ id:'d1',kind:'video',version:1,status:'ready',url:null } });
    if (/\/members$/.test(p)) return send({ members:[{userId:uid,role:'owner',displayName:'María López'}] });
    if (/\/invitations$/.test(p)) return send({ invitations: [] });
    if (/\/drive$/.test(p)) return send({configured:false,connected:false,backup:{total:0,succeeded:0,pending:0,failed:0}});
    if (/\/workspaces\/[^/]+$/.test(p)) return send({ workspace: { ...(workspaces.find(w=>w.id===p.split('/').at(-1)) || workspaces[0]), role } });
    return send({ message:'Unexpected mock request: '+p },404);
  });
  await context.route('https://memento-ui.supabase.co/**', route => route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({user})}));
}
async function overflow(page) { assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal overflow'); }
async function shot(page, name) { await page.screenshot({path:path.join(output,name+'.png'),fullPage:true}); }
(async()=>{
  const browser=await chromium.launch({headless:true});
  const errors=[];
  try {
    const publicContext=await browser.newContext({viewport:{width:1440,height:1000}});
    await install(publicContext,false);
    const p=await publicContext.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(origin); await p.getByRole('heading',{name:/Tus recuerdos/}).waitFor(); await shot(p,'landing-1440'); await overflow(p);
    await p.getByRole('button',{name:'Entrar',exact:true}).click();
    await p.getByLabel('Correo electrónico').fill('demo@example.test'); await shot(p,'auth-1440');
    await p.setViewportSize({width:390,height:844}); await shot(p,'auth-390'); await overflow(p);
    await publicContext.close();

    const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
    await install(context,true);
    const page=await context.newPage(); page.on('pageerror',e=>errors.push(e.message)); page.on('dialog',async dialog=>{errors.push('Unexpected native dialog: '+dialog.type());await dialog.dismiss()});
    await page.goto(origin);
    await page.getByRole('heading',{name:'Creados por mí',exact:true}).waitFor();
    assert.equal(await page.getByRole('region',{name:'Creados por mí',exact:true}).getByRole('button').count(),1);
    assert.equal(await page.getByRole('region',{name:'Compartidos conmigo',exact:true}).getByRole('button').count(),1);
    for(const width of [1440,768,390]) { await page.setViewportSize({width,height:1000}); await shot(page,'dashboard-'+width); await overflow(page); }
    const avatar=await page.getByRole('button',{name:'Abrir perfil'}).boundingBox(); assert.ok(Math.abs(avatar.width-avatar.height)<1,'Circular avatar');
    const [plus,plusIcon]=await Promise.all([page.locator('.memory-stack-add').boundingBox(),page.locator('.memory-stack-add svg').boundingBox()]);assert.ok(Math.abs(plus.x+plus.width/2-plusIcon.x-plusIcon.width/2)<1&&Math.abs(plus.y+plus.height/2-plusIcon.y-plusIcon.height/2)<1,'Centered cross');
    await page.getByRole('button',{name:/Viaje en familia/}).click();
    await page.getByRole('tab',{name:/Recuerdos/}).waitFor();
    await page.getByRole('heading',{name:'Nota del grupo',exact:true}).waitFor();
    await shot(page,'workspace-390'); await overflow(page);
    await page.getByRole('button',{name:'Quitar',exact:true}).click();await page.getByRole('dialog').getByRole('heading',{name:'¿Quitar este recuerdo?'}).waitFor();await shot(page,'confirm-delete-390');await page.getByRole('button',{name:'Cancelar',exact:true}).click();assert.equal(requests.filter(r=>r.method==='DELETE').length,0);
    await page.getByRole('button',{name:'Editar contexto',exact:true}).click();
    await page.getByRole('dialog').waitFor();
    await shot(page,'context-dialog-390');
    assert.ok(await page.evaluate(()=>document.querySelector('dialog').contains(document.activeElement)));
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Editar contexto');
    await page.getByRole('tab',{name:/Recuerdos/}).focus(); await page.keyboard.press('ArrowRight');
    assert.equal(await page.getByRole('tab',{name:'Revisión',exact:true}).getAttribute('aria-selected'),'true');
    await page.getByRole('tab',{name:'Historia final',exact:true}).click();
    await page.getByRole('button',{name:'Ver video',exact:true}).click();
    assert.ok(requests.some(r=>r.path.endsWith('/deliverables/d1')));
    await shot(page,'outputs-390');
    await page.getByRole('tab',{name:'Proceso',exact:true}).click(); await shot(page,'process-390');
    await page.getByRole('button',{name:'Invitar al grupo',exact:true}).click();
    await page.getByRole('dialog').waitFor(); await page.getByLabel('Correo (opcional)',{exact:true}).fill('correo-invalido');await page.getByRole('button',{name:'Crear enlace de invitación',exact:true}).click();assert.equal(await page.getByLabel('Correo (opcional)',{exact:true}).getAttribute('aria-invalid'),'true');await page.getByRole('dialog').locator('.toast-card').waitFor();await shot(page,'invite-validation-390');await page.getByRole('dialog').locator('.toast-card button').click();await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Crear Memento',exact:true}).click();
    await page.getByRole('heading',{name:'Nuevo Memento',exact:true}).waitFor(); await shot(page,'create-390'); await overflow(page);
    await page.getByRole('button',{name:/Evento en vivo/}).click(); await shot(page,'create-live-390'); await overflow(page);
    await page.setViewportSize({width:1440,height:1000}); await shot(page,'create-live-1440');
    await page.getByLabel('Nombre del evento o viaje').fill('Validar evento');await page.getByLabel('Abre aportes').fill('2026-12-15T10:00');await page.getByLabel('Cierra aportes').fill('2026-12-14T10:00');await page.getByLabel('Límite de fotos por persona').fill('21');await page.getByRole('button',{name:'Crear Memento',exact:true}).last().click();assert.equal(requests.filter(r=>r.method==='POST'&&r.path==='/api/workspaces').length,0);assert.equal(await page.getByLabel('Cierra aportes').getAttribute('aria-invalid'),'true');assert.equal(await page.getByLabel('Límite de fotos por persona').getAttribute('aria-invalid'),'true');
    await page.getByRole('button',{name:'Mi perfil',exact:true}).click(); await shot(page,'profile-1440');
    await page.getByLabel('URL de imagen de perfil (opcional)').fill('javascript:invalid');await page.getByRole('button',{name:'Guardar perfil'}).click();assert.equal(await page.getByLabel('URL de imagen de perfil (opcional)').getAttribute('aria-invalid'),'true');assert.equal(requests.filter(r=>r.method==='PATCH'&&r.path==='/api/auth/me').length,0);
    await page.getByRole('button',{name:'Mis Mementos',exact:true}).click();
    plan={version:1,status:'draft',title:'Los días juntos',moments:[{id:'m1',title:'Un primer momento',narration:'Una historia de nuestro grupo.',mediaIds:['a1'],excluded:false},{id:'m2',title:'Un segundo momento',narration:'Lo que queremos guardar.',mediaIds:[],excluded:false}]};
    await page.reload(); await page.getByRole('button',{name:/Viaje en familia/}).click(); await page.getByRole('tab',{name:'Revisión',exact:true}).click();
    await page.getByLabel('Título',{exact:true}).first().waitFor();
    await shot(page,'curation-1440'); await page.setViewportSize({width:390,height:844}); await shot(page,'curation-390'); await overflow(page);
    await page.getByLabel('Título',{exact:true}).first().fill('Un título revisado');
    await page.getByRole('button',{name:'Guardar revisión',exact:true}).click();
    assert.equal(plan.moments[0].title,'Un título revisado');
    await page.getByRole('button',{name:'Aprobar y generar',exact:true}).click();
    await page.waitForFunction(() => document.querySelector('#tab-activity')?.getAttribute('aria-selected') === 'true');
    assert.equal(plan.status,'approved');

    // Exercise list error/retry, empty, loading and viewer privacy without a live server.
    plan=null; workspaces=[]; await page.reload(); await page.getByRole('heading',{name:'Tu primera historia empieza aquí'}).waitFor(); await shot(page,'empty-390');
    failList=true; await page.reload(); await page.getByRole('button',{name:'Volver a intentar',exact:true}).waitFor(); await shot(page,'error-390');
    failList=false; workspaces=structuredClone(initialWorkspaces); await page.getByRole('button',{name:'Volver a intentar',exact:true}).click(); await page.getByRole('heading',{name:'Creados por mí',exact:true}).waitFor();
    role='viewer'; workspaces[0].role='viewer'; await page.reload(); await page.getByRole('button',{name:/Viaje en familia/}).click(); await page.getByRole('tab',{name:'Historia final',exact:true}).waitFor();
    assert.equal(await page.getByRole('tab',{name:'Revisión',exact:true}).count(),0);
    assert.equal(await page.getByRole('tab',{name:'Proceso',exact:true}).count(),0);
    assert.equal(await page.getByRole('button',{name:'Invitar al grupo',exact:true}).count(),0);
    await shot(page,'viewer-390');
    role='owner'; workspaces=structuredClone(initialWorkspaces); delayList=true;
    await page.reload(); await page.getByRole('status').filter({hasText:'Cargando tus Mementos'}).waitFor(); await shot(page,'loading-390');
    delayList=false; await page.getByRole('heading',{name:'Creados por mí',exact:true}).waitFor();
    await page.getByRole('button',{name:'Crear Memento',exact:true}).click();
    await page.getByLabel('Nombre del evento o viaje').fill('Un nuevo recuerdo');
    await page.getByRole('button',{name:'Crear Memento',exact:true}).last().click();
    await page.getByRole('heading',{name:'Un nuevo recuerdo',exact:true}).waitFor();
    const creation=requests.findLast(r=>r.method==='POST'&&r.path==='/api/workspaces');
    assert.equal(creation.body.settings.mode,'open');
    assert.equal(creation.body.settings.showDates,false);
    assert.equal(creation.body.settings.showLocations,false);
    role='contributor'; await page.reload(); await page.getByRole('button',{name:/La celebración del grupo/}).click();
    await page.getByRole('tab',{name:/Recuerdos/}).waitFor();
    const captures=page.locator('input[type=file]');
    assert.ok(await captures.count() > 0);
    for (const capture of await captures.all()) {
      assert.equal(await capture.getAttribute('capture'),'environment');
      const types=(await capture.getAttribute('accept')).split(',');
      assert.ok(types.every(type=>type.trim().startsWith('image/')));
    }
    assert.equal(await page.getByRole('tab',{name:'Revisión',exact:true}).count(),0);
    assert.equal(await page.getByRole('button',{name:'Cerrar aportes y analizar',exact:true}).count(),0);
    await shot(page,'live-contributor-390');
    role='owner'; jobs=[{id:'review-analysis',workspace_id:wid,stage:'analysis',status:'running',progress:40,error:null,created_at:timestamp,updated_at:timestamp}];await page.reload();await page.getByRole('button',{name:/Viaje en familia/}).click();await page.locator('.functional-job-banner').waitFor();jobs[0]={...jobs[0],status:'succeeded',progress:100};await page.locator('.toast-card').filter({hasText:'El análisis de recuerdos terminó.'}).waitFor();assert.equal(await page.locator('.toast-card').filter({hasText:'El análisis de recuerdos terminó.'}).count(),1);await page.reload();await page.getByRole('button',{name:/Viaje en familia/}).click();await page.getByRole('heading',{name:'Nota del grupo',exact:true}).waitFor();assert.equal(await page.locator('.toast-card').filter({hasText:'El análisis de recuerdos terminó.'}).count(),0);
    await page.getByRole('button',{name:'Quitar',exact:true}).click();await page.getByRole('button',{name:'Quitar recuerdo',exact:true}).click();await page.getByRole('heading',{name:'Todavía no hay recuerdos'}).waitFor();assert.equal(requests.filter(r=>r.method==='DELETE').length,1);await page.locator('.toast-card').filter({hasText:'Recuerdo eliminado.'}).waitFor();await shot(page,'toast-success-390');
    assert.deepEqual(errors,[]);
    const broken=await page.locator('img').evaluateAll(images=>images.filter(i=>!i.complete||i.naturalWidth===0).map(i=>i.src));
    assert.deepEqual(broken,[]);
    console.log('UI review passed: responsive, role grouping, dialogs/focus/Escape, tab keyboard, deliverable, curation save/approval, empty/error/retry and viewer privacy. Screenshots: '+output);
    await context.close();
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});

