'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Column, Loading } from '@umami/react-zen';
import { setClientAuthToken } from '@/lib/client';
import { consumeReturnUrl } from '@/lib/return-url';

export function MrfqyAuthComplete() {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      router.replace('/login?mrfqy_error=missing_token');
      return;
    }
    setClientAuthToken(token);
    const returnUrl = params.get('returnUrl') || consumeReturnUrl() || '/';
    router.replace(returnUrl);
  }, [params, router]);

  return (
    <Column alignItems="center" justifyContent="center" minHeight="60vh">
      <Loading />
    </Column>
  );
}