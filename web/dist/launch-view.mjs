export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
export function launchTheme(page = {}) {
  const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  const primary = color(page.primary, '#174d36'), accent = color(page.accent, '#c4f500');
  const tint = (hex, white) => '#' + hex.slice(1).match(/../g).map(channel => Math.round(parseInt(channel, 16) * (1 - white) + 255 * white).toString(16).padStart(2, '0')).join('');
  return { primary, accent, surface: tint(primary, .97), soft: tint(primary, .91), line: tint(primary, .79), sky: tint(primary, .86), lawn: tint(primary, .2), stripe: tint(primary, .32), foliage: tint(primary, .48), highlight: tint(accent, .55) };
}
export function renderLaunch(target, page, { preview = false, submit } = {}) {
  const escape = escapeHTML;
  const theme = launchTheme(page), { primary } = theme;
  for (const [key, value] of Object.entries(theme)) target.style.setProperty('--launch-' + key, value);
  const channels = primary.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  target.style.setProperty('--launch-ink', luminance > 0.179 ? '#000000' : '#ffffff');
  target.innerHTML = `<div class="launch-site">${preview ? '<div class="review-banner">PRIVATE REVIEW · Unpublished · Form submissions disabled</div>' : ''}<header class="launch-header"><a href="#" aria-label="${escape(page.business_name)} home" class="launch-brand"><span class="brand-emblem" aria-hidden="true">✳</span><span>${escape(page.business_name)}</span></a><a class="small-link" href="#interest">Spring interest list</a></header><main><section class="launch-hero"><div class="hero-copy"><p class="launch-kicker">A NEW SEASON. A LITTLE MORE GREEN.</p><h1>${escape(page.headline)}</h1><p class="hero-description">${escape(page.introduction)}</p><a class="launch-button" href="#interest">Let’s talk about your yard</a><p class="hero-note">Express interest. Confirm the details together.</p><div class="area-note"><span aria-hidden="true">⌖</span><div><strong>${escape(page.area_label || 'Local service area being finalized')}</strong><span>${page.radius_miles ? `Proposed service radius: ${escape(page.radius_miles)} miles. Your address still needs confirmation.` : 'Service radius to be confirmed.'}</span></div></div></div><div class="yard-art" role="img" aria-label="Illustration of a fresh green lawn and a garden path"><svg viewBox="0 0 540 580" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="lawn-stripes" width="70" height="70" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="35" height="70" fill="#43764d"/><rect x="35" width="35" height="70" fill="#52865b"/></pattern></defs><rect width="540" height="580" fill="#dce8d9"/><circle cx="420" cy="110" r="70" fill="#f0f3bd"/><path d="M0 230Q180 110 540 250V580H0Z" fill="#c1d0ad"/><path d="M-60 350Q230 190 610 320V640H-60Z" fill="url(#lawn-stripes)"/><path d="M380 580Q250 450 410 280" fill="none" stroke="#e3d8bb" stroke-width="75"/><g fill="#174d36"><ellipse cx="40" cy="290" rx="95" ry="60"/><ellipse cx="135" cy="260" rx="75" ry="55"/><ellipse cx="500" cy="300" rx="65" ry="70"/></g><g fill="#83a16a"><ellipse cx="25" cy="255" rx="62" ry="44"/><ellipse cx="135" cy="230" rx="50" ry="38"/><ellipse cx="510" cy="265" rx="43" ry="45"/></g><g fill="#f3e5ae"><circle cx="60" cy="299" r="6"/><circle cx="90" cy="280" r="5"/><circle cx="490" cy="318" r="6"/></g><path d="M70 500h90m-75-12 15-21m20 21 15-21" stroke="#aacb85" stroke-width="4" stroke-linecap="round"/></svg><div class="art-caption">Make room for a greener spring.<small>Illustration · not a customer property</small></div></div></section><section class="launch-details"><div><p class="launch-kicker">PLAN AHEAD, WITHOUT THE PRESSURE</p><h2>Your yard. Your plans.<br>A conversation first.</h2></div><div><p>Tell us where you’re located and what you have in mind. The business will review your request and confirm coverage, services, pricing, and timing with you.</p><p>${page.launch_month ? `Planned launch month: ${escape(page.launch_month)}. Dates are subject to confirmation.` : 'Spring start dates are still being finalized.'} Joining the list does not book a visit or authorize a payment.</p></div></section><section class="interest-section" id="interest"><div class="interest-intro"><p class="launch-kicker">LET’S START WITH YOUR YARD</p><h2>Be part of the<br>spring conversation.</h2><p>Leave a few details so ${escape(page.business_name)} can follow up about your lawn-care needs.</p><p class="privacy-note">Your request goes to this business. It is not placed in a shared lead marketplace.</p></div><form class="interest-form"><label>Your name<input name="name" autocomplete="name" maxlength="80" required></label><label>Email address<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>Property ZIP code<input name="zip" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" required></label><label>What would you like help with?<textarea name="service_interest" maxlength="500" rows="3" required placeholder="Tell us a little about your yard and what you need."></textarea></label><div class="launch-honeypot" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div><label class="consent-line"><input name="contact_consent" type="checkbox" required><span>I agree that ${escape(page.business_name)} and MowMatter may use these details to respond to this request. I’ve reviewed the <a href="https://mowmatter.com/privacy">Privacy Policy</a>.</span></label><label class="consent-line"><input name="marketing_consent" type="checkbox"><span>Optional: email me future news and offers from ${escape(page.business_name)}. I can unsubscribe.</span></label><button class="launch-button" ${preview ? 'disabled' : ''}>${preview ? 'Interest form · review only' : 'Join the spring interest list'}</button><p class="form-status" role="status" aria-live="polite">${preview ? 'This preview does not collect or send customer information.' : ''}</p><p class="form-fineprint">No booking, payment, or automatic account creation.</p></form></section></main><footer class="launch-footer"><strong>${escape(page.business_name)}</strong><span>Powered by MowMatter</span><a href="https://mowmatter.com/privacy">Privacy</a><a href="https://mowmatter.com/contact">Help & privacy requests</a></footer></div>`;
  const platform = document.createElement('div');
  platform.className = 'mow-platform-bar';
  platform.innerHTML = '<a href="https://mowmatter.com" class="mow-wordmark" aria-label="MowMatter platform">MOW<span>MATTER</span></a><span>Local lawn care. Powered by MowMatter.</span>';
  target.querySelector('.launch-header').before(platform);
  const endorsement = document.createElement('a');
  endorsement.className = 'mow-powered-badge'; endorsement.href = 'https://mowmatter.com';
  endorsement.innerHTML = '<span class="mow-powered-dot" aria-hidden="true"></span><span>Powered by <strong>MowMatter</strong></span>';
  target.querySelector('.launch-header').append(endorsement);
  const footer = target.querySelector('.launch-footer');
  footer.innerHTML = `<div class="mow-footer-brand"><span class="mow-powered-label">POWERED BY</span><a class="mow-wordmark" href="https://mowmatter.com" aria-label="Powered by MowMatter">MOW<span>MATTER</span></a><p>A page for ${escape(page.business_name)}. Built on MowMatter.</p></div><div class="mow-footer-detail"><strong>${escape(page.business_name)}</strong><p>Lawn care provided by this business. MowMatter powers this page and keeps your request connected to them.</p><div class="mow-footer-links"><a href="https://mowmatter.com/privacy">Privacy</a><a href="https://mowmatter.com/contact">Help & privacy requests</a></div></div>`;
  endorsement.querySelector('.mow-powered-dot').remove();
  for (const placement of [platform.querySelector('.mow-wordmark'), endorsement, footer.querySelector('.mow-wordmark')]) {
    const logo = document.createElement('img');
    logo.className = 'mow-logo'; logo.src = '/brand-icon.png';
    logo.alt = ''; logo.width = 40; logo.height = 40;
    placement.prepend(logo);
  }
  const illustration = target.querySelector('.yard-art svg');
  const replacements = { '#43764d': theme.lawn, '#52865b': theme.stripe, '#dce8d9': theme.sky, '#f0f3bd': theme.highlight, '#c1d0ad': theme.soft, '#174d36': primary, '#83a16a': theme.foliage, '#f3e5ae': theme.highlight, '#aacb85': theme.accent };
  for (const element of illustration.querySelectorAll('[fill], [stroke]')) {
    for (const attribute of ['fill', 'stroke']) {
      const replacement = replacements[element.getAttribute(attribute)];
      if (replacement) element.setAttribute(attribute, replacement);
    }
  }
  // Only server-resolved ZIP geography selects a fixed first-party region pack.
  const regions = new Set(['temperate','southeast','southwest','northwest','coastal-west','mountain-plains','tropical']);
  const region = regions.has(page.location?.region) ? page.location.region : page.business_zip === '43119' ? 'temperate' : null;
  if (region) {
    const local = page.business_zip === '43119';
    const imageFile = region === 'temperate' ? 'galloway-spring-lawn-v1.jpg' : 'regional-' + region + '-v1.jpg';
    const hero = document.createElement('img');
    hero.className = 'regional-hero-photo'; hero.src = '/assets/launch/' + imageFile;
    hero.alt = 'AI-generated representative spring lawn inspired by ' + (local ? 'Galloway, Ohio' : 'the business’s region') + '; not a customer property.';
    hero.width = 1024; hero.height = 1536; hero.fetchPriority = 'high';
    illustration.replaceWith(hero);
    const art = target.querySelector('.yard-art');
    art.removeAttribute('role'); art.removeAttribute('aria-label');
    art.querySelector('.art-caption').innerHTML = 'A greener spring starts close to home.<small>AI-generated · ' + (local ? 'Galloway-inspired' : 'Region-inspired') + ' · Not customer work</small>';
    const supporting = document.createElement('figure'); supporting.className = 'regional-detail-photo';
    const photo = document.createElement('img'); photo.src = '/assets/launch/' + (region === 'temperate' ? 'galloway-spring-edge-v1.jpg' : imageFile);
    photo.alt = 'AI-generated representative lawn and planting bed inspired by the business’s region.';
    photo.width = 1672; photo.height = 941; photo.loading = 'lazy';
    const caption = document.createElement('figcaption');
    caption.textContent = (local ? 'Spring inspiration for Galloway, Ohio. ' : 'Regional spring inspiration. ') + 'AI-generated representative scene; not a completed job.';
    supporting.append(photo, caption); target.querySelector('.interest-intro').append(supporting);
  }
  if (/^https:\/\/pzymmsfjgspvzbivzvkx\.supabase\.co\/storage\/v1\/object\/public\/mow-business-logos\//.test(page.logo_url || '')) {
    const logo = document.createElement('img');
    logo.src = page.logo_url; logo.alt = ''; logo.width = 48; logo.height = 48;
    logo.style.objectFit = 'contain'; logo.referrerPolicy = 'no-referrer';
    target.querySelector('.brand-emblem').replaceWith(logo);
  }
  if (target.closest('main')) {
    const landmark = target.querySelector('main'), content = document.createElement('div');
    content.append(...landmark.childNodes); landmark.replaceWith(content);
  }
  const form = target.querySelector('form');
  const started = Date.now();
  const submissionId = globalThis.crypto?.randomUUID?.();
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (preview || !submit) return;
    const button = form.querySelector('button'), status = form.querySelector('[role="status"]');
    button.disabled = true;
    try {
      const values = new FormData(form);
      await submit({ ...Object.fromEntries(values), submission_id: submissionId, contact_consent: values.has('contact_consent'), marketing_consent: values.has('marketing_consent'), privacy_signal: navigator.globalPrivacyControl === true, elapsed_ms: Date.now() - started, notice_version: '2026-12-11' });
      form.replaceChildren();
      const confirmation = document.createElement('h3');
      confirmation.textContent = 'Your interest has been saved.';
      const message = document.createElement('p');
      message.textContent = 'The business can review your request and follow up. Your service date and pricing still need confirmation.';
      form.append(confirmation, message);
    } catch (error) {
      status.textContent = error.message || 'Your request was not saved. Please try again.';
      button.disabled = false;
    }
  });
}
