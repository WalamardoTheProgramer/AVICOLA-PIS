let csrfToken = null;

async function request(path, options = {}) {
  const headers = new Headers(options.headers ?? {});
  if (options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (csrfToken && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(options.method ?? 'GET')) {
    headers.set('X-CSRF-Token', csrfToken);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error ?? `Error HTTP ${response.status}`);
  }

  if (payload.csrf_token) {
    csrfToken = payload.csrf_token;
  }
  return payload;
}

export const api = {
  async login(email, password) {
    const csrf = await request('/api/auth/csrf');
    csrfToken = csrf.csrf_token;
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  currentUser: () => request('/api/auth/me'),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  finca: () => request('/api/fincas'),
  lots: (fincaId) => request(`/api/fincas/${fincaId}/lotes`),
  galpones: (fincaId) => request(`/api/fincas/${fincaId}/galpones`),
  geneticLines: (fincaId) => request(`/api/fincas/${fincaId}/lineas-geneticas`),
  createLot: (fincaId, lot) => request(`/api/fincas/${fincaId}/lotes`, {
    method: 'POST',
    body: JSON.stringify(lot),
  }),
  closeLot: (fincaId, lotId) => request(`/api/fincas/${fincaId}/lotes/${lotId}`, {
    method: 'PATCH',
    body: JSON.stringify({ estado: 'CERRADO' }),
  }),
  actionPlans: (fincaId) => request(`/api/fincas/${fincaId}/planes-accion`),
  createActionPlan: (fincaId, plan) => request(
    `/api/fincas/${fincaId}/planes-accion`,
    {
      method: 'POST',
      body: JSON.stringify(plan),
    },
  ),
  updateActionPlan: (fincaId, planId, estado) => request(
    `/api/fincas/${fincaId}/planes-accion/${planId}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    },
  ),
  indicators: (fincaId, lotId) => request(
    `/api/fincas/${fincaId}/lotes/${lotId}/indicadores`,
  ),
  deviations: (fincaId, lotId) => request(
    `/api/fincas/${fincaId}/lotes/${lotId}/desviaciones`,
  ),
  weighings: (fincaId, lotId) => request(
    `/api/fincas/${fincaId}/lotes/${lotId}/pesajes`,
  ),
  createWeighing: (fincaId, lotId, record) => request(
    `/api/fincas/${fincaId}/lotes/${lotId}/pesajes`,
    {
      method: 'POST',
      body: JSON.stringify(record),
    },
  ),
  events: (fincaId, lotId) => request(
    `/api/fincas/${fincaId}/lotes/${lotId}/eventos-sanitarios`,
  ),
  createEvent: (fincaId, lotId, record) => request(
    `/api/fincas/${fincaId}/lotes/${lotId}/eventos-sanitarios`,
    {
      method: 'POST',
      body: JSON.stringify(record),
    },
  ),
  users: (fincaId) => request(`/api/fincas/${fincaId}/usuarios`),
  createWorker: (fincaId, worker) => request(`/api/fincas/${fincaId}/usuarios`, {
    method: 'POST',
    body: JSON.stringify(worker),
  }),
  setUserActive: (fincaId, userId, active) => request(
    `/api/fincas/${fincaId}/usuarios/${userId}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ activo: active }),
    },
  ),
  createDailyRecord: (fincaId, lotId, record) => request(
    `/api/fincas/${fincaId}/lotes/${lotId}/registros-diarios`,
    {
      method: 'POST',
      body: JSON.stringify(record),
    },
  ),
  jarvisContext: (fincaId) => request(`/api/fincas/${fincaId}/jarvis-context`),
  recommendations: (fincaId) => request(`/api/fincas/${fincaId}/recomendaciones-ia`),
  createRecommendation: (fincaId, payload) => request(
    `/api/fincas/${fincaId}/recomendaciones-ia`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  ),
  toggleRecommendation: (fincaId, recId, applied) => request(
    `/api/fincas/${fincaId}/recomendaciones-ia/${recId}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ aplicada_por_finca: applied }),
    },
  ),
};
