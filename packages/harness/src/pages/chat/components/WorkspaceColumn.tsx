import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useWorkbenchNavigation } from '../../../components/shell/workbenchNavigation';
import { NavigationTabs } from '../../../components/sidebar/NavigationStack';
import { FileTreePanel, type FileTreePanelProps } from './FileTreePanel';

export function WorkspaceColumn(props: FileTreePanelProps) {
  const { t } = useTranslation();
  const nav = useWorkbenchNavigation();
  if (!nav?.host) return null;
  return createPortal(
    <aside aria-label={t('acp_sidebar.workspace')} className="h-full min-h-0">
      <FileTreePanel
        {...props}
        tabs={nav.selected === 'workspace' ? <NavigationTabs /> : undefined}
      />
    </aside>,
    nav.host,
  );
}
