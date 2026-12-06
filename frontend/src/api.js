import { mockApi } from './mocks/mockApi.js';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
// Only use mock mode when explicitly enabled via VITE_USE_MOCK=true
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

// Real API functions
async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(url, config);
    const data = await response.json();

    if (!response.ok) {
      // Handle FastAPI validation errors (data.detail can be string, array, or object)
      let errorMessage = `HTTP ${response.status}`;
      if (typeof data.detail === 'string') {
        errorMessage = data.detail;
      } else if (Array.isArray(data.detail)) {
        // FastAPI validation error array
        errorMessage = data.detail.map(err => {
          if (err.msg) return err.msg;
          if (err.message) return err.message;
          return JSON.stringify(err);
        }).join('; ');
      } else if (data.detail && typeof data.detail === 'object') {
        // Generic object error
        errorMessage = data.detail.message || data.detail.error || JSON.stringify(data.detail);
      }
      const error = new Error(errorMessage);
      error.status = response.status;
      error.detail = data.detail;
      throw error;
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
  escalateComplaint: (ticketId, passcode) => request(`/api/admin/complaints/${ticketId}/escalate`, { method: 'POST', headers: { 'X-Admin-Passcode': passcode } }),
  runEscalations: (passcode) => request('/api/admin/escalations/run', { method: 'POST', headers: { 'X-Admin-Passcode': passcode } }),
};

// Export the appropriate API based on mode
export const api = USE_MOCK ? mockApi : realApi;

export default api;