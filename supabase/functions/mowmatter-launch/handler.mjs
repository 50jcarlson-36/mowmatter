import { draftFor, interestFrom, validSlug, validUUID } from './model.mjs';

export function createLaunchHandler({ repository, authenticate, rateLimit, publicEnabled = false }) {
  const origins = new Set(['https://office.mowmatter.com', 'https://mowmatter-office.onrender.com', 'https://mowmatter.com', 'https://www.mowmatter.com']);
  const ownerOrigins = new Set(['https://office.mowmatter.com', 'https://mowmatter-office.onrender.com']);
  return async request => {
    const origin = request.headers.get('origin') || '';
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Vary': 'Origin', 'Access-Control-Allow-Origin': origins.has(origin) ? origin : '', 'Access-Control-Allow-Headers': 'authorization,apikey,content-type', 'Access-Control-Allow-Methods': 'POST,OPTIONS' };
    const respond = (status, value) => new Response(JSON.stringify(value), { status, headers });
    if (!origins.has(origin)) return respond(403, { error: 'Origin not allowed.' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return respond(405, { error: 'Use POST.' });
    try {
      const raw = await request.text();
      if (raw.length > 8192) return respond(413, { error: 'Request too large.' });
      let body;
      try { body = JSON.parse(raw); } catch { return respond(400, { error: 'Invalid request.' }); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return respond(400, { error: 'Invalid request.' });
      if (['page', 'interest'].includes(body.action)) {
        if (!publicEnabled || !validSlug(body.slug)) return respond(404, { error: 'This page is not available.' });
        if (!await rateLimit(request, body.action)) return respond(429, { error: 'Please try again later.' });
        const page = await repository.published(body.slug);
        if (!page?.published || page.status !== 'published') return respond(404, { error: 'This page is not available.' });
        if (body.action === 'page') return respond(200, { page: page.published });
        let lead;
        try { lead = interestFrom({ ...body, privacy_signal: body.privacy_signal === true || request.headers.get('sec-gpc') === '1' }); }
        catch (error) { return respond(400, { error: error.message }); }
        await repository.capture({ ...lead, company_id: page.company_id });
        return respond(200, { ok: true });
      }
      if (!['get', 'save', 'leads'].includes(body.action)) return respond(400, { error: 'Unknown action.' });
      if (!ownerOrigins.has(origin)) return respond(403, { error: 'Use your Office workspace.' });
      const user = await authenticate(request);
      if (!user?.id || !user.email_confirmed_at) return respond(401, { error: 'Sign in with a verified email.' });
      if (!validUUID(body.company_id) || !await repository.isOwner(user.id, body.company_id)) return respond(403, { error: 'Business owner access required.' });
      if (body.action === 'leads') {
        const offset = Number.isInteger(body.offset) && body.offset >= 0 && body.offset <= 10000 ? body.offset : 0;
        const leads = await repository.leads(body.company_id, offset);
        return respond(200, { leads, offset, next_offset: leads.length === 50 ? offset + 50 : null });
      }
      const company = await repository.company(body.company_id);
      const existing = await repository.draft(body.company_id);
      if (body.action === 'get') return respond(200, { company_id: company.id, slug: existing?.slug || `business-${company.id}`, status: 'draft', draft: draftFor(company, existing?.draft), public_enabled: false });
      let draft;
      try { draft = draftFor(company, body.draft); }
      catch (error) { return respond(400, { error: error.message }); }
      await repository.saveDraft({ company_id: company.id, slug: existing?.slug || `business-${company.id}`, draft });
      return respond(200, { ok: true, draft, status: 'draft', public_enabled: false });
    } catch {
      return respond(503, { error: 'Launch pages are temporarily unavailable. Please try again.' });
    }
  };
}
