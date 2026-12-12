import { IconButton } from '@contenox/ui';
import { Globe } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserSetupDialog } from '../../../components/connectors/BrowserSetupDialog';
import { useConnectors } from '../../../hooks/useConnectors';
import { useWorkspaceRoots } from '../../../hooks/useWorkspaceRoots';
import { projectName } from '../../../lib/workspaceRoots';

export function BrowserInstallButton({ onInstalled }: { onInstalled: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { roots } = useWorkspaceRoots();
  const connectors = useConnectors(open);
  return (
    <>
      <IconButton
        label={t('browser.install_title')}
        tooltipPosition="bottom"
        onClick={() => setOpen(true)}>
        <Globe className="size-4" aria-hidden />
      </IconButton>
      {open && (
        <BrowserSetupDialog
          existing={!!connectors.data?.some(item => item.name === 'browser')}
          workspaces={roots.map(root => ({ path: root.path, name: projectName(root) }))}
          onClose={() => setOpen(false)}
          onInstalled={() => {
            setOpen(false);
            onInstalled();
          }}
        />
      )}
    </>
  );
}
