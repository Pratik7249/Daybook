// Normalize only consented, worker-generated website enquiries. Never expose internal
// request hashes / rate counters to the dashboard or copy them to a CRM snapshot.
export const PORTFOLIO_LIMIT = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function normalizePortfolioLead(id, data) {
  if (!UUID.test(id) || !data || data.source !== 'PORTFOLIO' || data.consent !== true) return null;
  const text = (key, max) => typeof data[key] === 'string' ? data[key].trim().slice(0, max) : '';
  const name = text('name', 100), email = text('email', 254), service = text('service', 100), brief = text('brief', 3000);
  let createdAt;
  try { createdAt = data.createdAt?.toMillis?.() ?? (typeof data.createdAt === 'string' ? Date.parse(data.createdAt) : NaN); }
  catch { return null; }
  if (!name || !email || !service || !brief || !Number.isFinite(createdAt) || createdAt < 0 || createdAt > 8640000000000000) return null;
  const lead = {id: id.toLowerCase(), name, email, phone: text('phone', 32), service, brief, createdAt};
  return {...lead, pipeline: toPipelineLead(lead)};
}
export function toPipelineLead(lead) {
  return {id: 'portfolio-' + lead.id, portfolioLeadId: lead.id, source: 'PORTFOLIO',
    title: lead.name, detail: lead.service + '\n\n' + lead.brief,
    email: lead.email, phone: lead.phone, service: lead.service,
    receivedAt: lead.createdAt, value: 0, status: 'New'};
}
export function normalizePortfolioSnapshot(snapshot) {
  return snapshot.docs.map(doc => normalizePortfolioLead(doc.id, doc.data())).filter(Boolean)
    .sort((a,b) => b.createdAt-a.createdAt);
}
