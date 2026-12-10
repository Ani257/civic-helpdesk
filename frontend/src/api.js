const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const PASSCODE_STORAGE_KEY = 'adminPasscode';

export function getStoredAdminPasscode() {
  try {
    return sessionStorage.getItem(PASSCODE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAdminPasscode(passcode) {
  try {
    if (passcode) {
      sessionStorage.setItem(PASSCODE_STORAGE_KEY, passcode);
    } else {
      sessionStorage.removeItem(PASSCODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearStoredAdminPasscode() {
  setStoredAdminPasscode('');
}

function formatErrorDetail(detail, status) {
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim();
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        if (typeof item === 'string') return item;
        const field = Array.isArray(item?.loc)
          ? item.loc.filter((part) => part !== 'body').join('.')
          : '';
        const msg = item?.msg || item?.message || JSON.stringify(item);
        return field ? `${field}: ${msg}` : msg;
      })
      .join('; ');
  }
  if (detail && typeof detail === 'object') {
    return detail.message || detail.error || JSON.stringify(detail);
  }
  return `Request failed with status ${status}`;
}

async function request(endpoint, options = {}) {
  const { requireAdmin = false, headers = {}, body, ...rest } = options;
  const finalHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  if (requireAdmin) {
    const passcode = getStoredAdminPasscode();
    if (passcode && !finalHeaders['X-Admin-Passcode']) {
      finalHeaders['X-Admin-Passcode'] = passcode;
    }
  }

  const url = `${API_BASE}${endpoint}`;

  try {
    const response = await fetch(url, {
      ...rest,
      headers: finalHeaders,
      body: body !== undefined && typeof body === 'object' ? JSON.stringify(body) : body,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const detail = isJson && data && typeof data === 'object' ? data.detail : data;
      const error = new Error(formatErrorDetail(detail, response.status));
      error.status = response.status;
      error.detail = detail;
      throw error;
    }

    return data;
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Network error: Unable to reach the civic helpdesk server.');
    }
    throw error;
  }
}

export async function getHealth() {
  return request('/api/health');
}

export async function getDepartments() {
  const data = await request('/api/departments');
  if (!Array.isArray(data)) return [];
  return data.map((dept) => ({
    ...dept,
    name: dept.name || dept.dept_name || dept.dept_code,
    description: dept.description || dept.handles || '',
  }));
}

export async function submitComplaint(payload) {
  return request('/api/complaints', {
    method: 'POST',
    body: payload,
  });
}

export async function getComplaint(ticketId) {
  return request(`/api/complaints/${encodeURIComponent(ticketId.trim())}`);
}

export async function adminLogin(passcode) {
  return request('/api/admin/login', {
    method: 'POST',
    body: { passcode },
  });
}

export async function getAdminStats() {
  return request('/api/admin/stats', { requireAdmin: true });
}

export async function getAdminComplaints(filters = {}) {
  const params = new URLSearchParams();
  for (const key of ['department', 'urgency_code', 'status', 'q']) {
    const raw = filters[key];
    if (typeof raw === 'string' && raw.trim() !== '') {
      params.set(key, raw.trim());
    }
  }
  const query = params.toString();
  return request(`/api/admin/complaints${query ? `?${query}` : ''}`, {
    requireAdmin: true,
  });
}

export async function updateComplaintStatus(ticketId, status) {
  return request(`/api/admin/complaints/${encodeURIComponent(ticketId)}/status`, {
    method: 'PATCH',
    requireAdmin: true,
    body: { status },
  });
}

export async function runEscalationCheck() {
  return request('/api/admin/run-escalation-check', {
    method: 'POST',
    requireAdmin: true,
  });
}

export async function simulateSlaBreach(ticketId) {
  return request(`/api/admin/simulate-sla-breach/${encodeURIComponent(ticketId)}`, {
    method: 'POST',
    requireAdmin: true,
  });
}

export const api = {
  getHealth,
  getDepartments,
  submitComplaint,
  getComplaint,
  adminLogin,
  getAdminStats,
  getAdminComplaints,
  updateComplaintStatus,
  runEscalationCheck,
  simulateSlaBreach,
};

export default api;
