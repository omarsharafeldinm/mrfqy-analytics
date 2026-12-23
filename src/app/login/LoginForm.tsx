import {
  Button,
  Column,
  Form,
  FormButtons,
  FormField,
  FormSubmitButton,
  Heading,
  Icon,
  PasswordField,
  Row,
  Text,
  TextField,
} from '@umami/react-zen';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useMessages, useUpdateQuery } from '@/components/hooks';
import { Logo } from '@/components/svg';
import { setClientAuthToken } from '@/lib/client';
import { APP_DISPLAY_NAME } from '@/lib/constants';
import { consumeReturnUrl } from '@/lib/return-url';
import { setUser } from '@/store/app';
import type { LoginOptions } from './LoginPage';

const ERRORS: Record<string, { title: string; body: string }> = {
  access_denied: {
    title: 'Sign-in was cancelled',
    body: 'You closed or declined the Mrfqy ID screen. Try again when you are ready.',
  },
  invalid_state: {
    title: 'That sign-in link expired',
    body: 'Sign-in links work once and for 10 minutes. Start again from this page.',
  },
  email_not_verified: {
    title: 'Verify your email first',
    body: 'Open the verification email from Mrfqy, confirm your address, then sign in again.',
  },
  account_conflict: {
    title: 'This email belongs to another Mrfqy account',
    body: 'An Analytics account with this email is linked to a different Mrfqy ID. Contact Mrfqy support to merge them.',
  },
  paused: {
    title: 'Mrfqy Analytics is paused',
    body: 'The service is paused for maintenance. Your data is safe; please try again later.',
  },
  blocked: {
    title: 'Access to Mrfqy Analytics is turned off',
    body: 'Your Mrfqy account cannot use Analytics right now. Contact Mrfqy support for details.',
  },
  new_accounts_closed: {
    title: 'New accounts are closed for now',
    body: 'Mrfqy Analytics is not accepting new accounts at the moment. Existing accounts can still sign in.',
  },
  sign_in_failed: {
    title: 'We could not sign you in',
    body: 'Something went wrong talking to Mrfqy ID. Please try again in a moment.',
  },
};

const POINTS = [
  'Privacy-friendly: no cookies, no personal data collected',
  'Live visitors, pages, sources, countries and devices',
  'Works on Mrfqy websites and any other site',
];

function Notice({ tone, title, body }: { tone: 'error' | 'info'; title: string; body: string }) {
  const color = tone === 'error' ? '#b42318' : '#175cd3';
  const bg = tone === 'error' ? 'rgba(217, 45, 32, 0.08)' : 'rgba(46, 144, 250, 0.08)';
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      style={{
        width: '100%',
        borderRadius: 10,
        padding: '12px 14px',
        background: bg,
        borderInlineStart: `3px solid ${color}`,
      }}
    >
      <div style={{ fontWeight: 600, fontSize: 14, color }}>{title}</div>
      {body ? <div style={{ fontSize: 13, marginTop: 4, opacity: 0.85 }}>{body}</div> : null}
    </div>
  );
}

