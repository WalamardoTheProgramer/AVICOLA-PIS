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
  createDailyRecord: (fincaId, lotId, record) => request(
    `/api/fincas/${fincaId}/lotes/${lotId}/registros-diarios`,
    {
      method: 'POST',
      body: JSON.stringify(record),
    },
  ),
};
