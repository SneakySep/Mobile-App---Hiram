import { api } from './client';
import type { AuthSession, User } from './types';

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  currency?: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export interface ProfileUpdateInput {
  name?: string;
  currency?: string;
  /** Minimum 8 characters. Requires `currentPassword`; other sessions are revoked. */
  password?: string;
  /** Required whenever `password` is present. */
  currentPassword?: string;
}

export interface RecoveryCodeInput {
  /** The account's current password; protects against an unattended session. */
  password: string;
}

export interface RecoverInput {
  email: string;
  recoveryCode: string;
  /** Minimum 8 characters. */
  password: string;
}

export interface DeleteAccountInput {
  password: string;
  /** Must be exactly "DELETE". */
  confirmation: string;
}

export const authApi = {
  signUp: (input: SignUpInput) => api.post<AuthSession>('/auth/register', input),
  signIn: (input: SignInInput) => api.post<AuthSession>('/auth/login', input),
  me: () => api.get<User>('/auth/me'),
  signOut: () => api.post<{ message: string }>('/auth/logout'),
  updateProfile: (input: ProfileUpdateInput) => api.put<User>('/auth/profile', input),
  generateRecoveryCode: (input: RecoveryCodeInput) =>
    api.post<{ recoveryCode: string }>('/auth/recovery-code', input),
  recover: (input: RecoverInput) => api.post<{ message: string }>('/auth/recover', input),
  deleteAccount: (input: DeleteAccountInput) =>
    api.post<{ message: string }>('/auth/account/delete', input),
};
