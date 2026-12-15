import {
  supabase, configured, $, el, show, say, explain, wireNav,
  formatMachine, date, statusPill, KIND_MN, EDITION_MN, ROLE_MN, PERPETUAL_UNTIL,
  initPortalUX, busyAction, tableLoader, licencePill,
} from './portal.js';

let me = null;        // { id, role }
let canWrite = false; // admin AND aal2 — the database enforces the same rule
let primeLeft = null;  // Prime seats left of 10; the database enforces the cap

let adminEpoch = 0; // гарах, сесс дуусах бүрд нэмэгдэнэ — хуучирсан хариу юу ч бичихгүй

async function loadPrimeLeft() {
  const run = adminEpoch;
  try {
    const { data, error } = await supabase.rpc('prime_remaining');
    if (run !== adminEpoch) return;
    primeLeft = error ? null : data;
  } catch {
    if (run !== adminEpoch) return;
    primeLeft = null;
  }
  $('#prime-left').textContent = primeLeft === null
    ? 'Prime лицензийн үлдэгдлийг уншиж чадсангүй.'
    : `Prime: ${primeLeft} / 10 үлдсэн`;
}

/* Захын төлвүүд (Astra, 2026-10-13): сесс дуусах, гарах, хэрэглэгч солигдох, aal2 алдагдах. */
function closeConsole() {
  ++adminEpoch;
  canWrite = false;
  me = null;
  factorId = null;
  show($('#console'), false);
  show($('#mfa'), false);
  $('#mfa-qr').removeAttribute('src');
  $('#mfa-secret').textContent = '';
  $('#mfa-code').value = '';
  show($('#gate'), true);
  $('#gate').replaceChildren(
    'Нэвтрэлт эсвэл баталгаажуулалт хүчингүй болсон байна. ',
    el('a', { href: 'account.html' }, 'Дахин нэвтрэх'),
    ' эсвэл мэдээллээ шинэчилнэ үү.',
  );
}

async function start() {
  const run = adminEpoch;
  if (!configured) { $('#gate').textContent = 'Портал хараахан тохируулагдаагүй байна.'; return; }
  const session = await wireNav();
  if (run !== adminEpoch) return;
  if (!session) {
    $('#gate').replaceChildren('Эхлээд ', el('a', { href: 'account.html' }, 'нэвтэрнэ'), ' үү.');
    return;
  }
  const { data: profile, error: profileError } = await supabase.from('profiles').select('id, role').eq('id', session.user.id).single();
  if (run !== adminEpoch) return;
  if (profileError) {
    $('#gate').textContent = `Профайлыг ачаалж чадсангүй. ${explain(profileError)}`;
    return;
  }
  if (!profile || !['viewer', 'admin'].includes(profile.role)) {
    $('#gate').replaceChildren(
      'Удирдлагын хэсэгт хандах эрхгүй байна. ',
      el('a', { href: 'account.html' }, 'Миний хуудас руу очих'),
    );
    return;
  }
  me = profile;

  if (me.role === 'admin') {
    const { data: aal, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (run !== adminEpoch) return;
    if (error) throw error;
    if (aal?.currentLevel !== 'aal2') { show($('#gate'), false); await startMfa(); return; }
    canWrite = true;
  }
  openConsole();
}

/* ------------------------------------------------------------------ TOTP -- */

let factorId = null;

async function startMfa() {
  const run = adminEpoch;
  show($('#mfa'), true);
  show($('#mfa-enroll'), false);
  factorId = null;

  const form = $('#mfa-form');
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  form.onsubmit = (event) => {
    if (!factorId) {
      event.preventDefault();
      return;
    }
    return verifyMfa(event);
  };

  say($('#mfa-msg'), 'Баталгаажуулалтыг бэлдэж байна…');

  try {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (run !== adminEpoch) return;
    if (error) throw error;

    const verified = (data?.totp ?? []).find((f) => f.status === 'verified');
    if (verified) {
      factorId = verified.id;
    } else {
      const { data: enrolled, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `zlw-${Date.now()}`,
      });
      if (run !== adminEpoch) return;
      if (enrollError) throw enrollError;
      $('#mfa-qr').src = enrolled.totp.qr_code;
      $('#mfa-secret').textContent = enrolled.totp.secret;
      show($('#mfa-enroll'), true);
      factorId = enrolled.id;
    }

    submit.disabled = false;
    say($('#mfa-msg'), verified
      ? 'Баталгаажуулах аппынхаа 6 оронтой кодыг оруулна уу.'
      : 'QR код эсвэл нууц түлхүүрийг аппдаа нэмээд, үүссэн 6 оронтой кодыг оруулна уу.');
    $('#mfa-code').focus();
  } catch (error) {
    factorId = null;
    say($('#mfa-msg'),
      `Баталгаажуулалтыг бэлдэж чадсангүй. ${explain(error)} Хуудсыг дахин ачаална уу.`,
      'err');
  }
}

