import { Globe } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useBrowserRegistration } from '../../hooks/useConnectors';
import { browserInstallation } from '../../lib/connectorStatus';
import type { Connector } from '../../lib/connectorTypes';
import { BrowserSetupDialog } from './BrowserSetupDialog';
import type { WorkspaceChoice } from './ConnectorForm';

export function BrowserCatalog({
  connectors,
  workspaces,
}: {
  connectors: Connector[];
  workspaces: WorkspaceChoice[];
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const existing = connectors.find(c => c.name === 'browser');
  const candidate = browserInstallation(existing);
  const registration = useBrowserRegistration(!!candidate);
  const installed = candidate && registration.data?.id === candidate ? candidate : undefined;
  return (
    <>
      <button
        type="button"
        disabled={!!candidate && registration.isLoading}
        className="border-line bg-raised hover:bg-hover flex items-center gap-3 rounded-xl border p-3.5 text-left"
        onClick={() => (installed ? navigate('/browser/' + installed) : setOpen(true))}>
        <Globe className="text-accent size-5 shrink-0" />
        <span className="flex-1">
          <strong className="block text-sm">Browser</strong>
          <span className="text-text-muted text-xs">{t('browser.description')}</span>
        </span>
        <span className="text-link text-xs">
          {t(installed ? 'browser.open' : 'browser.install')}
        </span>
      </button>
      {open && (
        <BrowserSetupDialog
          existing={!!existing}
          workspaces={workspaces}
          onClose={() => setOpen(false)}
          onInstalled={id => navigate('/browser/' + id)}
        />
      )}
    </>
  );
}
