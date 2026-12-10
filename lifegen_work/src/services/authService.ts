import type { AuthUser } from '../types/lifegen';
import { apiFetch } from './api';

/**
 * Real authentication via the LIFEGEN backend.
 * Session is an httpOnly cookie — no passwords or raw role data are kept in the browser.
 * All URLs go through the central API helper so a deployed backend URL works.
 */

interface UserResponse {
  user: AuthUser;
}

interface MessageResponse {
  message?: string;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<UserResponse>('/api/auth/me');
    return data?.user ?? null;
  } catch {
    return null;
  }
}

export async function registerUser(name: string, email: string, password: string): Promise<AuthUser> {
  const data = await apiFetch<UserResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  if (!data.user) throw new Error('Registration failed: empty response from server.');
  return data.user;
}

export async function loginUser(email: string, password: string): Promise<AuthUser> {
  const data = await apiFetch<UserResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (!data.user) throw new Error('Login failed: empty response from server.');
  return data.user;
}

/**
 * LEVEL 3 — separate owner-only Admin Login.
 * Succeeds ONLY for OWNER_ADMIN accounts; business USER accounts get 403
 * and no session is created server-side.
 */
export async function adminLogin(email: string, password: string): Promise<AuthUser> {
  const data = await apiFetch<UserResponse>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (!data.user) throw new Error('Admin login failed: empty response from server.');
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await apiFetch('/api/auth/logout', { method: 'POST' });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiFetch('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function forgotPasswordInfo(): Promise<string> {
  const data = await apiFetch<MessageResponse>('/api/auth/forgot-password', { method: 'POST' });
  return data?.message || 'Email-based reset is not configured in this deployment.';
}
