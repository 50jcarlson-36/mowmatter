(() => {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  async function request(body) {
    const session = await MM.ensureSession();
    const response = await fetch('https://pzymmsfjgspvzbivzvkx.supabase.co/functions/v1/mowmatter-launch', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'Unable to load your launch page.');
    return result;
  }
  window.MowLaunch = { prepare: (company_id, business_zip) => request({ action: 'save', company_id, draft: { business_zip } }) };
  window.showMowLaunch = async data => {
    const main = document.getElementById('main');
    main.innerHTML = '<section class="card"><h1>Your spring launch page</h1><p role="status">Loading your private draft…</p></section>';
    try {
      const result = await request({ action: 'get', company_id: data.company.id });
      const { renderLaunch } = await import('./launch-view.mjs');
      const draft = result.draft;
      main.innerHTML = `<section class="card"><p class="eyebrow">YOUR BUSINESS · PRIVATE DRAFT</p><h1>Make your next season easier to find.</h1><p>One branded interest page for your business. Save and review it here before any public release.</p><form id="launch-settings" class="form"><label>Headline<input name="headline" maxlength="100" required value="${escape(draft.headline)}"></label><label>Introduction<textarea name="introduction" maxlength="600" required>${escape(draft.introduction)}</textarea></label><div class="two-fields"><label>Public area label<input name="area_label" maxlength="100" placeholder="City or general service area" value="${escape(draft.area_label)}"></label><label>Business ZIP<input name="business_zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" value="${escape(draft.business_zip)}"></label></div><div class="two-fields"><label>Service radius in miles (optional)<input name="radius_miles" type="number" min="0.1" max="100" step="0.1" placeholder="Not yet confirmed" value="${escape(draft.radius_miles ?? '')}"></label><label>Planned launch month (optional)<input name="launch_month" type="month" value="${escape(draft.launch_month)}"></label></div><p>Leave unconfirmed details blank. Your private street address and customer contacts never appear on the page.</p><p>Business name, logo, and colors come from <a href="settings.html">Business settings</a>.</p><p id="launch-save-status" role="status" aria-live="polite"></p><div class="actions"><button class="button primary">Save private draft</button><button class="button" type="button" id="launch-preview-button">Update preview</button><button class="button" disabled type="button">Publication requires review</button></div></form></section><section class="card"><h2>Customer page preview</h2><p>Interest forms are disabled in previews. Editing a draft does not change any previously approved public version.</p><div id="launch-preview"></div></section><section class="card"><h2>Interest in your business</h2><p>These requests belong to your business only. No automatic emails, bookings, or shared-lead distribution.</p><button type="button" class="button" id="launch-leads-button">View interest requests</button><div id="launch-leads" aria-live="polite"></div></section>`;
      const stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet'; stylesheet.href = 'launch-preview.css';
      if (!document.querySelector('link[href="launch-preview.css"]')) document.head.append(stylesheet);
      const form = document.getElementById('launch-settings');
      form.querySelector('button[disabled]').remove();
      const publication = document.createElement('section'); publication.className = 'card';
      publication.innerHTML = '<p class="eyebrow">YOU CHOOSE WHEN TO LAUNCH</p><h2>Your customer share link</h2><p id="launch-location-status"></p><p><a id="launch-share-link" target="_blank" rel="noopener"></a></p><p id="launch-page-state" role="status"></p><label><input id="launch-ready" type="checkbox"> I have reviewed the saved business details, location, imagery, and contact form and want this page to be public.</label><div class="actions"><button type="button" class="button primary" id="launch-publish">Make page live</button><button type="button" class="button" id="launch-unpublish">Take page offline</button></div><p id="launch-publication-status" role="status" aria-live="polite"></p><p>New accounts start with a private draft. Publishing does not send emails, enroll anyone in marketing, or book visits. Regional images are representative, not photographs of your work.</p>';
      main.querySelector('.card').after(publication);
      const publishButton = publication.querySelector('#launch-publish'), unpublishButton = publication.querySelector('#launch-unpublish'), ready = publication.querySelector('#launch-ready');
      let latest = result, dirty = false;
      const syncPublication = value => {
        latest = { ...latest, ...value }; ready.checked = false;
        const path = latest.public_path, link = publication.querySelector('#launch-share-link');
        link.textContent = path ? 'https://mowmatter.com' + path : '';
        if (path) link.href = 'https://mowmatter.com' + path; else link.removeAttribute('href');
        publication.querySelector('#launch-location-status').textContent = path ? 'Your address is ready. Review the page before sharing it.' : 'Add a valid business ZIP and save your draft to choose regional imagery and create your share link automatically.';
        publication.querySelector('#launch-page-state').textContent = latest.status === 'published' ? 'Live: customers can view this page and submit interest.' : 'Private draft: customers cannot view this page or submit interest.';
        unpublishButton.hidden = latest.status !== 'published';
        unpublishButton.style.display = latest.status === 'published' ? '' : 'none';
        publishButton.textContent = latest.status === 'published' ? 'Publish saved updates' : 'Make page live';
        publishButton.disabled = true;
      };
      ready.onchange = () => { publishButton.disabled = !ready.checked || dirty || !latest.public_path; };
      form.addEventListener('input', () => { dirty = true; publishButton.disabled = true; publication.querySelector('#launch-publication-status').textContent = 'Save your draft before publishing these changes.'; });
      const publishAction = async action => {
        publishButton.disabled = true; unpublishButton.disabled = true;
        const status = publication.querySelector('#launch-publication-status');
        try {
          const changed = await request({ action, company_id: data.company.id, confirmed: ready.checked });
          syncPublication(changed); status.textContent = action === 'publish' ? 'Your page is now live. No emails were sent.' : 'Your page is private again. No emails were sent.';
        } catch (error) { status.textContent = error.message; }
        finally { unpublishButton.disabled = false; }
      };
      publishButton.onclick = () => publishAction('publish'); unpublishButton.onclick = () => publishAction('unpublish');
      syncPublication(result);
      const themeCard = document.createElement('section'); themeCard.className = 'card';
      themeCard.innerHTML = '<p class="eyebrow">YOUR COMPANY THEME</p><h2>Your brand, powered by MowMatter.</h2><p>Your name, logo, and colors flow into this page automatically. Choose a ready-made palette or your own colors in Business settings. The MowMatter branding stays consistent across every business.</p><a class="button" href="settings.html#company-theme">Change company theme</a>';
      main.querySelector('.card').after(themeCard);
      const standalone = document.createElement('a');
      standalone.className = 'button';
      standalone.href = 'launch-review.html?business=' + encodeURIComponent(data.company.id);
      standalone.target = '_blank'; standalone.rel = 'noopener';
      standalone.textContent = 'Open standalone preview';
      form.querySelector('.actions').append(standalone);
      const values = () => {
        const fields = new FormData(form);
        return { ...draft, ...Object.fromEntries(fields), radius_miles: fields.get('radius_miles') === '' ? null : Number(fields.get('radius_miles')) };
      };
      const preview = () => renderLaunch(document.getElementById('launch-preview'), values(), { preview: true });
      preview();
      document.getElementById('launch-preview-button').onclick = preview;
      form.onsubmit = async event => {
        event.preventDefault();
        const button = event.submitter, status = document.getElementById('launch-save-status');
        button.disabled = true;
        try {
          const saved = await request({ action: 'save', company_id: data.company.id, draft: values() });
          Object.assign(draft, saved.draft);
          dirty = false; syncPublication(saved);
          preview();
          status.textContent = 'Private draft saved. Nothing was published or sent.';
        } catch (error) { status.textContent = error.message; }
        finally { button.disabled = false; }
      };
      let offset = 0;
      document.getElementById('launch-leads-button').onclick = async event => {
        const button = event.currentTarget, target = document.getElementById('launch-leads');
        button.disabled = true;
        try {
          const result = await request({ action: 'leads', company_id: data.company.id, offset });
          if (offset === 0) target.replaceChildren();
          for (const lead of result.leads) {
            const article = document.createElement('article');
            const title = document.createElement('h3'); title.textContent = lead.name;
            const details = document.createElement('p'); details.textContent = `${lead.email} · ZIP ${lead.zip}`;
            const interest = document.createElement('p'); interest.textContent = lead.service_interest;
            article.append(title, details, interest); target.append(article);
            const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'button'; remove.textContent = 'Delete this request';
            remove.onclick = async () => {
              if (!window.confirm('Permanently delete this interest request from your business?')) return;
              remove.disabled = true;
              try { await request({ action: 'delete_lead', company_id: data.company.id, lead_id: lead.id }); article.remove(); }
              catch (error) { target.textContent = error.message; }
            };
            article.append(remove);
            const exportRequest = document.createElement('button'); exportRequest.type = 'button'; exportRequest.className = 'button'; exportRequest.textContent = 'Export this request';
            exportRequest.onclick = () => {
              const url = URL.createObjectURL(new Blob([JSON.stringify(lead, null, 2)], { type: 'application/json' }));
              const link = document.createElement('a'); link.href = url; link.download = 'interest-request-' + lead.id + '.json'; link.click(); URL.revokeObjectURL(url);
            };
            article.append(exportRequest);
          }
          if (!result.leads.length && offset === 0) target.textContent = 'No interest requests yet.';
          offset = result.next_offset;
          button.hidden = offset === null;
          button.textContent = 'Load more requests';
        } catch (error) { target.textContent = error.message; }
        finally { button.disabled = false; }
      };
    } catch (error) {
      main.innerHTML = '<section class="card"><h1>Your spring launch page</h1><p role="alert"></p><a class="button" href="index.html">Back to overview</a></section>';
      main.querySelector('[role="alert"]').textContent = error.message;
    }
  };
})();
