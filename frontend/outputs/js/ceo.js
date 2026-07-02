import { requireRole, setupShell } from '../modules/auth.js';
import { createDataStore } from '../modules/data-store.js';
import { refreshPage } from '../modules/refresh.js';
import { setupSectionNav } from '../modules/section-nav.js';
import {
  renderCompanyDirectory,
  fillCompanyOptions,
  setupCompanyForms
} from '../modules/companies.js';
import { renderDashboard, renderWorkerActivity } from '../modules/render/dashboard.js';
import { renderBillingList, setupBillingActions } from '../modules/render/billing.js';

const store = createDataStore();

const els = {
  dashboardMonthFilter: document.querySelector('#dashboardMonthFilter'),
  clearMonthButton: document.querySelector('#clearMonthButton'),
  pageNav: document.querySelector('#pageNav'),
  overviewSection: document.querySelector('#overviewSection'),
  companiesSection: document.querySelector('#companiesSection'),
  projectsSection: document.querySelector('#projectsSection'),
  clientDirectory: document.querySelector('#clientDirectory'),
  companyForm: document.querySelector('#companyForm'),
  projectForm: document.querySelector('#projectForm'),
  newCompanyName: document.querySelector('#newCompanyName'),
  newCompanyContact: document.querySelector('#newCompanyContact'),
  projectCompanySelect: document.querySelector('#projectCompanySelect'),
  newProjectName: document.querySelector('#newProjectName'),
  newProjectReference: document.querySelector('#newProjectReference'),
  dashboardRecordCount: document.querySelector('#dashboardRecordCount'),
  dashboardSignedCount: document.querySelector('#dashboardSignedCount'),
  dashboardPendingCount: document.querySelector('#dashboardPendingCount'),
  dashboardPricedCount: document.querySelector('#dashboardPricedCount'),
  dashboardMonthLabel: document.querySelector('#dashboardMonthLabel'),
  dashboardBillingTotal: document.querySelector('#dashboardBillingTotal'),
  summaryBars: document.querySelector('#summaryBars'),
  dashboardRecords: document.querySelector('#dashboardRecords'),
  workerActivityList: document.querySelector('#workerActivityList'),
  billingSummary: document.querySelector('#billingSummary'),
  ceoBillingList: document.querySelector('#ceoBillingList')
};

function getMonth() {
  return els.dashboardMonthFilter.value || '';
}

function render(state) {
  const month = getMonth();

  renderDashboard({
    state,
    month,
    elements: {
      dashboardRecordCount: els.dashboardRecordCount,
      dashboardSignedCount: els.dashboardSignedCount,
      dashboardPendingCount: els.dashboardPendingCount,
      dashboardPricedCount: els.dashboardPricedCount,
      dashboardBillingTotal: els.dashboardBillingTotal,
      dashboardMonthLabel: els.dashboardMonthLabel,
      summaryBars: els.summaryBars,
      dashboardRecords: els.dashboardRecords,
      billingSummary: els.billingSummary
    }
  });

  renderWorkerActivity({ state, month, container: els.workerActivityList });
  renderCompanyDirectory(els.clientDirectory, state.companies);
  fillCompanyOptions(els.projectCompanySelect, state.companies);
  renderBillingList({ state, month, container: els.ceoBillingList });
}

async function init() {
  const user = await requireRole('ceo');
  if (!user) return;

  setupShell(user);

  setupSectionNav({
    role: 'ceo',
    navEl: els.pageNav,
    sectionEls: {
      overviewSection: els.overviewSection,
      companiesSection: els.companiesSection,
      projectsSection: els.projectsSection
    }
  });

  setupCompanyForms({
    companyForm: els.companyForm,
    projectForm: els.projectForm,
    fields: els,
    onSaved: refreshPage
  });

  setupBillingActions({
    container: els.ceoBillingList,
    getState: () => store.getState(),
    onSaved: refreshPage
  });

  els.dashboardMonthFilter.addEventListener('change', () => render(store.getState()));
  els.clearMonthButton.addEventListener('click', () => {
    els.dashboardMonthFilter.value = '';
    render(store.getState());
  });

  store.subscribe(render);
  await store.reload();
}

init();
