'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { adminApi } from '@/lib/api';
import { clearToken } from '@/lib/session';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIONS = new Set(['approve', 'reject', 'suspend']);

/** Approve / reject / suspend a provider. adminApi() re-authorises with the session cookie. */
export async function setProviderStatus(form: FormData) {
  const id = String(form.get('id') ?? '');
  const action = String(form.get('action') ?? '');
  if (!UUID.test(id) || !ACTIONS.has(action)) throw new Error('Bad request');
  await adminApi(`/admin/providers/${id}/${action}`, { method: 'POST' });
  refresh();
}

export async function logout() {
  await clearToken();
  redirect('/login');
}
