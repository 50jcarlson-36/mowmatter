import { renderLaunch } from './launch-view.mjs';
const target = document.getElementById('review');
try {
  const company = new URL(location.href).searchParams.get('business');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(company || '')) throw Error('Open the preview from your business account.');
  const session = await MM.ensureSession();
  const response = await fetch('https://pzymmsfjgspvzbivzvkx.supabase.co/functions/v1/mowmatter-launch', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
    body: JSON.stringify({ action: 'get', company_id: company }), signal: AbortSignal.timeout(20000)
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Unable to open this private preview.');
  renderLaunch(target, result.draft, { preview: true });
} catch (error) {
  target.replaceChildren();
  const message = document.createElement('p'); message.setAttribute('role', 'alert'); message.textContent = error.message;
  const link = document.createElement('a'); link.href = 'launch.html'; link.textContent = 'Sign in to your business account';
  target.append(message, link);
}
