import { getCompany, getProject, recordsForMonth, sortRecordsByDateDesc } from '../data-helpers.js';
import { setBilling } from '../api-client.js';
import { escapeHtml, needsBillingReview, getBillingLabel, getRecordMeta } from '../ui.js';

function renderBillingList({ state, month, container }) {
  const pendingRecords = sortRecordsByDateDesc(
    recordsForMonth(state.records, month).filter(needsBillingReview)
  );

  if (!pendingRecords.length) {
    container.innerHTML = '<p class="empty-state">No signed records are waiting for billing review.</p>';
    return;
  }

  container.innerHTML = pendingRecords.map((record) => {
    const company = getCompany(state, record.companyId);
    const project = getProject(state, record.companyId, record.projectId);
    return `
      <article class="billing-review-card" data-record-id="${record.id}">
        <div>
          <strong>${escapeHtml(company?.name || 'Unknown company')}</strong>
          <span>${escapeHtml(getRecordMeta(record, project))}</span>
        </div>
        <div class="billing-review-controls">
          <label>
            Rate
            <input class="ceo-rate" type="number" min="0" step="1" value="${Number(record.rate || 0)}" />
          </label>
          <label>
            Currency
            <input class="ceo-currency" type="text" maxlength="5" value="${escapeHtml(record.currency || 'MYR')}" />
          </label>
          <label class="toggle">
            <input class="ceo-billable" type="checkbox" ${record.billable ? 'checked' : ''} />
            <span>Billable</span>
          </label>
          <button class="primary-button save-billing" type="button">Set Rate</button>
        </div>
        <p>${escapeHtml(getBillingLabel(record))}</p>
      </article>
    `;
  }).join('');
}

function setupBillingActions({ container, getState, onSaved }) {
  container.addEventListener('click', async (event) => {
    const button = event.target.closest('.save-billing');
    if (!button) return;

    const card = button.closest('.billing-review-card');
    const state = getState();
    const record = state.records.find((item) => item.id === card.dataset.recordId);
    if (!record || !needsBillingReview(record)) return;

    try {
      await setBilling(record.id, {
        rate: Number(card.querySelector('.ceo-rate').value || 0),
        currency: card.querySelector('.ceo-currency').value.trim().toUpperCase() || 'MYR',
        billable: card.querySelector('.ceo-billable').checked
      });
      await onSaved();
    } catch (error) {
      console.error(error);
    }
  });
}

export { renderBillingList, setupBillingActions };
