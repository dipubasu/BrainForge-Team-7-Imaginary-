const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
    ? 'https://backend-xi-tan.vercel.app/api'
    : 'http://localhost:4000/api');

const CATEGORY_SLUGS = {
  'Road': 'road',
  'Waste': 'waste',
  'Streetlight': 'streetlight',
  'Water / Drain': 'waterlogging',
  'Public Space': 'public_space',
};

export function getToken() {
  return localStorage.getItem('nagarsetu_token');
}

export function setToken(token) {
  if (token) localStorage.setItem('nagarsetu_token', token);
  else localStorage.removeItem('nagarsetu_token');
}

function normalizeBody(path, options) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body;

  // Map frontend form field names to backend contract.
  if (typeof body === 'string' && body.startsWith('{')) {
    try {
      const json = JSON.parse(body);
      if (path === '/auth/login' && !json.phone_or_email) {
        json.phone_or_email = json.identifier || json.email || json.phone;
      } else if (path === '/auth/register' && !json.phone_or_email) {
        json.phone_or_email = json.email || json.phone;
      } else {
        return options;
      }
      return { ...options, body: JSON.stringify(json) };
    } catch { /* leave body unchanged */ }
  }

  if (body instanceof FormData && path === '/issues' && method === 'POST') {
    const cat = body.get('category');
    const slug = CATEGORY_SLUGS[cat] || (typeof cat === 'string' ? cat.toLowerCase().replace(/\s*\/\s*|\s+/g, '_') : '');
    if (slug && !body.get('category_slug')) body.set('category_slug', slug);
  }
  return options;
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const normalized = normalizeBody(path, options);
  const isFormData = normalized.body instanceof FormData;

  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...normalized.headers,
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...normalized,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // Backend duplicate payload is { duplicates: [...] }; frontend expects { duplicate }.
    if (res.status === 409 && Array.isArray(data.duplicates) && data.duplicates.length && !data.duplicate) {
      data.duplicate = {
        id: data.duplicates[0].id,
        description: data.duplicates[0].description,
        status: data.duplicates[0].status,
        distance_m: data.duplicates[0].distance_m,
      };
    }
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}
