// A teaching illustration, independent of the Civil 3D calculation engine.
export const WORKFLOW_STEPS = [
  { title: 'Трасс ба газрын зүслэг', input: 'Трассын polyline, газрын дагуу зүслэг.', command: 'ZLWCALC → ZLWPLACE', output: 'Тооцооны оролтоо бэлтгээд, ажиллах трасс ба эхлэл / төгсгөлийг сонгоно.', hint: 'Энэ жишээнд 600 м урт шулуун трасс, зохиомол газрын зүслэг ашиглав.' },
  { title: 'Тулгуурын байрлуулалт', input: 'Тооцооны оролт, газрын зүслэг, анкер ба завсрын тулгуурын сонголт.', command: 'ZLWPLACE', output: 'Байрлуулах хувилбарыг хянаж зөвшөөрсний дараа зураг дээр тулгуурууд гарна.', hint: 'Зураг дээрх A1, T2, T3, A4 тэмдэглэгээнээс сонгож үүргийг нь үзээрэй.' },
  { title: 'Профиль ба шалгалт', input: 'Байрлуулсан тулгуурууд, дамжуулагч ба тооцооны нөхцөл.', command: 'ZLWCHECK → ZLWREPORT', output: 'Профилийн шалгалтын мэдээлэл, Excel / Word тайлан. Илэрсэн зөрчлийг инженер нягтална.', hint: 'Утасны муруй нь ажиллагааг тайлбарлана. Энд унжилт, габаритын бодит тооцоо ажиллахгүй.' },
];

export const DEMO_TOWERS = [
  { name: 'A1 · Эхлэлийн анкер', station: '0+000', detail: 'Жишээ хэсгийн эхлэлийг тогтооно. Бодит зурагт анкерын марк, бэхэлгээний өндрийг төслийн нөхцөлөөр сонгоно.' },
  { name: 'T2 · Завсрын тулгуур', station: '0+200', detail: 'Хоёр анкерын хоорондох завсрын тулгуур. ZLWMOVE командаар зүүн хөршөөс нь хэмжсэн алслалтыг өөрчилж болно.' },
  { name: 'T3 · Завсрын тулгуур', station: '0+400', detail: 'Газрын зүслэгийн нам хэсэг дэх жишээ байрлал. Шилжүүлэхэд хөрш алслалтуудын профиль дахин зурагдана.' },
  { name: 'A4 · Төгсгөлийн анкер', station: '0+600', detail: 'Жишээ хэсгийн төгсгөл. Анкер ба завсрын тулгуурын үүргийг ялгаж, бодит байрлалыг тооцоогоор шалгана.' },
];

export function initWorkflow(root) {
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  const find = selector => root.querySelector(selector);
  const steps = [...root.querySelectorAll('[data-workflow-step]')];
  const towers = [...root.querySelectorAll('[data-tower]')];
  let current = 1;

  function selectTower(index) {
    const tower = DEMO_TOWERS[index];
    if (!tower || current < 2) return;
    for (const button of towers) button.setAttribute('aria-pressed', String(Number(button.dataset.tower) === index));
    root.dataset.selectedTower = String(index);
    find('[data-tower-title]').textContent = tower.name;
    find('[data-tower-station]').textContent = `Пикет ${tower.station} · үзүүлэнгийн байрлал`;
    find('[data-tower-detail]').textContent = tower.detail;
    find('[data-tower-info]').hidden = false;
  }

  function selectStep(step, announce = true) {
    const state = WORKFLOW_STEPS[step - 1];
    if (!state) return;
    current = step;
    root.dataset.stage = String(step);
    for (const button of steps) button.setAttribute('aria-pressed', String(Number(button.dataset.workflowStep) === step));
    for (const button of towers) { button.hidden = step < 2; button.setAttribute('aria-pressed', 'false'); }
    delete root.dataset.selectedTower;
    find('[data-tower-info]').hidden = true;
    find('[data-workflow-title]').textContent = state.title;
    find('[data-workflow-input]').textContent = state.input;
    find('[data-workflow-command]').textContent = state.command;
    find('[data-workflow-output]').textContent = state.output;
    find('[data-workflow-hint]').textContent = state.hint;
    find('[data-workflow-count]').textContent = `0${step} / 03`;
    find('[data-workflow-next]').textContent = step === 3 ? 'Эхнээс нь үзэх ↺' : 'Дараагийн алхам →';
    find('[data-workflow-description]').textContent = `${state.title}. ${state.output} Тайлбарласан жишээ; бодит тооцооны үр дүн биш.`;
    if (announce) find('[data-workflow-status]').textContent = `${step}-р алхам. ${state.title}`;
  }

  for (const button of steps) {
    button.addEventListener('click', () => selectStep(Number(button.dataset.workflowStep)));
    button.addEventListener('keydown', event => {
      const index = steps.indexOf(button);
      const next = event.key === 'ArrowRight' ? (index + 1) % 3 : event.key === 'ArrowLeft' ? (index + 2) % 3 : -1;
      if (next < 0) return;
      event.preventDefault(); steps[next].focus(); steps[next].click();
    });
  }
  for (const button of towers) button.addEventListener('click', () => selectTower(Number(button.dataset.tower)));
  find('[data-workflow-next]').addEventListener('click', () => selectStep(current % 3 + 1));
  find('[data-workflow-reset]').addEventListener('click', () => selectStep(1));
  selectStep(1, false);
  for (const button of root.querySelectorAll('button')) button.disabled = false;
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-workflow]').forEach(initWorkflow);
