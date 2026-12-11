import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { createLaunchHandler } from '../supabase/functions/mowmatter-launch/handler.mjs';
import { draftFor, interestFrom, noticeVersion } from '../supabase/functions/mowmatter-launch/model.mjs';
import { launchTheme } from '../web/dist/launch-view.mjs';
import { renderLaunch } from '../web/dist/launch-view.mjs';
import { lookupLocation, imageRegion, basePath, validPath, stateNames } from '../supabase/functions/mowmatter-launch/location.mjs';

const companyId = '11111111-1111-4111-8111-111111111111';
const otherId = '22222222-2222-4222-8222-222222222222';
const submissionId = '33333333-3333-4333-8333-333333333333';
const company = { id: companyId, name: 'Kelley’s Lawn Care', branding: { primary: '#174d36', accent: '#c4f500', address: 'Private address', phone: 'private', email: 'private@example.invalid' } };
const interest = { action: 'interest', slug: 'kelleys-lawn-care', submission_id: submissionId, name: 'Homeowner', email: 'home@example.invalid', zip: '43119', service_interest: 'Lawn care in spring', contact_consent: true, marketing_consent: false, notice_version: noticeVersion, elapsed_ms: 3000 };
function setup(options = {}) {
  const captures = [], saves = [], leadReads = [];
  const repository = {
    isOwner: async (user, company) => user === 'owner' && company === companyId,
    company: async () => company,
    draft: async () => null,
    published: async slug => slug === 'kelleys-lawn-care' ? { company_id: companyId, status: 'published', published: draftFor(company) } : null,
    capture: async lead => captures.push(lead),
    saveDraft: async page => saves.push(page),
    leads: async (company, offset) => { leadReads.push({ company, offset }); return []; },
    ...options.repository,
  };
  const handler = createLaunchHandler({ repository, authenticate: async request => request.headers.get('authorization') === 'Bearer owner' ? { id: 'owner', email_confirmed_at: 'confirmed' } : request.headers.get('authorization') === 'Bearer crew' ? { id: 'crew', email_confirmed_at: 'confirmed' } : null, rateLimit: async () => true, ...options, repository });
  const call = (body, token = '', origin = 'https://office.mowmatter.com') => handler(new Request('https://edge.invalid', { method: 'POST', headers: { origin, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }));
  return { call, captures, saves, leadReads };
}
test('every company receives the same draft defaults without inventing radius or timing', () => {
  const first = draftFor(company), second = draftFor({ ...company, id: otherId, name: 'Another business', business_zip: '12345' });
  assert.equal(first.radius_miles, null); assert.equal(first.launch_month, ''); assert.equal(first.business_zip, '');
  assert.equal(second.business_name, 'Another business'); assert.equal(second.business_zip, '12345');
  assert.equal(second.radius_miles, null); assert(!JSON.stringify(first).includes('Private address')); assert(!JSON.stringify(first).includes('private@example'));
});
test('draft validation rejects invalid coverage and never accepts arbitrary branding markup', () => {
  for (const radius of [-1, 0, 101, 'unknown']) assert.throws(() => draftFor(company, { radius_miles: radius }));
  assert.throws(() => draftFor(company, { business_zip: '431190' }));
  assert.throws(() => draftFor(company, { launch_month: '2027-15' }));
  const draft = draftFor({ ...company, branding: { primary: 'red;display:none', logo_url: 'https://tracking.invalid/logo' } });
  assert.equal(draft.primary, '#174d36'); assert.equal(draft.logo_url, '');
});
test('anonymous, crew, and another company cannot read drafts, save drafts, or read leads', async () => {
  const state = setup();
  for (const action of ['get', 'save', 'leads']) {
    assert.equal((await state.call({ action, company_id: companyId })).status, 401);
    assert.equal((await state.call({ action, company_id: companyId }, 'crew')).status, 403);
    assert.equal((await state.call({ action, company_id: otherId }, 'owner')).status, 403);
  }
  assert.equal(state.saves.length, 0); assert.equal(state.leadReads.length, 0);
});
test('owner saves cannot publish, alter tenant, or overwrite the published snapshot', async () => {
  const state = setup();
  const response = await state.call({ action: 'save', company_id: companyId, status: 'published', published: { injected: true }, draft: { company_id: otherId, radius_miles: '', area_label: 'Galloway, Ohio' } }, 'owner');
  assert.equal(response.status, 200); assert.equal(state.saves[0].company_id, companyId);
  assert.equal(state.saves[0].draft.radius_miles, null); assert.equal(state.saves[0].status, undefined); assert.equal(state.saves[0].published, undefined);
  assert.equal((await state.call({ action: 'publish', company_id: companyId }, 'owner')).status, 400);
});
test('all public reading and capture are disabled by default', async () => {
  const state = setup();
  assert.equal((await state.call({ action: 'page', slug: 'kelleys-lawn-care' }, '', 'https://mowmatter.com')).status, 404);
  assert.equal((await state.call(interest, '', 'https://mowmatter.com')).status, 404);
  assert.equal(state.captures.length, 0);
});
test('even with the public gate on, unpublished drafts remain inaccessible', async () => {
  const state = setup({ publicEnabled: true, repository: { published: async () => ({ company_id: companyId, status: 'draft', draft: draftFor(company) }) } });
  assert.equal((await state.call(interest, '', 'https://mowmatter.com')).status, 404);
  assert.equal(state.captures.length, 0);
});
test('public capture resolves the tenant from the published slug and ignores forged ownership', async () => {
  const state = setup({ publicEnabled: true });
  assert.equal((await state.call({ ...interest, company_id: otherId, owner_id: 'attacker' }, '', 'https://mowmatter.com')).status, 200);
  assert.equal(state.captures[0].company_id, companyId); assert.equal(state.captures[0].owner_id, undefined);
  assert.equal(state.captures[0].marketing_consent, false);
});
test('required contact permission, notice, spam checks and field limits fail closed', async () => {
  const state = setup({ publicEnabled: true });
  for (const override of [{ contact_consent: false }, { notice_version: 'old' }, { website: 'bot' }, { elapsed_ms: 100 }, { zip: '431190' }, { name: 'x'.repeat(81) }, { service_interest: '' }, { email: 'bad' }]) assert.equal((await state.call({ ...interest, ...override }, '', 'https://mowmatter.com')).status, 400);
  assert.equal(state.captures.length, 0);
  assert.equal(interestFrom({ ...interest, marketing_consent: true, privacy_signal: true }).marketing_consent, false);
});
test('rate exhaustion, database outages and unrelated origins cannot capture leads', async () => {
  const limited = setup({ publicEnabled: true, rateLimit: async () => false });
  assert.equal((await limited.call(interest, '', 'https://mowmatter.com')).status, 429);
  assert.equal(limited.captures.length, 0);
  assert.equal((await limited.call(interest, '', 'https://unrelated.invalid')).status, 403);
  const failed = setup({ publicEnabled: true, repository: { capture: async () => { throw Error('secret_table sql error'); } } });
  const response = await failed.call(interest, '', 'https://mowmatter.com');
  assert.equal(response.status, 503); assert(!await response.text().then(value => value.includes('secret_table')));
});
test('owner lead pagination stays company scoped and bounds invalid offsets', async () => {
  const state = setup();
  await state.call({ action: 'leads', company_id: companyId, offset: -50 }, 'owner');
  assert.deepEqual(state.leadReads, [{ company: companyId, offset: 0 }]);
});
test('preview is inert, accessible and safely escapes business content', async () => {
  const dom = new JSDOM('<div id="page"></div>', { url: 'http://localhost' });
  globalThis.document = dom.window.document;
  let submissions = 0;
  renderLaunch(document.getElementById('page'), { ...draftFor(company), business_name: '<img src=x onerror=alert(1)>', headline: '<script>unsafe</script>' }, { preview: true, submit: async () => submissions++ });
  assert.equal(document.querySelectorAll('script').length, 0); assert.equal(document.querySelectorAll('img[onerror]').length, 0);
  assert.equal(document.querySelector('button').disabled, true);
  document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
  await Promise.resolve(); assert.equal(submissions, 0);
  assert.equal(document.querySelector('[name=marketing_consent]').checked, false);
  assert.match(document.body.textContent, /Service radius to be confirmed/);
  assert.match(document.body.textContent, /start dates are still being finalized/);
  assert.equal(document.querySelectorAll('[name=address]').length, 0);
  dom.window.close(); delete globalThis.document;
});
test('schema prevents direct client access and makes retries idempotent within each business', () => {
  const schema = readFileSync(new URL('../supabase/launch/schema.sql', import.meta.url), 'utf8');
  assert.match(schema, /mow_launch_pages enable row level security/);
  assert.match(schema, /mow_launch_interests enable row level security/);
  assert.match(schema, /from public, anon, authenticated/);
  assert.match(schema, /unique \(company_id, submission_id\)/);
});
test('company colors theme the entire page while MowMatter endorsement remains fixed', () => {
  const dom = new JSDOM('<div id="page"></div>'); globalThis.document = dom.window.document;
  const target = document.getElementById('page');
  const blue = { ...draftFor(company), primary: '#164d66', accent: '#8fe3d2' };
  renderLaunch(target, blue, { preview: true });
  assert.equal(target.style.getPropertyValue('--launch-primary'), '#164d66');
  assert.equal(target.style.getPropertyValue('--launch-accent'), '#8fe3d2');
  assert.equal(target.querySelector('.yard-art svg g').getAttribute('fill'), '#164d66');
  assert.equal(target.querySelectorAll('.mow-platform-bar').length, 1);
  assert.match(target.querySelector('.mow-powered-badge').textContent, /Powered by MowMatter/);
  assert.equal(target.querySelector('.mow-footer-brand a').getAttribute('aria-label'), 'Powered by MowMatter');
  const surface = target.style.getPropertyValue('--launch-surface');
  renderLaunch(target, { ...blue, primary: '#743d2b' }, { preview: true });
  assert.notEqual(target.style.getPropertyValue('--launch-surface'), surface);
  assert.equal(target.querySelectorAll('.mow-platform-bar').length, 1);
  assert.equal(launchTheme({ primary: 'red;display:none', accent: 'url(https://example.com)' }).primary, '#174d36');
  assert.equal(launchTheme({ accent: '#fff' }).accent, '#c4f500');
  dom.window.close(); delete globalThis.document;
});
test('Galloway imagery uses confirmed ZIP and never becomes a claimed customer job', () => {
  const dom = new JSDOM('<div id="page"></div>'); globalThis.document = dom.window.document;
  const target = document.getElementById('page');
  renderLaunch(target, { ...draftFor(company), business_zip: '43119' }, { preview: true });
  assert.match(target.querySelector('.regional-hero-photo').src, /galloway-spring-lawn-v1.jpg$/);
  assert.match(target.querySelector('.regional-detail-photo').textContent, /AI-generated representative scene; not a completed job/);
  assert.equal(target.querySelector('button').disabled, true);
  renderLaunch(target, { ...draftFor(company), business_zip: '90210' }, { preview: true });
  assert.equal(target.querySelector('.regional-hero-photo'), null);
  assert.ok(target.querySelector('.yard-art svg'));
  dom.window.close(); delete globalThis.document;
});
test('every supported state and territory maps to a fixed regional pack', async () => {
  const allowed = new Set(['temperate','southeast','southwest','northwest','coastal-west','mountain-plains','tropical']);
  for (const state of Object.keys(stateNames)) assert(allowed.has(imageRegion({state,latitude:35,longitude:-95})));
  assert.equal(imageRegion({state:'AZ'}),'southwest'); assert.equal(imageRegion({state:'HI'}),'tropical');
  const location = await lookupLocation('43119');
  assert.equal(basePath(company, location),'/ohio/galloway/kelleys-lawn-care');
  assert(validPath(basePath(company, location)));
  assert(!validPath('/ohio/galloway/../../private'));
  assert.equal(await lookupLocation('bad'),null);
  assert.equal(await lookupLocation('85001',async()=>{throw Error('offline')}),null);
  assert.equal(await lookupLocation('85001',async()=>({ok:true,json:async()=>({'country abbreviation':'CA','post code':'85001',places:[]})})),null);
});
test('only an explicitly confirming owner can publish the saved reviewed snapshot', async () => {
  const published=[];
  const location=await lookupLocation('43119');
  const state=setup({publicEnabled:true,repository:{
    draft:async()=>({slug:'existing',draft:{business_zip:'43119',headline:'Saved headline'},status:'draft'}),
    allocatePath:async()=>'/ohio/galloway/kelleys-lawn-care',
    publish:async(company,snapshot)=>published.push({company,snapshot}),
  }});
  for(const token of ['', 'crew']) assert.notEqual((await state.call({action:'publish',company_id:companyId,confirmed:true},token)).status,200);
  assert.equal((await state.call({action:'publish',company_id:otherId,confirmed:true},'owner')).status,403);
  assert.equal((await state.call({action:'publish',company_id:companyId},'owner')).status,400);
  assert.equal(published.length,0);
  const response=await state.call({action:'publish',company_id:companyId,confirmed:true,draft:{headline:'Unsaved injected headline'}},'owner');
  assert.equal(response.status,200); assert.equal(published.length,1);
  assert.equal(published[0].company,companyId); assert.equal(published[0].snapshot.headline,'Saved headline');
  assert.deepEqual(published[0].snapshot.location,location);
  assert.equal(published[0].snapshot.public_path,'/ohio/galloway/kelleys-lawn-care');
  assert(!JSON.stringify(published).includes('Private address'));
});
test('unresolved locations cannot publish and owners can take their own page offline', async () => {
  const offline=[];
  const state=setup({publicEnabled:true,repository:{unpublish:async company=>offline.push(company)}});
  assert.equal((await state.call({action:'publish',company_id:companyId,confirmed:true},'owner')).status,400);
  assert.equal((await state.call({action:'unpublish',company_id:otherId},'owner')).status,403);
  assert.equal((await state.call({action:'unpublish',company_id:companyId},'owner')).status,200);
  assert.deepEqual(offline,[companyId]);
});
test('privacy deletion remains scoped to a verified owner and business', async () => {
  const deleted=[];const state=setup({repository:{deleteLead:async(company,lead)=>deleted.push({company,lead})}});
  assert.equal((await state.call({action:'delete_lead',company_id:companyId,lead_id:submissionId},'crew')).status,403);
  assert.equal((await state.call({action:'delete_lead',company_id:otherId,lead_id:submissionId},'owner')).status,403);
  assert.equal((await state.call({action:'delete_lead',company_id:companyId,lead_id:submissionId},'owner')).status,200);
  assert.deepEqual(deleted,[{company:companyId,lead:submissionId}]);
});
