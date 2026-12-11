import { renderLaunch } from './launch-view.mjs';
const target = document.getElementById('launch');
const parameters = new URLSearchParams(location.search);
const slug = parameters.get('business');
const review = parameters.get('review');
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const endpoint = 'https://pzymmsfjgspvzbivzvkx.supabase.co/functions/v1/mowmatter-launch';
async function request(body) {
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'This page is unavailable.');
  return result;
}
try {
  if (local && ['kelley', 'example'].includes(review)) {
    const page = review === 'kelley' ? { business_name: 'Kelley’s Lawn Care', area_label: 'Galloway, Ohio · 43119', business_zip: '43119', primary: '#174d36', accent: '#c4f500' } : { business_name: 'Your Lawn Care Business', area_label: '', primary: '#174d36' };
    renderLaunch(target, { ...page, headline: 'A fresh start for your yard this spring.', introduction: 'Tell us what your yard needs. We’re gathering local interest as we prepare our spring schedule.', radius_miles: null, launch_month: '' }, { preview: true });
  } else {
    if (!slug || !/^[a-z0-9][a-z0-9-]{2,79}$/.test(slug)) throw Error('This spring page is not available.');
    const result = await request({ action: 'page', slug });
    document.title = `${result.page.business_name} — Spring interest`;
    renderLaunch(target, result.page, { submit: values => request({ ...values, action: 'interest', slug }) });
  }
} catch (error) {
  target.replaceChildren();
  const message = document.createElement('main');
  message.style.cssText = 'padding:60px;max-width:700px;margin:auto';
  const heading = document.createElement('h1');
  heading.textContent = 'This spring page is not available.';
  const detail = document.createElement('p');
  detail.textContent = error.message;
  message.append(heading, detail);
  target.append(message);
}
