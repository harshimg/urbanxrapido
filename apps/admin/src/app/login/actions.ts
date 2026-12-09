'use server';

import { redirect } from 'next/navigation';
import { ApiError, publicApi } from '@/lib/api';
import { setToken } from '@/lib/session';

export type LoginState =
  | { step: 'phone'; error?: string; phone?: string }
  | { step: 'code'; phone: string; devCode?: string; error?: string };

const PHONE = /^\+\d{10,15}$/;

function normalise(raw: string) {
  const digits = raw.replace(/[^\d+]/g, '');
  return digits.startsWith('+') ? digits : `+91${digits}`;
}

export async function loginAction(prev: LoginState, form: FormData): Promise<LoginState> {
  const intent = form.get('intent');

  if (intent === 'request') {
    const phone = normalise(String(form.get('phone') ?? ''));
    if (!PHONE.test(phone)) return { step: 'phone', phone, error: 'Enter a valid mobile number' };
    try {
      const res = await publicApi<{ devCode?: string }>('/auth/otp/request', { phone, role: 'admin' });
      return { step: 'code', phone, devCode: res.devCode };
    } catch (e) {
      const msg = e instanceof ApiError && e.code === 'forbidden' ? 'This number is not an admin' : (e as Error).message;
      return { step: 'phone', phone, error: msg };
    }
  }

  if (intent === 'verify' && prev.step === 'code') {
    const code = String(form.get('code') ?? '').trim();
    if (!/^\d{6}$/.test(code)) return { ...prev, error: 'Enter the 6-digit code' };
    try {
      const res = await publicApi<{ token: string; user: { role: string } }>('/auth/otp/verify', {
        phone: prev.phone,
        role: 'admin',
        code,
      });
      if (res.user.role !== 'admin') return { ...prev, error: 'Not an admin account' };
      await setToken(res.token);
    } catch (e) {
      return { ...prev, error: (e as Error).message };
    }
    redirect('/');
  }

  return { step: 'phone' };
}
