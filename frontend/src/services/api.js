import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor - attach JWT
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (err) => Promise.reject(err)
);

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refresh = localStorage.getItem('refresh_token');
        const { data } = await axios.post(`${API_BASE}/auth/refresh`, {}, {
          headers: { Authorization: `Bearer ${refresh}` }
        });
        localStorage.setItem('access_token', data.access_token);
        original.headers.Authorization = `Bearer ${data.access_token}`;
        return api(original);
      } catch {
        localStorage.clear();
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

// ─── Auth ────────────────────────────────────────────────
export const authAPI = {
  register: (d) => api.post('/auth/register', d),
  login:    (d) => api.post('/auth/login', d),
  logout:   ()  => api.post('/auth/logout'),
  me:       ()  => api.get('/auth/me'),
  refresh:  ()  => api.post('/auth/refresh'),
  setup2FA:   ()      => api.post('/auth/2fa/setup'),
  confirm2FA: (token) => api.post('/auth/2fa/confirm', { token }),
  disable2FA: (pw)    => api.post('/auth/2fa/disable', { password: pw }),
};

// ─── Teams ───────────────────────────────────────────────
export const teamsAPI = {
  getAll:       ()   => api.get('/teams/'),
  getOne:       (id) => api.get(`/teams/${id}`),
  getStandings: ()   => api.get('/teams/standings'),
};

// ─── Fixtures ────────────────────────────────────────────
export const fixturesAPI = {
  getAll:     (params) => api.get('/fixtures/', { params }),
  getOne:     (id)     => api.get(`/fixtures/${id}`),
  getUpcoming: ()      => api.get('/fixtures/upcoming'),
};

// ─── Predictions ─────────────────────────────────────────
export const predictionsAPI = {
  predict:  (d)      => api.post('/predictions/predict', d),
  train:    ()       => api.post('/predictions/train'),
  history:  (params) => api.get('/predictions/history', { params }),
  accuracy: ()       => api.get('/predictions/accuracy'),
};

// ─── Security ────────────────────────────────────────────
export const securityAPI = {
  getLogs: (params) => api.get('/security/logs', { params }),
  getStats: ()      => api.get('/security/stats'),
};

// ─── Admin ───────────────────────────────────────────────
export const adminAPI = {
  // Dashboard & users
  dashboard:    ()   => api.get('/admin/dashboard'),
  triggerScrape: ()  => api.post('/admin/scrape'),
  listUsers:    ()   => api.get('/admin/users'),
  toggleUser:   (id) => api.post(`/admin/users/${id}/toggle`),
  getTeams:     ()   => api.get('/admin/teams'),

  // Standings CRUD
  getStandings:    ()          => api.get('/admin/standings'),
  updateStanding:  (id, data)  => api.put(`/admin/standings/${id}`, data),

  // Fixtures CRUD
  getFixtures:    (params)    => api.get('/admin/fixtures', { params }),
  createFixture:  (data)      => api.post('/admin/fixtures', data),
  updateFixture:  (id, data)  => api.put(`/admin/fixtures/${id}`, data),
  deleteFixture:  (id)        => api.delete(`/admin/fixtures/${id}`),
};

export default api;