async function verifyMfa(event) {
  event.preventDefault();
  const submit = $('#mfa-form button[type="submit"]');
  if (!factorId || submit.disabled) return;
  const run = adminEpoch;

  submit.disabled = true;
  say($('#mfa-msg'), 'Шалгаж байна…');

  try {
    const code = $('#mfa-code').value.trim();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (run !== adminEpoch) return;
    if (error) throw error;

    $('#mfa-code').value = '';
    $('#mfa-qr').removeAttribute('src');
    $('#mfa-secret').textContent = '';
    show($('#mfa'), false);
    canWrite = true;
    openConsole();
    $('#console [role="tab"][aria-selected="true"]').focus();
  } catch (error) {
    say($('#mfa-msg'),
      `Баталгаажуулж чадсангүй. ${explain(error) || 'Дахин оролдоно уу.'}`,
      'err');
  } finally {
    submit.disabled = false;
  }
}

/* --------------------------------------------------------------- console -- */

function openConsole() {
  show($('#gate'), false);
  show($('#console'), true);
  $('#mode').textContent = canWrite ? 'Админ — 2 шаттай баталгаажсан.' : 'Харах эрхтэй — өөрчлөлт хийх боломжгүй.';
  const tablist = $('#console [role="tablist"]');
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = [...document.querySelectorAll('#console [role="tabpanel"]')];

  function activateTab(tab, moveFocus = false) {
    for (const item of tabs) {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
    }
    for (const panel of panels) {
      panel.hidden = panel.id !== tab.getAttribute('aria-controls');
    }
    if (moveFocus) tab.focus();
    if (tab.dataset.tab === 'audit') loadAudit();
  }

  for (const tab of tabs) {
    tab.onclick = () => activateTab(tab);
    tab.onkeydown = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

      const index = tabs.indexOf(tab);
      let next;

      switch (event.key) {
        case 'ArrowLeft':
          next = (index - 1 + tabs.length) % tabs.length;
          break;
        case 'ArrowRight':
          next = (index + 1) % tabs.length;
          break;
        case 'Home':
          next = 0;
          break;
        case 'End':
          next = tabs.length - 1;
          break;
        default:
          return;
      }

      event.preventDefault();
      activateTab(tabs[next], true);
    };
  }

  activateTab(tabs.find(tab => tab.getAttribute('aria-selected') === 'true') ?? tabs[0]);
  loadPrimeLeft().then(() => loadRequests());
  loadUsers();
  loadLicences();
  loadAudit();
}

/* Хүснэгтийн мөр 1280 px-ээс нарийн дэлгэцэд шошготой карт болно (Astra, 2026-12-15).
   Олон хэсэгтэй нүд нэг боодолтой байж, шошгын хажууд нэг л зүйл болж байрлана. */
const wrap = (...children) => el('div', { class: 'record-value' }, ...children);

/* Имэйлийг «@»-ийн дараа хугална, үсгийн дундуур биш. Хоёр хэсэг нь inline-block тул багтахгүй
   хэсэг бүтнээрээ дараагийн мөрөнд шилжинэ; хэсэг өөрөө баганаас урт бол цэгийн дараа хугарна.
   <wbr> нь хуулсан бичвэрт тэмдэгт нэмэхгүй. */
