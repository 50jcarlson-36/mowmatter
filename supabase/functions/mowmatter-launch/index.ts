import { createClient } from 'npm:@supabase/supabase-js@2.102.0';
import { createLaunchHandler } from './handler.mjs';

const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const database = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } });
async function checked(query: any) {
  const result = await query;
  if (result.error) throw Error('Database operation failed');
  return result.data;
}
const repository = {
  async isOwner(user: string, company: string) {
    const member = await checked(database.from('mow_crew_members').select('role').eq('company_id', company).eq('user_id', user).maybeSingle());
    return member?.role === 'owner';
  },
  company: (company: string) => checked(database.from('mow_crew_companies').select('id,name,branding,business_zip').eq('id', company).single()),
  draft: (company: string) => checked(database.from('mow_launch_pages').select('slug,draft').eq('company_id', company).maybeSingle()),
  published: (slug: string) => checked(database.from('mow_launch_pages').select('company_id,status,published').eq('slug', slug).eq('status', 'published').maybeSingle()),
  saveDraft: (page: any) => checked(database.from('mow_launch_pages').upsert({ ...page, updated_at: new Date().toISOString() }, { onConflict: 'company_id' })),
  capture: (lead: any) => checked(database.from('mow_launch_interests').upsert(lead, { onConflict: 'company_id,submission_id', ignoreDuplicates: true })),
  leads: (company: string, offset: number) => checked(database.from('mow_launch_interests').select('id,name,email,zip,service_interest,created_at,marketing_consent').eq('company_id', company).order('created_at', { ascending: false }).order('id').range(offset, offset + 49)),
};
async function authenticate(request: Request) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const result = await database.auth.getUser(token);
  return result.error ? null : result.data.user;
}
async function rateLimit(request: Request, action: string) {
  const hour = new Date().toISOString().slice(0, 13);
  const globalBudget = await checked(database.rpc('mowmatter_rate_limit', { p_key: `launch:${action}:${hour}`, p_limit: action === 'page' ? 6000 : 600 }));
  if (!globalBudget) return false;
  const address = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret + address + hour));
  const hash = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, '0')).join('');
  return Boolean(await checked(database.rpc('mowmatter_rate_limit', { p_key: `launch:${action}:${hash}`, p_limit: action === 'page' ? 120 : 10 })));
}
// Public collection requires a separately reviewed release. Environment changes cannot publish pages.
Deno.serve(createLaunchHandler({ repository, authenticate, rateLimit, publicEnabled: false }));
