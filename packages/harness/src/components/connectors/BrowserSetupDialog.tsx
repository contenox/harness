import { Button, Dialog, InlineNotice } from '@contenox/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { refreshConnectors } from '../../hooks/useConnectors';
import { api } from '../../lib/api';
import type { WorkspaceChoice } from './ConnectorForm';

interface Props {
  existing: boolean;
  workspaces: WorkspaceChoice[];
  onClose: () => void;
  onInstalled: (id: string) => void;
}

export function BrowserSetupDialog({ existing, workspaces, onClose, onInstalled }: Props) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const [scope, setScope] = useState('');
  const install = useMutation({
    mutationFn: async () => {
      const id = crypto.randomUUID();
      const config = await window.contenoxDesktop!.browser!.connector(id);
      if ('error' in config) throw new Error(config.error);
      await api.createMcpServer({ ...config, workspace: scope || undefined });
      return id;
    },
    onSuccess: id => {
      refreshConnectors(cache);
      onInstalled(id);
    },
  });
  return (
    <Dialog
      open
      title={t('browser.install_title')}
      closeLabel={t('common.close')}
      onClose={() => {
        if (!install.isPending) onClose();
      }}>
      <p className="text-text-muted mb-3 text-sm">{t('browser.description')}</p>
      <label className="flex flex-col gap-2">
        {t('browser.scope')}
        <select
          className="border-line bg-raised rounded border p-2"
          value={scope}
          onChange={e => setScope(e.target.value)}>
          <option value="">{t('connectors.group_everywhere')}</option>
          {workspaces.map(w => (
            <option key={w.path} value={w.path}>
              {w.name}
            </option>
          ))}
        </select>
      </label>
      {existing && <InlineNotice variant="error">{t('browser.conflict')}</InlineNotice>}
      {install.error && <InlineNotice variant="error">{install.error.message}</InlineNotice>}
      <Button
        className="mt-4"
        disabled={!!existing || install.isPending}
        onClick={() => install.mutate()}>
        {t('browser.install')}
      </Button>
    </Dialog>
  );
}
