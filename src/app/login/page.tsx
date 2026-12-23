import type { Metadata } from 'next';
import { mrfqySettings } from '@/lib/mrfqy-config';
import { mrfqyOidcConfigured, mrfqyPasswordLoginAllowed } from '@/lib/mrfqy-id';
import { LoginPage } from './LoginPage';

export const dynamic = 'force-dynamic';

export default async function () {
  if (process.env.DISABLE_LOGIN || process.env.CLOUD_MODE) {
    return null;
  }

  const settings = await mrfqySettings();

  return (
    <LoginPage
      mrfqyId={mrfqyOidcConfigured()}
      passwordLogin={mrfqyPasswordLoginAllowed()}
      notice={settings.notice || ''}
      paused={!settings.enabled}
    />
  );
}

export const metadata: Metadata = {
  title: 'Sign in',
};
