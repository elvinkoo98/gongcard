import { getCompany, getProject, recordsForMonth, sortRecordsByDateDesc } from '../data-helpers.js';
import { escapeHtml, money, isSigned, getRecordStatus, getRecordMeta, getMonthLabel } from '../ui.js';

function renderDashboard({ state, month, elements }) {
  const records = sortRecordsByDateDesc(recordsForMonth(state.records, month));
  const signed = records.filter(isSigned);
  const pending = records.filter((record) => !isSigned(record));
  const priced = records.filter((record) => record.billable && Number(record.rate) > 0);
  const total = priced.reduce((sum, record) => sum + Number(record.rate || 0), 0);
  const currency = priced[0]?.currency || 'MYR';
  const maxCount = Math.max(records.length, signed.length, pending.length, priced.length, 1);

  elements.dashboardRecordCount.textContent = records.length;
  elements.dashboardSignedCount.textContent = signed.length;
  elements.dashboardPendingCount.textContent = pending.length;
  elements.dashboardPricedCount.textContent = priced.length;
  elements.dashboardBillingTotal.textContent = money(total, currency);
  elements.dashboardMonthLabel.textContent = getMonthLabel(month);
  if (elements.billingSummary) {
    elements.billingSummary.textContent = `${priced.length} priced records`;
  }

  const bars = [
    { label: 'Total records', value: records.length },
    { label: 'Client signed', value: signed.length },
    { label: 'Need signature', value: pending.length },
    { label: 'CEO priced', value: priced.length }
  ];

  elements.summaryBars.innerHTML = bars.map((item) => `
    <div class="summary-bar">
      <div>
        <span>${item.label}</span>
        <strong>${item.value}</strong>
      </div>
      <div class="bar-track"><span style="width: ${(item.value / maxCount) * 100}%"></span></div>
    </div>
  `).join('');

  elements.dashboardRecords.innerHTML = records.length
    ? records.map((record) => {
      const company = getCompany(state, record.companyId);
      const project = getProject(state, record.companyId, record.projectId);
      return `
        <article class="dashboard-record-card">
          <div>
            <strong>${escapeHtml(company?.name || 'Unknown company')}</strong>
            <span>${escapeHtml(getRecordMeta(record, project))}</span>
            <p>${escapeHtml(record.tasks.map((task) => task.text).join('; '))}</p>
          </div>
          <em>${escapeHtml(getRecordStatus(record))}</em>
        </article>
      `;
    }).join('')
    : '<p class="empty-state">No records found for this month.</p>';
}

function renderWorkerActivity({ state, month, container }) {
  const records = sortRecordsByDateDesc(recordsForMonth(state.records, month));
  const grouped = records.reduce((acc, record) => {
    const company = getCompany(state, record.companyId);
    const project = getProject(state, record.companyId, record.projectId);
    const workerName = state.users?.find((user) => user.id === record.createdBy)?.name || 'Unknown worker';
    const key = `${workerName}::${company?.name || 'Unknown company'}::${project?.name || 'Unknown project'}`;

    if (!acc[key]) {
      acc[key] = {
        workerName,
        companyName: company?.name || 'Unknown company',
        projectName: project?.name || 'Unknown project',
        count: 0
      };
    }

    acc[key].count += 1;
    return acc;
  }, {});

  const items = Object.values(grouped);
  container.innerHTML = items.length
    ? items.map((item) => `
        <article class="dashboard-record-card">
          <div>
            <strong>${escapeHtml(item.workerName)}</strong>
            <span>${escapeHtml(item.companyName)} · ${escapeHtml(item.projectName)}</span>
          </div>
          <em>${item.count} records</em>
        </article>
      `).join('')
    : '<p class="empty-state">No worker activity for this month.</p>';
}

export { renderDashboard, renderWorkerActivity };
