export const MENU_SECTIONS = {
  ceo: [
    { id: 'overview', label: 'Overview' },
    { id: 'companies', label: 'Companies' },
    { id: 'projects', label: 'Projects' }
  ],
  worker: [
    { id: 'overview', label: 'Overview' },
    { id: 'companies', label: 'Companies' },
    { id: 'projects', label: 'Projects' }
  ]
};

export function getMenuSections(role) {
  return MENU_SECTIONS[role] || MENU_SECTIONS.worker;
}
