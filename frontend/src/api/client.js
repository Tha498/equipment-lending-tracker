const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    throw new ApiError(
      0,
      'Unable to reach the server. Please make sure the backend API is running.'
    );
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json();
  }

  if (!response.ok) {
    const message =
      payload?.error ||
      payload?.message ||
      `Request failed with status ${response.status}.`;
    throw new ApiError(response.status, message, payload?.details || null);
  }

  return payload;
}

function buildQueryString(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const equipmentApi = {
  list(params = {}) {
    return request(`/api/equipment${buildQueryString(params)}`);
  },
  create(data) {
    return request('/api/equipment', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  update(id, data) {
    return request(`/api/equipment/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  remove(id) {
    return request(`/api/equipment/${id}`, {
      method: 'DELETE',
    });
  },
};

export const loansApi = {
  list(params = {}) {
    return request(`/api/loans${buildQueryString(params)}`);
  },
  create(data) {
    return request('/api/loans', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  returnLoan(id) {
    return request(`/api/loans/${id}/return`, {
      method: 'PATCH',
    });
  },
};
