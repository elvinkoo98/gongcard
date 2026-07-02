function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function money(value, currency = 'MYR') {
  const safeCurrency = /^[A-Z]{3}$/.test(currency || '') ? currency : 'MYR';

  try {
    return new Intl.NumberFormat('en-MY', {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: 0
    }).format(Number(value || 0));
  } catch {
    return `${safeCurrency} ${Number(value || 0).toLocaleString('en-MY')}`;
  }
}

function isSigned(record) {
  return Boolean(record.signature || record.clientName);
}

function isPriced(record) {
  return Boolean(record.billable) && Number(record.rate) > 0;
}

function needsBillingReview(record) {
  if (!isSigned(record)) return false;
  if (record.billingReviewed) return false;
  return !isPriced(record);
}

function getRecordStatus(record) {
  if (!isSigned(record)) return 'Need Signature';
  if (isPriced(record)) return 'CEO Priced';
  return 'Signed';
}

function getBillingLabel(record) {
  if (!isSigned(record)) return 'Waiting for client signature';
  if (!record.billable) return 'Waiting for CEO rate';
  if (!Number(record.rate)) return 'Billable, rate not set';
  return money(record.rate, record.currency);
}

function getRecordMeta(record, project) {
  const timeText = record.startTime || record.endTime
    ? `${record.startTime || 'No start'}-${record.endTime || 'No end'}`
    : 'No time set';
  return `${record.date} | ${project?.name || 'No project'} | ${record.workType} | ${timeText}`;
}

function getMonthLabel(monthValue) {
  if (!monthValue) return 'All months';
  const [year, month] = monthValue.split('-').map(Number);
  return new Intl.DateTimeFormat('en-MY', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}

export { escapeHtml, money, isSigned, isPriced, needsBillingReview, getRecordStatus, getBillingLabel, getRecordMeta, getMonthLabel };
