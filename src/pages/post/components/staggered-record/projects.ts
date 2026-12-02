export const loanRegister = { zh: '借展登记', en: 'Loan Register' }

export const collectionCataloging = {
  zh: '藏品编目',
  en: 'Collection Cataloging',
}

export const museumProjects = [
  { id: 'catalog', name: collectionCataloging, date: '2023-03 - 2023-11' },
  { id: 'loans', name: loanRegister, date: '2024-01 - 2024-09' },
  {
    id: 'rounds',
    name: { zh: '展柜巡检', en: 'Display Case Inspections' },
    date: '2025-02 - 2025-08',
  },
]

export const hideCatalogLabel = {
  zh: `隐藏“${collectionCataloging.zh}”`,
  en: `Hide ${collectionCataloging.en}`,
}
