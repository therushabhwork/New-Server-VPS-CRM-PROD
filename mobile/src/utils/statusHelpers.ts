const ACTIVE_PIPELINE_STATUSES = new Set([
  'new',
  'follow-up',
  'follow_up',
  'technical-offer',
  'technical_offer',
  'commercial-offer',
  'commercial_offer',
  'quotation-sent',
  'quotation_sent',
  'quote-revision',
  'quote_revision',
]);

export function normalizeStatusKey(status?: string | null): string {
  return String(status || '').trim().toLowerCase();
}

export function isActivePipelineStatus(status?: string | null): boolean {
  const key = normalizeStatusKey(status);
  if (key === 'convert_to_po' || key === 'rejected') return false;
  return ACTIVE_PIPELINE_STATUSES.has(key);
}

export function toTitleCase(value?: string | null): string {
  const str = String(value || '').trim();
  if (!str) return 'New';
  return str.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}