function emailText(value) {
  const [local, domain] = String(value || '').split(/@(.*)/s);
  const part = (text) => el('span', { class: 'email-part' },
    (text.match(/[^.]+\.*|\.+/g) || []).flatMap((piece, index) => [index ? el('wbr') : null, piece]));
  return domain === undefined ? [part(local)] : [part(`${local}@`), el('wbr'), part(domain)];
}

/* Хүнийг мөр мөрөөр: имэйл, нэр, байгууллага. Өмнө нь «·»-оор залгасан нэг бичвэр байсан тул
   нарийн баганад имэйл үсгийн дундуур хугарч, мөр «·»-оор эхэлдэг байв. */
function person(p) {
  if (!p) return null;
  return wrap(
    el('span', { class: 'person-email' }, emailText(p.email)),
    p.full_name ? el('span', { class: 'person-detail' }, p.full_name) : null,
    p.organization ? el('span', { class: 'person-detail' }, p.organization) : null,
  );
}

/* Дугаарыг зураасын дараа л хугална: «3F2A-91C0-» / «7B4E-D218», үсгийн дундуур биш. */
function idCell(value) {
  const parts = String(value || '').match(/[^-]+-?/g) || ['—'];
  return el('td', { class: 'mono' }, wrap(parts.flatMap((part, index) => [
    el('span', { class: 'id-group' }, part),
    index < parts.length - 1 ? el('wbr') : null,
  ])));
}

/* Баганын нэрийг нүд бүрд data-label болгож, block болсон хүснэгтийн утгыг role-оор хадгална. */
function labelRecords(body) {
  const table = body.closest('table');
  const labels = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
  table.tHead.setAttribute('role', 'rowgroup');
  body.setAttribute('role', 'rowgroup');
  for (const header of table.tHead.querySelectorAll('th')) header.setAttribute('role', 'columnheader');
  for (const row of body.rows) {
    row.setAttribute('role', 'row');
    [...row.cells].forEach((cell, index) => {
      cell.setAttribute('role', 'cell');
      if (cell.colSpan === 1 && !cell.dataset.label) cell.dataset.label = labels[index] ?? '';
    });
  }
}

async function loadRequests(current = () => true) {
  const { data, error } = await supabase.from('requests')
    .select('id, created_at, kind, machine_id, note, status, decision_note, profiles!requests_user_id_fkey(email, full_name, organization)')
    .order('status', { ascending: false }).order('created_at', { ascending: false }).limit(200);
  if (!current()) return;
  if (error) throw error;
  const body = $('#requests');
  body.replaceChildren();
  const pendingFirst = [...data].sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
  if (!pendingFirst.length) { body.append(el('tr', {}, el('td', { colspan: 7, class: 'muted' }, 'Хүсэлт алга.'))); }
  for (const r of pendingFirst) {
    const notes = [
      r.note ? el('p', {}, `Хүсэлтийн тайлбар: ${r.note}`) : null,
      r.decision_note ? el('p', {}, `Шийдвэрийн тайлбар: ${r.decision_note}`)
        : r.status === 'rejected' ? el('p', { class: 'muted' }, 'Татгалзсан шалтгаан бичээгүй.') : null,
    ].filter(Boolean);
    body.append(el('tr', {},
      el('td', { class: 'record-date' }, date(r.created_at)),
      el('td', {}, person(r.profiles)),
      el('td', {}, KIND_MN[r.kind] ?? r.kind),
      idCell(formatMachine(r.machine_id)),
      el('td', { class: 'record-wide' }, notes.length ? wrap(notes) : null),
      el('td', {}, statusPill(r.status)),
      el('td', { class: 'record-wide' }, r.status === 'pending' && canWrite ? approvalControls(r) : null),
    ));
  }
  labelRecords(body);
}

