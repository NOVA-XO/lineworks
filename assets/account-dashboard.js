// Display only. Licence entitlement and activation remain with the server / plug-in.
export function dashboardSummary(model, ready) {
  if (!ready) return { state: 'unknown', title: 'Мэдээлэл дутуу', expiry: '—', detail: 'Мэдээлэл шинэчлэх товчоор дахин ачаална уу.' };
  const licence = model.primary;
  if (!licence) return {
    state: model.pendingCount ? 'pending' : 'none',
    title: model.pendingCount ? 'Хүсэлт хянагдаж байна' : 'Лиценз олгогдоогүй',
    expiry: '—',
    detail: model.pendingCount ? `${model.pendingCount} хүсэлт хүлээгдэж байна.` : 'Дараагийн алхмаас лицензийн хүсэлтээ эхлүүлээрэй.',
  };
  const titles = { active: 'Лиценз хүчинтэй', expiring: 'Хугацаа дуусах дөхсөн', expired: 'Хугацаа дууссан', revoked: 'Лиценз цуцлагдсан', future: 'Хүчинтэй болохыг хүлээж байна' };
  return {
    state: licence.state,
    title: titles[licence.state] || 'Төлөв тодорхойгүй',
    expiry: licence.perpetual ? 'Хугацаагүй' : licence.valid_until,
    detail: licence.state === 'future' ? `${licence.valid_from}-ээс хүчинтэй.`
      : ['active', 'expiring'].includes(licence.state)
        ? licence.perpetual ? 'Хугацааны хязгааргүй лиценз.' : `${licence.daysLeft} хоног үлдсэн.`
        : 'Дараагийн алхмын зааврыг дагана уу.',
  };
}

export function renderDashboard(root, model, ready) {
  const summary = dashboardSummary(model, ready);
  root.dataset.state = summary.state;
  root.querySelector('[data-dashboard-state]').textContent = summary.title;
  root.querySelector('[data-dashboard-expiry]').textContent = summary.expiry;
  root.querySelector('[data-dashboard-detail]').textContent = summary.detail;
  root.querySelector('[data-dashboard-number]').textContent = ready && model.primary ? model.primary.no : '—';
  root.querySelector('[data-dashboard-pending]').textContent = ready ? String(model.pendingCount) : '—';
}
