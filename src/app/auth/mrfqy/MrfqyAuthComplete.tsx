'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Column, Loading } from '@umami/react-zen';
import { setClientAuthToken } from '@/lib/client';
import { safeReturnPath } from '@/lib/mrfqy-path';
import { consumeReturnUrl } from '@/lib/return-url';

export function MrfqyAuthComplete() {
  const router = useRouter();

  useEffect(() => {
    // The server puts the session in the fragment; read it and wipe it from history at once.
    const params = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(null, '', window.location.pathname);
    const token = params.get('token');
    if (!token) {
      router.replace('/login?mrfqy_error=sign_in_failed');
      return;
    }
    setClientAuthToken(token);
    router.replace(
      safeReturnPath(params.get('returnUrl')) || safeReturnPath(consumeReturnUrl()) || '/',
    );
  }, [router]);

  return (
    <Column alignItems="center" justifyContent="center" minHeight="60vh">
      <Loading />
    </Column>
  );
}