/* Батлах хэсэг (Astra, 2026-12-15). Шинэ хүсэлтэд анхдагч нь 30 хоногийн туршилт; сунгалтад
   төрлийг заавал сонгоно — хүсэлт өөрөө аль төрлийг хүссэнийг хэлдэггүй. Хоногийн талбар зөвхөн
   туршилтад; бусад төрөлд тогтмол хугацааг бичвэрээр харуулна. Сервер рүү явах зүйл хэвээр:
   { request_id, days, edition } — days-ийг зөвхөн туршилтад хэрэглэнэ. */
function approvalControls(r) {
  const days = el('input', {
    type: 'number', min: 1, max: 3660, step: 1, value: 30, inputmode: 'numeric', required: true,
    class: 'trial-days approval-days',
  });
  const edition = el('select', { required: true, class: 'approval-edition' },
    el('option', { value: '', disabled: true }, 'Төрөл сонгоно уу'),
    el('option', { value: 'trial' }, 'Туршилтын'),
    el('option', { value: 'subscription' }, 'Захиалгат · 365 хоног'),
    el('option', { value: 'prime', disabled: primeLeft !== null && primeLeft <= 0 }, 'Prime · хугацаагүй'));
  edition.value = r.kind === 'new' ? 'trial' : '';

  const durationLabel = el('span', {}, 'Хоног');
  const fixedDuration = el('output', { class: 'approval-duration' });
  const help = el('p', { class: 'approval-help', 'aria-live': 'polite', 'aria-atomic': 'true' });

  const approveButton = el('button', {
    class: 'btn btn-sun',
    type: 'button',
    onclick: () => {
      const chosen = edition.value;
      if (!['trial', 'subscription', 'prime'].includes(chosen)) {
        edition.setCustomValidity('Лицензийн төрөл сонгоно уу.');
        edition.reportValidity();
        return undefined;
      }
      edition.setCustomValidity('');
      let approvedDays = chosen === 'subscription' ? 365 : 30;
      if (chosen === 'trial') {
        approvedDays = Number(days.value);
        const valid = days.value.trim() !== '' && Number.isInteger(approvedDays) && approvedDays >= 1 && approvedDays <= 3660;
        days.setCustomValidity(valid ? '' : 'Хоногийг 1–3660 бүхэл тоогоор оруулна уу.');
        if (!days.reportValidity()) return undefined;
      }
      return approve(r.id, approvedDays, chosen);
    },
  }, 'Батлах');
  const rejectButton = el('button', { class: 'btn btn-line', type: 'button', onclick: () => reject(r.id) }, 'Татгалзах');

  const sync = () => {
    const chosen = edition.value;
    const trial = chosen === 'trial';
    days.hidden = !trial;
    days.disabled = !trial;
    days.required = trial;
    fixedDuration.hidden = trial;
    durationLabel.textContent = trial ? 'Хоног' : 'Хугацаа';
    fixedDuration.textContent = chosen === 'subscription' ? '365 хоног' : chosen === 'prime' ? 'Хугацаагүй' : '—';
    help.textContent = trial ? 'Анхны лицензийн ердийн хугацаа: 30 хоног.'
      : chosen === 'subscription' ? 'Хугацаа тогтмол: 365 хоног.'
        : chosen === 'prime' ? `Prime: ${primeLeft ?? 'тодорхойгүй'} үлдсэн. Буцаах боломжгүй.`
          : 'Олгох лицензийн төрлийг сонгоно уу.';
    approveButton.disabled = chosen === '';
  };
  edition.addEventListener('change', () => {
    edition.setCustomValidity('');
    days.setCustomValidity('');
    sync();
  });
  days.addEventListener('input', () => days.setCustomValidity(''));
  sync();

  return el('div', { class: 'actions request-approval' },
    el('label', { class: 'approval-field' }, el('span', {}, 'Олгох лиценз'), edition),
    el('label', { class: 'approval-field' }, durationLabel, days, fixedDuration),
    help,
    el('div', { class: 'approval-buttons' }, approveButton, rejectButton));
}

async function adminAction(messageSelector, task) {
  if (!canWrite) {
    say($(messageSelector), 'Өөрчлөлт хийхийн тулд админы эрх, 2 шаттай баталгаажуулалт шаардлагатай.', 'err');
    return;
  }
  const run = adminEpoch;
  await busyAction($('#console'), $(messageSelector), () => task(() => run === adminEpoch && canWrite));
}

