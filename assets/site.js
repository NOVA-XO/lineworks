import { PRODUCT } from './product.js';

for (const label of document.querySelectorAll('[data-product-release]')) {
  label.textContent = PRODUCT.releaseLabel;
}
for (const link of document.querySelectorAll('[data-installer-link]')) {
  link.setAttribute('href', PRODUCT.installerPage);
}

// The drawing explains the workflow. It does not execute engineering calculations.
for (const demo of document.querySelectorAll('[data-demo]')) {
  for (const button of demo.querySelectorAll('[data-demo-step]')) {
    button.addEventListener('click', () => {
      demo.dataset.step = button.dataset.demoStep;
      for (const step of demo.querySelectorAll('[data-demo-step]')) {
        step.setAttribute('aria-pressed', String(step === button));
      }
      demo.querySelector('[data-demo-status]').textContent = button.querySelector('strong').textContent;
    });
  }
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const output = button.closest('.command-card').querySelector('.copy-status');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(button.dataset.copy);
      output.textContent = `${button.dataset.copy} хуулагдлаа.`;
    } catch {
      output.textContent = 'Хуулж чадсангүй. Командыг сонгоод Ctrl+C дарна уу.';
    }
  });
}

const search = document.querySelector('#command-search');
if (search) {
  const cards = [...document.querySelectorAll('#command-list [data-command]')];
  const groups = [...document.querySelectorAll('#command-list .command-group')];
  const filter = () => {
    const query = search.value.normalize('NFKC').toLocaleLowerCase('mn-MN').trim();
    let count = 0;
    for (const card of cards) {
      const matches = card.dataset.command.normalize('NFKC').toLocaleLowerCase('mn-MN').includes(query);
      card.hidden = !matches;
      if (matches) count++;
    }
    for (const group of groups) group.hidden = !group.querySelector('[data-command]:not([hidden])');
    document.querySelector('#command-result').textContent = `${count} команд${query ? ' олдлоо' : ''}`;
    document.querySelector('#command-empty').hidden = count !== 0;
  };
  search.addEventListener('input', filter);
  filter();
}

// Keep native table semantics and explicit labels when rows become mobile records.
for (const table of document.querySelectorAll('.mobile-records table')) {
  table.setAttribute('role', 'table');
  table.tHead?.setAttribute('role', 'rowgroup');
  table.tBodies[0].setAttribute('role', 'rowgroup');
  for (const header of table.querySelectorAll('thead th')) header.setAttribute('role', 'columnheader');
  const labels = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim() || 'Үйлдэл');
  const labelRows = () => {
    for (const row of table.querySelectorAll('tbody tr')) {
      row.setAttribute('role', 'row');
      for (let index = 0; index < row.cells.length; index++) {
        const cell = row.cells[index];
        cell.setAttribute('role', 'cell');
        if (cell.colSpan === 1) cell.dataset.label = labels[index] || 'Мэдээлэл';
      }
    }
  };
  labelRows();
  new MutationObserver(labelRows).observe(table.tBodies[0], { childList: true, subtree: true });
}

// Phones start with long reference blocks closed. Wide screens and pages without script keep them open.
const narrow = window.matchMedia('(max-width: 760px)');
for (const details of document.querySelectorAll('.responsive-disclosure')) {
  let narrowOpen = false;
  const sync = () => {
    if (narrow.matches && details.contains(document.activeElement)) narrowOpen = true;
    details.open = narrow.matches ? narrowOpen : true;
  };
  details.addEventListener('toggle', () => {
    if (narrow.matches) narrowOpen = details.open;
  });
  narrow.addEventListener('change', sync);
  sync();
}
