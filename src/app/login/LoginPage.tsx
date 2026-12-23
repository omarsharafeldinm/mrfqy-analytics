'use client';
import { Column, Loading } from '@umami/react-zen';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useLoginQuery } from '@/components/hooks';
import { LoginForm } from './LoginForm';
import { PropsWithChildren } from 'react';

export function LoginPageWrapper({ children }: PropsWithChildren) {
  const { user, isLoading } = useLoginQuery();
  const router = useRouter();

  useEffect(() => {
    if (user) {
      router.replace('/');
    }
  }, [user, router]);

  if (isLoading || user) {
    return <Loading placement="absolute" />;
  }

  return (
    <Column
      alignItems="center"
      justifyContent="center"
      minHeight="100vh"
      backgroundColor="surface-raised"
      style={{ padding: '48px 16px' }}
    >
      {children}
    </Column>
  );
}

export type LoginOptions = {
  mrfqyId: boolean;
  passwordLogin: boolean;
  notice: string;
  paused: boolean;
};

export function LoginPage(props: LoginOptions) {
  return (
    <LoginPageWrapper>
      <LoginForm {...props} />
    </LoginPageWrapper>
  );
}