const CHECK_BEFORE_RETRY = ' Дахин батлахаас өмнө мэдээллээ шинэчилж, хүсэлт болон лицензийг шалгана уу.';

async function approve(id, days, edition) {
  await adminAction('#requests-msg', async (current) => {
    if (edition === 'trial' && (!Number.isInteger(days) || days < 1 || days > 3660)) {
      throw new Error('Хоногийг 1–3660 хооронд бүхэл тоогоор оруулна уу.');
    }
    if (edition === 'prime' && !confirm(`Prime лиценз хугацаагүй бөгөөд буцааж авах боломжгүй. ${primeLeft ?? '?'} үлдснээс 1-ийг олгох уу?`)) return;

    say($('#requests-msg'), 'Лиценз гаргаж байна…');
    let result;
    try {
      result = await supabase.functions.invoke('approve-request', { body: { request_id: id, days, edition } });
    } catch (error) {
      if (!current()) return;
      // Сүлжээ тасарсан: сервер амжсан эсэх тодорхойгүй — автоматаар давтахгүй.
      throw new Error(explain(error) + CHECK_BEFORE_RETRY);
    }
    if (!current()) return;

    const { data, error } = result;
    if (error || data?.error) {
      let detail = typeof data?.error === 'string' ? data.error : '';
      if (!detail && error?.context?.json) {
        try {
          const payload = await error.context.json();
          if (typeof payload?.error === 'string') detail = payload.error;
        } catch { /* хариу JSON биш */ }
      }
      if (!current()) return;
      throw new Error(explain({ message: detail || error?.message || '', status: error?.context?.status ?? error?.status })
        + CHECK_BEFORE_RETRY);
    }

    const licence = data?.license;
    if (!licence) throw new Error('Серверийн хариуг баталгаажуулж чадсангүй.' + CHECK_BEFORE_RETRY);
    await loadPrimeLeft();
    const refreshed = await Promise.all([loadRequests(), loadLicences()]);
    if (!current()) return;
    const until = licence.valid_until === PERPETUAL_UNTIL ? 'хугацаагүй' : licence.valid_until;
    say($('#requests-msg'),
      `${licence.no} олголоо (${licence.valid_from} — ${until}).`
        + (refreshed.every(Boolean) ? '' : ' Жагсаалтыг бүрэн шинэчилж чадсангүй — мэдээллээ шинэчилнэ үү.'),
      'ok');
  });
}

async function reject(id) {
  await adminAction('#requests-msg', async (current) => {
    const reason = prompt('Татгалзсан шалтгаан (хэрэглэгчид харагдана):', '');
    if (reason === null) return;
    say($('#requests-msg'), 'Шийдвэр хадгалж байна…');
    const { error } = await supabase.from('requests')
      .update({ status: 'rejected', decision_note: reason.slice(0, 300) }).eq('id', id);
    if (!current()) return;
    if (error) throw error;
    const refreshed = await loadRequests();
    if (!current()) return;
    say($('#requests-msg'), refreshed ? 'Татгалзлаа.' : 'Татгалзлаа. Жагсаалтыг шинэчилж чадсангүй.', 'ok');
  });
}

async function loadUsers(current = () => true) {
  const { data, error } = await supabase.from('profiles')
    .select('id, email, full_name, organization, affiliation, role, created_at').order('created_at', { ascending: false });
  if (!current()) return;
  if (error) throw error;
  const body = $('#users');
  body.replaceChildren();
  for (const p of data) {
    let roleCell = ROLE_MN[p.role] ?? p.role;
    // The admin role is given and taken only by the database owner (20261014000000_admin_cap.sql),
    // so it is neither offered here nor editable on an admin's row.
    if (canWrite && p.id !== me.id && p.role !== 'admin') {
      roleCell = el('select', { 'aria-label': 'Эрх', onchange: (e) => setRole(p.id, e.target.value) },
        ...['user', 'viewer'].map((r) => el('option', { value: r, selected: r === p.role }, ROLE_MN[r])));
    }
    body.append(el('tr', {},
      el('td', {}, wrap(emailText(p.email))), el('td', {}, p.full_name),
      el('td', {}, p.affiliation === 'company' ? 'Компани' : p.affiliation === 'student' ? 'Оюутан' : '—'),
      el('td', {}, p.organization),
      el('td', { class: 'record-date' }, date(p.created_at)),
      // Сонгох талбартай нүдний дотор зай өөр: талбарын төв бичвэрийн эхний мөртэй нэг шулуунд.
      el('td', { class: roleCell instanceof Node ? 'cell-control' : null }, roleCell)));
  }
  labelRecords(body);
}

