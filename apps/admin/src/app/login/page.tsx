import { Suspense } from 'react';
import type { Metadata } from 'next';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-3xl bg-surface-raised p-8 shadow-[0_12px_32px_rgba(17,18,20,0.12)]">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-spark text-xl text-white" aria-hidden>
          ⚡
        </div>
        <h1 className="text-2xl font-bold">UrbanXRapid Admin</h1>
        <p className="mb-6 mt-1 text-sm text-ink-muted">Sign in with your admin phone number.</p>
        <Suspense fallback={<div className="h-28" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<'/login'>['searchParams'] }) {
  const { expired } = await searchParams;
  return <LoginForm expired={expired === '1'} />;
}
