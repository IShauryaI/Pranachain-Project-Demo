/**
 * API service for backend communication
 */

import axios from 'axios';
import config from '../config';

// Create axios instance
const api = axios.create({
  baseURL: config.API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refresh_token');
        const response = await axios.post(
          `${config.API_BASE_URL}/token/refresh/`,
          { refresh: refreshToken }
        );

        const { access } = response.data;
        localStorage.setItem('access_token', access);

        originalRequest.headers.Authorization = `Bearer ${access}`;
        return api(originalRequest);
      } catch (err) {
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(err);
      }
    }

    return Promise.reject(error);
  }
);

// Authentication endpoints
export const authAPI = {
  login: (credentials) => api.post('/token/', credentials),
  register: (userData) => api.post('/auth/register/', userData),
  getProfile: () => api.get('/auth/profile/'),
  updateProfile: (data) => api.put('/auth/profile/', data),
  logout: () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
  },
};

// Blood Report endpoints
export const reportAPI = {
  upload: (formData) => {
    return api.post('/reports/upload/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  list: () => api.get('/reports/'),
  get: (id) => api.get(`/reports/${id}/`),
  delete: (id) => api.delete(`/reports/${id}/delete/`),
};

// Prediction endpoints
export const predictionAPI = {
  list: () => api.get('/predictions/'),
  get: (id) => api.get(`/predictions/${id}/`),
  updateClinicalNotes: (id, data) => api.patch(`/predictions/${id}/clinical-notes/`, data),
};

// Access Control endpoints (Blockchain)
export const accessAPI = {
  grant: (data) => api.post('/predictions/access/grant/', data),
  revoke: (data) => api.post('/predictions/access/revoke/', data),
  list: () => api.get('/predictions/access/list/'),
};

export default api;