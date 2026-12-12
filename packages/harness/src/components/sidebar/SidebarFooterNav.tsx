import { Badge, Collapsible, CollapsibleContent, CollapsibleTrigger } from '@contenox/ui';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SIDEBAR_NAV } from '../../config/sidebarNav';
import { useApprovals } from '../../hooks/useApprovals';
import { needsYouCount } from '../../pages/admin/inbox/inboxPresentation';
import { SidebarNav } from './SidebarNav';

/** App-level destinations pinned to the bottom of the sidebar. */
interface Props {
  open: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}

export function SidebarFooterNav({ open, onToggle, onNavigate }: Props) {
  const { t } = useTranslation();
  const { data: approvals } = useApprovals();
  const needsYou = needsYouCount(approvals);
  const pending = needsYou > 0 && (
    <Badge variant="error" size="sm" title={t('inbox.nav_badge_title', { n: needsYou })}>
      {needsYou}
    </Badge>
  );
  const items = SIDEBAR_NAV.map(({ path, labelKey, Icon, badge }) => ({
    path,
    label: t(labelKey),
    icon: <Icon aria-hidden />,
    meta: badge === 'needs_you' ? pending : undefined,
  }));
  return (
    <Collapsible open={open} onOpenChange={onToggle} className="border-line shrink-0 border-t p-1">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="group text-text-muted hover:text-text hover:bg-hover flex h-8 w-full items-center gap-1.5 rounded px-2 text-xs font-medium focus-visible:outline-current">
          <ChevronRight className="size-3.5 group-data-[state=open]:rotate-90" aria-hidden />
          {t('acp_sidebar.navigation')}
          {!open && pending && <span className="ml-auto">{pending}</span>}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="max-h-[42dvh] overflow-y-auto p-1">
          <SidebarNav
            items={items}
            onNavigate={onNavigate}
            ariaLabel={t('acp_sidebar.navigation')}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
