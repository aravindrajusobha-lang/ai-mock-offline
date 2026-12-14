import { apiRequest } from './client.js';

export function login(credentials) {
  return apiRequest('/api/auth/login', { method: 'POST', body: credentials });
}

export function register(details) {
  return apiRequest('/api/auth/register', { method: 'POST', body: details });
}

export function createRecoveryCode() {
  return apiRequest('/api/auth/recovery-code', { method: 'POST' });
}

export function requestPasswordReset(email) {
  return apiRequest('/api/auth/forgot-password', { method: 'POST', body: { email } });
}

export function resetPassword(details) {
  return apiRequest('/api/auth/reset-password', { method: 'POST', body: details });
}

export function getCurrentUser() {
  return apiRequest('/api/auth/me');
}
