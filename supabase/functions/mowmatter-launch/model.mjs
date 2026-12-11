export const noticeVersion = '2026-12-11';
const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
export const validSlug = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{2,79}$/.test(value);
export const validUUID = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export function draftFor(company, input = {}) {
  const radius = input.radius_miles === '' || input.radius_miles == null ? null : Number(input.radius_miles);
  if (radius !== null && (!Number.isFinite(radius) || radius <= 0 || radius > 100)) throw Error('Enter a radius between 0 and 100 miles, or leave it blank.');
  const zip = text(input.business_zip || company.business_zip, 20);
  if (zip && !/^[0-9]{5}$/.test(zip)) throw Error('Enter a five-digit business ZIP.');
  const month = text(input.launch_month, 20);
  if (month && !/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error('Choose a valid launch month.');
  const brand = company.branding || {};
  const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  const logo = typeof brand.logo_url === 'string' && /^https:\/\/pzymmsfjgspvzbivzvkx\.supabase\.co\/storage\/v1\/object\/public\/mow-business-logos\//.test(brand.logo_url) ? brand.logo_url : '';
  return {
    business_name: text(company.name, 120),
    headline: text(input.headline, 100) || 'A fresh start for your yard this spring.',
    introduction: text(input.introduction, 600) || 'Tell us what your yard needs. We’re gathering local interest as we prepare our spring schedule.',
    area_label: text(input.area_label, 100),
    business_zip: zip,
    radius_miles: radius,
    launch_month: month,
    primary: color(brand.primary, '#174d36'),
    accent: color(brand.accent, '#c4f500'),
    logo_url: logo,
  };
}
export function interestFrom(input) {
  if (!validUUID(input.submission_id)) throw Error('Reload the page and try again.');
  if (input.website || !Number.isFinite(input.elapsed_ms) || input.elapsed_ms < 2000) throw Error('Please review your details and try again.');
  const email = text(input.email, 256).toLowerCase(), name = text(input.name, 81), zip = text(input.zip, 20);
  if (!name || name.length > 80 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[0-9]{5}$/.test(zip)) throw Error('Enter your name, email, and five-digit ZIP.');
  if (input.contact_consent !== true || input.notice_version !== noticeVersion) throw Error('Review the contact permission before submitting.');
  const service = text(input.service_interest, 501);
  if (!service || service.length > 500) throw Error('Tell us what help you need in 500 characters or fewer.');
  return { submission_id: input.submission_id, name, email, zip, service_interest: service, contact_consent: true, marketing_consent: input.marketing_consent === true && input.privacy_signal !== true, notice_version: noticeVersion };
}
