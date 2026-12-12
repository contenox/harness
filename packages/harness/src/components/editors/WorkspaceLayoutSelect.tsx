import { Select } from '@contenox/ui';
import { useTranslation } from 'react-i18next';
import { useActiveChatPane } from '../../hooks/chatPaneStore';
import { useWideWorkspace } from '../../hooks/useMediaQuery';
import { updateWritingPreferences, useWritingPreferences } from '../../lib/writingPreferences';
import { isCanvasView } from '../../pages/chat/lib/panes';

export function WorkspaceLayoutSelect() {
  const { t } = useTranslation();
  const { layout } = useWritingPreferences();
  const { state, dispatch } = useActiveChatPane();
  const wide = useWideWorkspace();
  return (
    <Select
      aria-label={t('writing.layout')}
      value={layout}
      onChange={e => {
        const next = e.target.value === 'editor' ? 'editor' : 'chat';
        // On small screens an open file would cover the entire conversation.
        if (!wide && next === 'chat') dispatch({ type: 'close' });
        else if (!isCanvasView(state.pane)) {
          const keepFile = next === 'chat' && wide && state.activeFile;
          dispatch(keepFile ? { type: 'show', pane: 'files' } : { type: 'close' });
        }
        updateWritingPreferences({ layout: next });
      }}
      options={[
        { value: 'chat', label: t('writing.chat') },
        { value: 'editor', label: t('writing.editor') },
      ]}
    />
  );
}
