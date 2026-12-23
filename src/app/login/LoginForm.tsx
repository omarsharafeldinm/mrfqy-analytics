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
  Text,
  TextField,
} from '@umami/react-zen';
import { useRouter } from 'next/navigation';
import { useMessages, useUpdateQuery } from '@/components/hooks';
import { Logo } from '@/components/svg';
import { APP_DISPLAY_NAME } from '@/lib/constants';
import { setClientAuthToken } from '@/lib/client';
import { consumeReturnUrl } from '@/lib/return-url';
import { setUser } from '@/store/app';

const mrfqyIdEnabled = process.env.NEXT_PUBLIC_MRFQY_ID_LOGIN !== '0';
const passwordLoginAllowed = process.env.NEXT_PUBLIC_MRFQY_PASSWORD_LOGIN === '1';

export function LoginForm() {
  const { t, labels, getErrorMessage } = useMessages();
  const router = useRouter();
  const { mutateAsync, error } = useUpdateQuery('/auth/login');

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
    <Column justifyContent="center" alignItems="center" gap="6">
      <Icon size="lg">
        <Logo />
      </Icon>
      <Heading>{APP_DISPLAY_NAME}</Heading>
      {mrfqyIdEnabled ? (
        <Column gap="3" style={{ minWidth: 300, width: '100%', maxWidth: 360 }}>
          <Button
            variant="primary"
            style={{ width: '100%' }}
            onPress={() => {
              window.location.href = '/api/auth/mrfqy/start';
            }}
          >
            Continue with Mrfqy ID
          </Button>
          <Text color="muted" style={{ fontSize: 12, textAlign: 'center' }}>
            الدخول بمِرفقي آي دي · One account for all Mrfqy products
          </Text>
        </Column>
      ) : null}
      {passwordLoginAllowed ? (
        <Form
          onSubmit={handleSubmit}
          error={getErrorMessage(error)}
          defaultValues={{ username: '', password: '' }}
          style={{ minWidth: 300 }}
        >
          <FormField
            label={t(labels.username)}
            data-test="input-username"
            name="username"
            rules={{ required: t(labels.required) }}
          >
            <TextField autoComplete="username" autoFocus={!mrfqyIdEnabled} />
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
              variant="primary"
              style={{ flex: 1 }}
              isDisabled={false}
            >
              {t(labels.login)}
            </FormSubmitButton>
          </FormButtons>
        </Form>
      ) : null}
    </Column>
  );
}