async function setRole(id, role) {
  await adminAction('#users-msg', async (current) => {
    say($('#users-msg'), 'Эрх өөрчилж байна…');
    const { error } = await supabase.from('profiles').update({ role }).eq('id', id);
    if (!current()) return;
    if (error) { await loadUsers(); throw error; }
    const refreshed = await loadUsers();
    if (!current()) return;
    say($('#users-msg'), refreshed ? 'Эрхийг өөрчиллөө.' : 'Эрхийг өөрчиллөө. Жагсаалтыг шинэчилж чадсангүй.', 'ok');
  });
}

async function loadLicences(current = () => true) {
  const { data, error } = await supabase.from('licenses')
    .select('id, no, machine_id, edition, valid_from, valid_until, status, revoked_reason, profiles(email, full_name, organization)')
    .order('created_at', { ascending: false }).limit(500);
  if (!current()) return;
  if (error) throw error;
  const body = $('#licenses');
  body.replaceChildren();
  for (const l of data) {
    const canRevoke = l.status === 'active' && canWrite;
    const action = canRevoke
      ? el('div', { class: 'actions' },
        el('button', { class: 'btn btn-line', type: 'button', onclick: () => revoke(l.id, l.no) }, 'Цуцлах'))
      : (l.revoked_reason || null);
    const until = l.valid_until === PERPETUAL_UNTIL
      ? el('span', {}, 'хугацаагүй')
      : el('time', { datetime: date(l.valid_until) }, date(l.valid_until));
    body.append(el('tr', {},
      idCell(l.no), el('td', {}, person(l.profiles)),
      idCell(formatMachine(l.machine_id)), el('td', {}, EDITION_MN[l.edition] ?? l.edition),
      el('td', { class: 'record-period' }, wrap(
        el('span', { class: 'record-from' }, el('time', { datetime: date(l.valid_from) }, date(l.valid_from)), ' —'), ' ', until)),
      el('td', {}, licencePill(l)),
      // Цуцлагдсан мөрөнд энэ нүд шалтгааныг харуулна — картад шошго нь түүнийгээ хэлнэ.
      el('td', { class: canRevoke ? 'record-wide cell-control' : 'record-wide', 'data-label': canRevoke ? null : 'Цуцалсан шалтгаан' }, action)));
  }
  labelRecords(body);
}

/* ------------------------------------------------------------ audit log -- */

const AUDIT_MN = {
  'request.create': 'Хүсэлт үүссэн',
  'request.approved': 'Хүсэлт батлагдсан',
  'request.rejected': 'Хүсэлт татгалзсан',
  'license.issue': 'Лиценз олгосон',
  'license.revoked': 'Лиценз цуцалсан',
  'license.active': 'Лиценз идэвхжсэн',
  'license.delete': 'Лиценз устгасан',
  'profile.role': 'Эрх өөрчилсөн',
};
const ENTITY_MN = { request: 'Хүсэлт', license: 'Лиценз', profile: 'Хэрэглэгч' };
const ROLE_SOURCE_MN = { service_role: 'Систем (лиценз гаргагч)', postgres: 'SQL Editor' };

const stamp = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ulaanbaatar', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const when = (value) => stamp.format(new Date(value)).replace(',', '');

