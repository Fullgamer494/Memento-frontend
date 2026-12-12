const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const origin = process.env.UI_REVIEW_URL || 'http://localhost:5174';
const output = 'output/playwright';
fs.mkdirSync(output, { recursive: true });
const uid = '00000000-0000-4000-8000-000000000001';
const timestamp = '2026-12-12T10:00:00.000Z';
const user = { id: uid, email: 'demo@example.test', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: timestamp };
const jwt = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url') + '.' + Buffer.from(JSON.stringify({ sub: uid, exp: 4102444800 })).toString('base64url') + '.review';
const session = { access_token: jwt, refresh_token: 'review-only', expires_in: 36000000, expires_at: 4102444800, token_type: 'bearer', user };
let workspaces = ['Viaje a Oaxaca', 'Cumpleaños de Ana', 'La sobremesa', 'El fin de semana'].map((name, index) => ({ id: `00000000-0000-4000-8000-00000000001${index}`, name, description: 'Las fotos, las risas y todo lo que queremos volver a recordar.', tone: 'warm', status: 'ready', role: 'owner', settings: { mode: 'open' }, max_assets: 100, max_renders: 5, created_at: timestamp, updated_at: timestamp }));
workspaces.push({ ...workspaces[0], id: 'shared', name: 'El viaje del grupo', role: 'viewer' });
const requests = [];
let failDelete = false;
let holdDelete = false;
let releaseDelete;
let partialOutputs = false;
const deliverables = ['timeline', 'collage', 'video'].map((kind) => ({ id: kind, kind, version: 1, status: 'ready', url: null, size_bytes: null, created_at: timestamp, drive_backup_status: 'not_requested' }));

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    await context.addInitScript(({ session }) => localStorage.setItem('sb-memento-ui-auth-token', JSON.stringify(session)), { session });
    await context.route('https://memento-ui.supabase.co/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user }) }));
    await context.route('**/api/**', async route => {
      const req = route.request(), path = new URL(req.url()).pathname, method = req.method();
      requests.push({ path, method, authorization: req.headers().authorization });
      const send = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
      if (method === 'OPTIONS') return route.fulfill({ status: 204 });
      if (path === '/api/auth/me') return send({ profile: { id: uid, display_name: 'María López', avatar_url: null, preferences: {} }, email: user.email });
      if (path === '/api/workspaces') return send({ workspaces });
      if (/\/workspaces\/[^/]+$/.test(path)) {
        const id = path.split('/').at(-1), workspace = workspaces.find(w => w.id === id);
        if (!workspace) return send({ message: 'No existe este Memento.' }, 404);
        if (method === 'DELETE') {
          if (workspace.role !== 'owner') return send({ message: 'Solo el propietario puede eliminarlo.' }, 403);
          if (failDelete) return send({ message: 'No se pudo eliminar el Memento. Inténtalo otra vez.' }, 500);
          if (holdDelete) await new Promise(resolve => { releaseDelete = resolve; });
          workspaces = workspaces.filter(w => w.id !== id);
          return route.fulfill({ status: 204 });
        }
        return send({ workspace });
      }
      if (/\/assets$/.test(path)) return send({ assets: [] });
      if (/\/jobs$/.test(path)) return send({ jobs: [] });
      if (/\/story-plan$/.test(path)) return send({ plan: null });
      if (/\/drive$/.test(path)) return send({ configured: false, connected: false, backup: { total: 0, succeeded: 0, pending: 0, failed: 0 } });
      if (/\/deliverables$/.test(path)) return send({ deliverables: partialOutputs ? [deliverables[0], { ...deliverables[2], status: 'failed' }] : deliverables });
      if (/\/deliverables\/[^/]+$/.test(path)) { const item = deliverables.find(d => path.endsWith('/' + d.id)); return send({ deliverable: { ...item, downloadUrl: 'https://files.example.test/' + item.id, timelineData: item.kind === 'timeline' ? { title: 'Los días juntos', moments: [{ id: 'm1', title: 'La llegada', narration: 'Un capítulo del grupo.', mediaIds: [] }] } : null } }); }
      return send({ message: 'Unexpected review request: ' + path }, 404);
    });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', async dialog => { errors.push('Unexpected native dialog'); await dialog.dismiss(); });
    const shot = async name => { await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: `${output}/${name}.png`, fullPage: true }); };
    const overflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal overflow');
    const open = name => page.getByRole('button', { name: `Abrir ${name}`, exact: true }).click();
    const remove = name => page.getByRole('button', { name: `Eliminar ${name}`, exact: true }).click();
    const confirm = () => page.getByRole('dialog').getByRole('button', { name: 'Eliminar Memento', exact: true }).click();
    const home = () => page.getByRole('button', { name: 'Mis Mementos', exact: true }).click();
    await page.goto(origin);
    await page.getByRole('heading', { name: 'Creados por mí', exact: true }).waitFor();
    const owned = page.getByRole('region', { name: 'Creados por mí', exact: true });
    const shared = page.getByRole('region', { name: 'Compartidos conmigo', exact: true });
    assert.equal(await owned.getByRole('button', { name: /^Eliminar / }).count(), 4);
    assert.equal(await shared.getByRole('button', { name: /^Eliminar / }).count(), 0);
    assert.deepEqual(await owned.locator('article').evaluateAll(nodes => nodes.map(n => getComputedStyle(n).backgroundColor)), ['rgb(83, 179, 203)', 'rgb(249, 194, 46)', 'rgb(241, 89, 70)', 'rgb(224, 26, 79)']);
    for (const width of [1440, 768, 390, 320]) { await page.setViewportSize({ width, height: 1000 }); await overflow(); await shot(`management-dashboard-${width}`); }
    await remove('Viaje a Oaxaca'); await page.getByRole('dialog').waitFor(); await page.keyboard.press('Escape');
    assert.equal(requests.filter(r => r.method === 'DELETE').length, 0);
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Eliminar Viaje a Oaxaca');
    await remove('Viaje a Oaxaca'); await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    assert.equal(requests.filter(r => r.method === 'DELETE').length, 0);
    await open('Viaje a Oaxaca'); await page.getByRole('button', { name: 'Ver video', exact: true }).waitFor();
    assert.deepEqual(await page.locator('.functional-output-card').evaluateAll(nodes => nodes.map(n => getComputedStyle(n).backgroundColor)), ['rgb(83, 179, 203)', 'rgb(249, 194, 46)', 'rgb(241, 89, 70)']);
    for (const width of [1440, 768, 390, 320]) { await page.setViewportSize({ width, height: 1000 }); await overflow(); await shot(`management-outputs-${width}`); }
    for (const kind of ['timeline', 'collage', 'video']) { await page.getByRole('button', { name: `Ver ${kind}`, exact: true }).click(); await page.locator('#deliverable-preview').waitFor(); await page.waitForFunction(kind => document.querySelector('.functional-output-card[data-format=' + kind + '] .main-button')?.getAttribute('aria-expanded') === 'true', kind); await page.getByRole('button', { name: 'Cerrar vista previa', exact: true }).click(); }
    assert.ok(['timeline', 'collage', 'video'].every(kind => requests.some(r => r.path.endsWith('/deliverables/' + kind))));
    await home(); failDelete = true; await remove('Viaje a Oaxaca'); await confirm();
    await page.locator('.toast-card').filter({ hasText: 'No se pudo eliminar el Memento.' }).waitFor();
    assert.equal(await owned.locator('article').count(), 4);
    await shot('management-delete-error-320');
    failDelete = false; holdDelete = true; await remove('Viaje a Oaxaca'); await confirm();
    await page.locator('article[aria-busy=true]').waitFor();
    assert.equal(await owned.locator('article').count(), 4, 'Keep the card until the server confirms deletion');
    assert.equal(await owned.locator('.workspace-delete:not(:disabled)').count(), 0);
    await open('Cumpleaños de Ana'); await page.getByRole('button', { name: 'Ver video', exact: true }).waitFor();
    assert.ok(releaseDelete); releaseDelete(); holdDelete = false;
    await page.locator('.toast-card').filter({ hasText: '«Viaje a Oaxaca» se eliminó.' }).waitFor();
    await page.getByRole('heading', { name: 'Cumpleaños de Ana', exact: true }).waitFor();
    await home(); assert.equal(await page.getByRole('button', { name: 'Abrir Viaje a Oaxaca', exact: true }).count(), 0);
    await page.reload(); await page.getByRole('heading', { name: 'Creados por mí', exact: true }).waitFor();
    assert.equal(await owned.locator('article').count(), 3);
    await open('Cumpleaños de Ana'); await page.getByRole('button', { name: 'Ver video', exact: true }).waitFor(); await home();
    await remove('Cumpleaños de Ana'); await confirm(); await page.locator('.toast-card').filter({ hasText: '«Cumpleaños de Ana» se eliminó.' }).waitFor();
    await page.getByRole('button', { name: 'Espacio actual', exact: true }).click(); await page.locator('.functional-workspace-heading h1').filter({ hasText: 'La sobremesa' }).waitFor();
    await home(); partialOutputs = true; await open('La sobremesa'); await page.getByText('Necesita atención', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Ver collage', exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Ver video', exact: true }).count(), 0);
    await shot('management-outputs-partial-320'); partialOutputs = false;
    workspaces = [workspaces.find(w => w.name === 'El fin de semana')];
    await page.reload(); await page.getByRole('heading', { name: 'Creados por mí', exact: true }).waitFor();
    await remove('El fin de semana'); await shot('management-delete-confirm-320'); await confirm();
    await page.getByRole('heading', { name: 'Tu primera historia empieza aquí' }).waitFor();
    assert.ok(requests.filter(r => r.method === 'DELETE').every(r => r.authorization === 'Bearer ' + jwt));
    assert.deepEqual(errors, []);
    console.log('PASS: owner-only deletion, cancel/Escape/focus, error retention/retry, 204 before removal, pending/duplicate protection, navigation during deletion, selection cleanup, reload/empty state; saturated colors and output previews/states at 320/390/768/1440. HTTP intercepted.');
    await context.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
