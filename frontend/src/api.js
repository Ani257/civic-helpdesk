import { mockApi } from './mocks/mockApi.js';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
// Only use mock mode when explicitly enabled via VITE_USE_MOCK=true
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

// Real API functions
async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const config = {
  ...options,
  headers: {
    'Content-Type': 'application/json',
    ...options.headers,
  },
};

  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(url, config);
    const data = await response.json();

  if (!response.ok) {
    const message = Array.isArray(data.detail)
      ? data.detail.map((e) => e.msg || JSON.stringify(e)).join(', ')
      : data.detail || `HTTP ${response.status}`;
    throw new Error(message);
  }

    return data;
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error('Network error: Cannot connect to server');
    }
    throw error;
  }
}

const realApi = {
  getHealth: () => request('/api/health'),
  getDepartments: () => request('/api/departments'),
  submitComplaint: (data) => request('/api/complaints', { method: 'POST', body: data }),
  getComplaint: (ticketId) => request(`/api/complaints/${ticketId}`),
  adminLogin: (passcode) => request('/api/admin/login', { method: 'POST', body: { passcode } }),
  getAdminComplaints: (passcode) => request('/api/admin/complaints', { headers: { 'X-Admin-Passcode': passcode } }),
  updateComplaintStatus: (ticketId, status, passcode) => request(`/api/admin/complaints/${ticketId}/status`, { method: 'PATCH', headers: { 'X-Admin-Passcode': passcode }, body: { status } }),
};

// Export the appropriate API based on mode
export const api = USE_MOCK ? mockApi : realApi;

export default api;