function auditDetails(row) {
  const d = row.details ?? {};
  const parts = [];
  if (d.no) parts.push(d.no);
  if (d.edition) parts.push(EDITION_MN[d.edition] ?? d.edition);
  if (d.valid_until) parts.push(`${d.valid_until === PERPETUAL_UNTIL ? 'хугацаагүй' : `${date(d.valid_until)} хүртэл`}`);
  if (d.kind) parts.push(d.kind === 'renewal' ? 'сунгалт' : 'шинэ');
  if (d.machine_id) parts.push(formatMachine(d.machine_id));
  if (row.action === 'profile.role') parts.push(`${d.email ?? ''} ${ROLE_MN[d.from] ?? d.from} → ${ROLE_MN[d.to] ?? d.to}`.trim());
  if (d.reason) parts.push(`Шалтгаан: ${d.reason}`);
  if (d.note) parts.push(`Тайлбар: ${d.note}`);
  return parts.join(' · ');
}

async function loadAudit(current = () => true) {
  const body = $('#audit');
  const [{ data, error }, { data: people, error: peopleError }] = await Promise.all([
    supabase.from('audit_log')
      .select('id, at, actor, db_role, action, entity, entity_id, details')
      .order('id', { ascending: false }).limit(200),
    supabase.from('profiles').select('id, email'),
  ]);
  if (!current()) return;
  if (error) throw error;
  if (peopleError) throw peopleError;
  body.replaceChildren();
  const emailOf = new Map((people ?? []).map((p) => [p.id, p.email]));
  for (const row of data) {
    const actorEmail = row.actor && emailOf.get(row.actor);
    const actor = actorEmail ? wrap(emailText(actorEmail)) : (ROLE_SOURCE_MN[row.db_role] ?? row.db_role);
    const [day, clock] = when(row.at).split(' ');
    body.append(el('tr', {},
      el('td', { class: 'mono record-timestamp' }, wrap(el('time', {}, day), ' ', el('time', {}, clock ?? ''))),
      el('td', {}, actor),
      el('td', {}, AUDIT_MN[row.action] ?? row.action),
      el('td', {}, `${ENTITY_MN[row.entity] ?? row.entity} #${row.entity_id}`),
      el('td', { class: 'record-wide' }, auditDetails(row) || null)));
  }
  labelRecords(body);
}

async function revoke(id, no) {
  await adminAction('#licenses-msg', async (current) => {
    const reason = prompt(`${no}-ыг цуцлах шалтгаан:`, '');
    if (reason === null) return;
    say($('#licenses-msg'), 'Цуцлалтыг хадгалж байна…');
    const { error } = await supabase.from('licenses')
      .update({ status: 'revoked', revoked_reason: reason.slice(0, 300) }).eq('id', id);
    if (!current()) return;
    if (error) throw error;
    const refreshed = await loadLicences();
    if (!current()) return;
    say($('#licenses-msg'), refreshed ? `${no} цуцлагдлаа.` : `${no} цуцлагдлаа. Жагсаалтыг шинэчилж чадсангүй.`, 'ok');
  });
}

loadRequests = tableLoader(loadRequests, '#requests', '#requests-msg', 7, () => adminEpoch);
loadUsers = tableLoader(loadUsers, '#users', '#users-msg', 6, () => adminEpoch);
loadLicences = tableLoader(loadLicences, '#licenses', '#licenses-msg', 7, () => adminEpoch);
loadAudit = tableLoader(loadAudit, '#audit', '#audit-msg', 5, () => adminEpoch);

initPortalUX();
window.addEventListener('portal-session-expired', closeConsole);
if (configured) {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (me && session && session.user.id !== me.id)) { closeConsole(); return; }
    if (event === 'TOKEN_REFRESHED' && me?.role === 'admin' && canWrite) {
      setTimeout(async () => {
        const run = adminEpoch;
        try {
          const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (run === adminEpoch && (error || data?.currentLevel !== 'aal2')) closeConsole();
        } catch {
          if (run === adminEpoch) closeConsole();
        }
      }, 0);
    }
  });
}

start().catch((error) => {
  show($('#gate'), true);
  $('#gate').textContent = explain(error);
  say($('#portal-msg'), 'Холболтоо шалгаад мэдээллээ шинэчилнэ үү.');
});
