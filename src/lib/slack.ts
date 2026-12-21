/**
 * Lead-form helpers shared by the browser (validation) and the /api/lead endpoint (Slack message).
 * Browser-safe: no Node APIs and no secrets.
 */

const FIELDS: Record<string, string> = {
  name: 'Name',
  phone: 'Phone',
  email: 'Email',
  address: 'Property address',
  property_type: 'Property type',
  timeline: 'Planning to sell',
  budget: 'Budget',
  preapproved: 'Pre-approved',
  message: 'Message',
};

/** Form fields accepted by /api/lead (plus `source`). */
export const LEAD_FIELDS = Object.keys(FIELDS);

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Stricter pattern for emails embedded inside Slack link syntax. */
const SAFE_EMAIL_RE = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/;
export const MAX_LEN = 2000;

/** Escape Slack mrkdwn control characters so user input can't inject links or @channel mentions. */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function formToRecord(form: HTMLFormElement): Record<string, string> {
  const data: Record<string, string> = {};
  for (const [k, v] of new FormData(form).entries()) {
    if (typeof v === 'string') data[k] = v.trim().slice(0, MAX_LEN);
  }
  return data;
}

export function slackPayload(d: Record<string, string>, pageUrl: string) {
  const source = d.source || 'Website';
  const digits = (d.phone || '').replace(/\D/g, '');
  const waNumber = digits.length === 10 ? `1${digits}` : digits;

  const lines = Object.entries(FIELDS)
    .filter(([key]) => d[key])
    .map(([key, label]) => `*${label}:* ${esc(d[key])}`);

  const quickLinks = [
    SAFE_EMAIL_RE.test(d.email ?? '') ? `<mailto:${d.email}|Reply by email>` : '',
    waNumber.length >= 11 && waNumber.length <= 15 ? `<https://wa.me/${waNumber}|WhatsApp>` : '',
    `<${encodeURI(decodeURI(pageUrl))}|Page>`,
  ].filter(Boolean);

  return {
    text: `New website lead: ${esc(d.name ?? '')} (${esc(source)})`,
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: `🏡 New lead: ${d.name}`.slice(0, 150) } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: `From *${esc(source)}*` }] },
      { type: 'section', text: { type: 'mrkdwn', text: lines.join('\n').slice(0, 2900) } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: quickLinks.join('  ·  ') }] },
    ],
  };
}
