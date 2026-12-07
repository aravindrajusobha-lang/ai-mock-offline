import { apiRequest } from './client.js';

export function login(credentials) {
  return apiRequest('/api/auth/login', { method: 'POST', body: credentials });
}

export function register(details) {
  return apiRequest('/api/auth/register', { method: 'POST', body: details });
}

export function requestPasswordReset(email) {
  return apiRequest('/api/auth/forgot-password', { method: 'POST', body: { email } });
}

export function resetPassword({ token, password }) {
  return apiRequest('/api/auth/reset-password', { method: 'POST', body: { token, password } });
}

export function getCurrentUser() {
  return apiRequest('/api/auth/me');
}
