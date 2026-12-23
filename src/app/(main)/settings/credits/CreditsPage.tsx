'use client';

import { Column, Heading, Text } from '@umami/react-zen';
import { LinkButton } from '@/components/common/LinkButton';
import { APP_DISPLAY_NAME, UPSTREAM_REPO_URL } from '@/lib/constants';

export function CreditsPage() {
  return (
    <Column gap="4" maxWidth={640}>
      <Heading>Open-source credits</Heading>
      <Text>
        {APP_DISPLAY_NAME} is based on{' '}
        <LinkButton href={UPSTREAM_REPO_URL} target="_blank" variant="quiet">
          Umami
        </LinkButton>{' '}
        (MIT License). Umami is copyright its respective authors; see the upstream repository for
        the full license text.
      </Text>
      <Text color="muted">
        Mrfqy hosts this product for Mrfqy accounts. Visitor analytics data is processed on behalf
        of each website owner.
      </Text>
    </Column>
  );
}