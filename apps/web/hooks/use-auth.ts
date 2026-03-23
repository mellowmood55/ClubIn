"use client";

import { useCallback, useState } from 'react';
import { LoginFormValues, SignupFormValues } from '@/lib/auth-schemas';

const ACCESS_TOKEN_KEY = 'clubin.accessToken';
const CURRENT_USER_KEY = 'clubin.currentUser';
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type AuthResponse = {
  accessToken: string;
  user: {
    id: string;
    email: string;
    fullName: string | null;
    role: 'STUDENT' | 'PATRON' | 'ADMIN';
  };
};

type ErrorResponse = {
  message?: string | string[];
};

async function postAuth<TPayload>(path: string, payload: TPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseBody = (await response.json().catch(() => null)) as AuthResponse | ErrorResponse | null;

  if (!response.ok) {
    const errorResponse = responseBody as ErrorResponse | null;
    const message = Array.isArray(errorResponse?.message)
      ? errorResponse.message.join(', ')
      : errorResponse?.message || 'Authentication request failed';

    throw new Error(message);
  }

  return responseBody as AuthResponse;
}

function persistSession(session: AuthResponse) {
  localStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(session.user));
}

export function useAuth() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasStoredSession = useCallback(() => {
    if (typeof window === 'undefined') {
      return false;
    }

    return Boolean(window.localStorage.getItem(ACCESS_TOKEN_KEY));
  }, []);

  const authenticate = async (path: string, payload: LoginFormValues | SignupFormValues) => {
    setIsPending(true);
    setError(null);

    try {
      const session = await postAuth(path, payload);
      console.log('Login successful', session);
      persistSession(session);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('storage-update'));
      }
      return session;
    } catch (authError) {
      const message = authError instanceof Error ? authError.message : 'Authentication request failed';
      setError(message);
      throw authError;
    } finally {
      setIsPending(false);
    }
  };

  return {
    isPending,
    error,
    hasStoredSession,
    login: (values: LoginFormValues) => authenticate('/auth/login', values),
    signup: (values: SignupFormValues) =>
      authenticate('/auth/signup', {
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      }),
  };
}
