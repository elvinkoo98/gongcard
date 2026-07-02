import { getMenuSections } from './page-nav.mjs';
import { escapeHtml } from './ui.js';

function setupSectionNav({ role, navEl, sectionEls, defaultSection = 'overview' }) {
  const sections = getMenuSections(role);

  navEl.innerHTML = sections.map((section) => `
    <button
      class="secondary-button section-nav-button ${section.id === defaultSection ? 'active' : ''}"
      type="button"
      data-section="${section.id}"
    >${escapeHtml(section.label)}</button>
  `).join('');

  function showSection(sectionId) {
    Object.entries(sectionEls).forEach(([key, element]) => {
      element.classList.toggle('is-hidden', key !== `${sectionId}Section`);
    });
    navEl.querySelectorAll('.section-nav-button').forEach((button) => {
      button.classList.toggle('active', button.dataset.section === sectionId);
    });
  }

  navEl.addEventListener('click', (event) => {
    const button = event.target.closest('.section-nav-button');
    if (button) showSection(button.dataset.section);
  });

  showSection(defaultSection);
  return { showSection };
}

export { setupSectionNav };
