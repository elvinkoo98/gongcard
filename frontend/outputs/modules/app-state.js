const STORAGE_KEY = 'work-proof-manager-v1';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeState(data = {}) {
  return {
    companies: Array.isArray(data.companies) ? data.companies : [],
    records: Array.isArray(data.records) ? data.records.map((record) => ({
      ...record,
      tasks: Array.isArray(record.tasks) ? record.tasks : [],
      rate: Number(record.rate || 0),
      currency: record.currency || 'MYR',
      billable: Boolean(record.billable),
      billingReviewed: Boolean(record.billingReviewed)
    })) : []
  };
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return { companies: [], records: [] };

  try {
    return normalizeState(JSON.parse(saved));
  } catch {
    return { companies: [], records: [] };
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
}

function clearState() {
  localStorage.removeItem(STORAGE_KEY);
}

export { STORAGE_KEY, clone, loadState, saveState, clearState, normalizeState };
