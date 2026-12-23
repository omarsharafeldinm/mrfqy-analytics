import { Button, Column, Label, Text, TextField } from '@umami/react-zen';
import { ExternalLink } from '@/components/icons';
import { useConfig, useMessages } from '@/components/hooks';
import { mrfqyAdminMarketingUrl } from '@/lib/mrfqy-id';

const SCRIPT_NAME = 'script.js';

export function WebsiteTrackingCode({
  websiteId,
  hostUrl,
  showHeader = true,
}: {
  websiteId: string;
  hostUrl?: string;
  showHeader?: boolean;
}) {
  const { t, messages, labels } = useMessages();
  const config = useConfig();

  const trackerScriptName =
    config?.trackerScriptName?.split(',')?.map((n: string) => n.trim())?.[0] || SCRIPT_NAME;

  const getUrl = (scriptName: string) => {
    if (config?.cloudMode) {
      return `${process.env.cloudUrl}/${scriptName}`;
    }

    return `${hostUrl || window?.location?.origin || ''}${
      process.env.basePath || ''
    }/${scriptName}`;
  };

  const url = trackerScriptName?.startsWith('http') ? trackerScriptName : getUrl(trackerScriptName);

  const code = `<script defer src="${url}" data-website-id="${websiteId}"></script>`;

  return (
    <Column gap>
      {showHeader && <Label>{t(labels.trackingCode)}</Label>}
      <Text color="muted">{t(messages.trackingCode)}</Text>
      <TextField
        value={code}
        isReadOnly
        allowCopy
        asTextArea
        resize="none"
        className="code-textarea"
      />
      <Button
        variant="primary"
        onPress={() => window.open(mrfqyAdminMarketingUrl(websiteId), '_blank', 'noopener,noreferrer')}
      >
        <ExternalLink style={{ marginInlineEnd: 6 }} />
        Use on my Mrfqy store
      </Button>
      <Text color="muted" style={{ fontSize: 12 }}>
        Opens your store Marketing pixels with this Website ID filled in. Nothing is enabled until you
        save in the admin.
      </Text>
    </Column>
  );
}
