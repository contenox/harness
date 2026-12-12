import { H2, Panel } from '@contenox/ui';
import { useTranslation } from 'react-i18next';
import { SpellingControls } from '../../../components/editors/SpellingControls';
import { WorkspaceLayoutSelect } from '../../../components/editors/WorkspaceLayoutSelect';

export function WritingSettingsSection() {
  const { t } = useTranslation();
  return (
    <Panel variant="surface">
      <div className="space-y-4">
        <H2>{t('writing.title')}</H2>
        <label className="flex flex-col items-start gap-1 text-sm">
          {t('writing.layout')}
          <WorkspaceLayoutSelect />
        </label>
        <SpellingControls />
      </div>
    </Panel>
  );
}
