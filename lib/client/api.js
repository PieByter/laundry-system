export async function apiFetch(path, options = {}) {
  const config = { credentials: 'same-origin', cache: 'no-store', ...options };
  if (config.body && typeof config.body !== 'string') {
    config.headers = { ...(config.headers || {}), 'Content-Type': 'application/json' };
    config.body = JSON.stringify(config.body);
  }
  const response = await fetch(`/api${path}`, config);
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    if (response.status === 401 && !String(path).startsWith('/auth/') && typeof window !== 'undefined') {
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    const error = new Error(data?.error || `Terjadi kesalahan (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}
