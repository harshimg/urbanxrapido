'use client';

import { useActionState } from 'react';
import { loginAction, type LoginState } from './actions';

const input =
  'h-12 w-full rounded-xl border border-line bg-paper px-4 text-base font-medium text-ink placeholder:text-ink-faint outline-none focus:border-ink';
const primary =
  'h-12 w-full rounded-full bg-ink text-on-ink font-semibold transition hover:opacity-90 disabled:opacity-40 cursor-pointer';

export function LoginForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, { step: 'phone' });

  return (
    <form action={action} className="flex flex-col gap-4">
      {state.step === 'phone' ? (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink-muted">Admin mobile number</span>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              autoFocus
              defaultValue={state.phone?.replace(/^\+91/, '') ?? ''}
              placeholder="0000000001"
              className={input}
            />
          </label>
          <button name="intent" value="request" className={primary} disabled={pending}>
            {pending ? 'Sending…' : 'Get code'}
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-ink-muted">Code sent to {state.phone}</p>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            autoFocus
            placeholder="6-digit code"
            className={`${input} tabular tracking-[0.4em] text-center text-xl`}
          />
          {state.devCode && <p className="text-center text-sm text-ink-muted">Dev mode: your code is {state.devCode}</p>}
          <button name="intent" value="verify" className={primary} disabled={pending}>
            {pending ? 'Verifying…' : 'Sign in'}
          </button>
        </>
      )}
      {(state.error || expired) && (
        <p role="alert" className="rounded-xl bg-surface px-4 py-3 text-sm text-danger">
          {state.error ?? 'Your session expired. Please sign in again.'}
        </p>
      )}
    </form>
  );
}