export function LoginForm({ mrfqyId, passwordLogin, notice, paused }: LoginOptions) {
  const { t, labels, getErrorMessage } = useMessages();
  const router = useRouter();
  const params = useSearchParams();
  const { mutateAsync, error } = useUpdateQuery('/auth/login');
  const [leaving, setLeaving] = useState(false);

  const errorKey = params.get('mrfqy_error');
  const signInError = errorKey ? (ERRORS[errorKey] ?? ERRORS.sign_in_failed) : null;

  const handleSubmit = async (data: any) => {
    await mutateAsync(data, {
      onSuccess: async (response: any) => {
        if (response.requiresTwoFactor) {
          sessionStorage.setItem('umami.partial-token', response.partialToken);
          router.push('/login/two-factor');
          return;
        }
        setClientAuthToken(response.token);
        setUser(response.user);
        router.push(consumeReturnUrl() ?? '/');
      },
    });
  };

  return (
    <Column
      gap="5"
      alignItems="center"
      backgroundColor="surface"
      border
      borderRadius="xl"
      style={{
        width: '100%',
        maxWidth: 420,
        padding: '36px 32px',
        boxShadow: '0 12px 40px rgba(15, 23, 42, 0.08)',
      }}
    >
      <Icon size="xl">
        <Logo />
      </Icon>
      <Column gap="2" alignItems="center">
        <Heading size="2xl" style={{ textAlign: 'center' }}>
          Sign in to {APP_DISPLAY_NAME}
        </Heading>
        <Text color="muted" style={{ textAlign: 'center', fontSize: 14 }}>
          Use your Mrfqy account. Free for every Mrfqy customer.
        </Text>
      </Column>

      {signInError ? (
        <Notice tone="error" title={signInError.title} body={signInError.body} />
      ) : null}
      {paused && !signInError ? <Notice tone="info" {...ERRORS.paused} /> : null}
      {notice ? <Notice tone="info" title="Message from Mrfqy" body={notice} /> : null}

      {mrfqyId ? (
        <Column gap="3" style={{ width: '100%' }}>
          <Button
            variant="primary"
            size="lg"
            style={{ width: '100%' }}
            isDisabled={leaving}
            onPress={() => {
              setLeaving(true);
              window.location.href = '/api/auth/mrfqy/start';
            }}
          >
            {leaving ? 'Opening Mrfqy ID…' : 'Continue with Mrfqy ID'}
          </Button>
          <Text color="muted" style={{ fontSize: 12, textAlign: 'center' }}>
            Sign in with email, Google or a passkey on the Mrfqy ID screen.
          </Text>
        </Column>
      ) : null}

      {passwordLogin ? (
        <Column gap="3" style={{ width: '100%' }}>
          {mrfqyId ? (
            <Text color="muted" style={{ fontSize: 12, textAlign: 'center' }}>
              Operator sign-in
            </Text>
          ) : null}
          <Form
            onSubmit={handleSubmit}
            error={getErrorMessage(error)}
            defaultValues={{ username: '', password: '' }}
            style={{ width: '100%' }}
          >
            <FormField
              label={t(labels.username)}
              data-test="input-username"
              name="username"
              rules={{ required: t(labels.required) }}
            >
              <TextField autoComplete="username" autoFocus={!mrfqyId} />
            </FormField>
            <FormField
              label={t(labels.password)}
              data-test="input-password"
              name="password"
              rules={{ required: t(labels.required) }}
            >
              <PasswordField autoComplete="current-password" />
            </FormField>
            <FormButtons>
              <FormSubmitButton
                data-test="button-submit"
                variant={mrfqyId ? 'outline' : 'primary'}
                style={{ flex: 1 }}
              >
                {t(labels.login)}
              </FormSubmitButton>
            </FormButtons>
          </Form>
        </Column>
      ) : null}

      {mrfqyId ? (
        <Column
          gap="2"
          style={{
            width: '100%',
            borderTop: '1px solid var(--border-color, rgba(0,0,0,0.08))',
            paddingTop: 16,
          }}
        >
          {POINTS.map(point => (
            <Row key={point} gap="2" alignItems="center">
              <span aria-hidden style={{ color: '#12b76a', fontWeight: 700 }}>
                ✓
              </span>
              <Text style={{ fontSize: 13 }}>{point}</Text>
            </Row>
          ))}
        </Column>
      ) : null}

      <Row gap="3" justifyContent="center" style={{ fontSize: 12 }}>
        <a href="https://mrfqy.com/analytics" style={{ color: 'inherit', opacity: 0.7 }}>
          About Mrfqy Analytics
        </a>
        <span style={{ opacity: 0.4 }}>·</span>
        <a href="https://mrfqy.com/privacy" style={{ color: 'inherit', opacity: 0.7 }}>
          Privacy
        </a>
        <span style={{ opacity: 0.4 }}>·</span>
        <a href="https://mrfqy.com/support" style={{ color: 'inherit', opacity: 0.7 }}>
          Help
        </a>
      </Row>
    </Column>
  );
}
