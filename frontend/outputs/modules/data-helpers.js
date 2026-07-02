function getCompany(state, id) {
  return state.companies.find((company) => company.id === id);
}

function getProject(state, companyId, projectId) {
  return getCompany(state, companyId)?.projects.find((project) => project.id === projectId);
}

function recordsForMonth(records, month = '') {
  return records.filter((record) => !month || record.date?.startsWith(month));
}

function sortRecordsByDateDesc(records) {
  return [...records].sort((a, b) => b.date.localeCompare(a.date));
}

function normalizeAppData(data = {}) {
  return {
    companies: data.companies || [],
    records: data.records || [],
    users: data.users || [],
    user: data.user || null
  };
}

export {
  getCompany,
  getProject,
  recordsForMonth,
  sortRecordsByDateDesc,
  normalizeAppData
};
