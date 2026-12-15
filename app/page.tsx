import { Suspense } from 'react';
import AdminApp from './AdminApp';
import { getToken } from './lib/auth';

// Server side: reads the httpOnly auth cookie so a refresh keeps you signed in.
async function Gate() {
  const token = await getToken();
  return <AdminApp initialSignedIn={!!token} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div className="loading">Loading…</div>}>
      <Gate />
    </Suspense>
  );
}
