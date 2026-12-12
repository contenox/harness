import { Button, InlineNotice, Input, Textarea } from '@contenox/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import MonacoView from '../../../components/editors/MonacoView';
import { useWorkbenchDrafts, type WorkflowDraft } from '../../../lib/workbenchDrafts';
import { definitionRoute, workflowRequest, type Definition, type WorkflowRun } from './workflowApi';

export function WorkflowEditor({
  root,
  initial,
  onSaved,
  onRun,
}: {
  root: string;
  initial: Definition;
  onSaved: (d: Definition) => void;
  onRun: (r: WorkflowRun) => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { workflows, updateWorkflow, subscribeWorkflow } = useWorkbenchDrafts();
  // Keep the original revision for conflict checks even when the query refetches.
  const key = JSON.stringify([root, initial.name]);
  const draft = useSyncExternalStore(subscribeWorkflow, () => workflows.get(key));
  const { name, source, event, base } = draft ?? {
    name: initial.name,
    source: initial.source,
    event: '{}',
    base: initial,
  };
  const [expanded, setExpanded] = useState(!initial.revision || !!draft);
  function edit(changes: Partial<WorkflowDraft>) {
    const next = { name, source, event, base, ...changes };
    const unchanged = next.name === base.name && next.source === base.source && next.event === '{}';
    updateWorkflow(key, unchanged ? null : next);
  }
  const dirty = source !== base.source || !base.revision;
  const discard = () => {
    if (!window.confirm(t('wf.discard_confirm'))) return;
    updateWorkflow(key, null);
    save.reset();
  };
  const save = useMutation({
    mutationFn: (snapshot: WorkflowDraft) =>
      workflowRequest<Definition>(root, definitionRoute(snapshot.name), 'PUT', {
        source: snapshot.source,
        revision: snapshot.base.revision,
      }),
    onSuccess: (d, snapshot) => {
      const current = workflows.get(key);
      const destination = JSON.stringify([root, d.name]);
      if (
        current &&
        current.base.revision === snapshot.base.revision &&
        current.name === snapshot.name
      ) {
        if (key !== destination) updateWorkflow(key, null);
        const changed = current.source !== snapshot.source || current.event !== '{}';
        updateWorkflow(destination, changed ? { ...current, base: d } : null);
      }
      client.setQueryData(['workflow', root, d.name], d);
      void client.invalidateQueries({ queryKey: ['workflows', root] });
      onSaved(d);
    },
  });
  const run = useMutation({
    mutationFn: () =>
      workflowRequest<WorkflowRun>(root, definitionRoute(name) + '/run', 'POST', {
        revision: base.revision,
        event: JSON.parse(event),
      }),
    onSuccess: onRun,
  });
  const saveSource = () => {
    if (dirty && name && !save.isPending) save.mutate({ name, source, event, base });
  };
  return (
    <section className="flex flex-col gap-3">
      {!initial.revision && (
        <label>
          {t('wf.name')}
          <Input
            value={name}
            disabled={save.isPending}
            onChange={e => edit({ name: e.target.value })}
            placeholder="my-workflow"
          />
        </label>
      )}
      {draft && (
        <div className="flex items-center gap-2 text-sm">
          <span>{t('editor.unsaved')}</span>
          <Button variant="ghost" size="xs" disabled={save.isPending} onClick={discard}>
            {t('wf.discard')}
          </Button>
        </div>
      )}
      <details open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
        <summary className="cursor-pointer py-2 text-sm font-medium">
          {t('wf.edit')} <code>workflows/{name || '…'}.js</code>
        </summary>
        {expanded && (
          <div className="flex flex-col gap-2">
            <p className="text-sm opacity-75">{t('wf.api')}</p>
            <MonacoView
              cwd={root}
              value={source}
              language="javascript"
              onChange={source => edit({ source })}
              onSave={saveSource}
              className="h-72 overflow-hidden rounded border"
              options={{ readOnly: false, ariaLabel: t('wf.source'), lineNumbers: 'on' }}
            />
            <Button
              className="self-start"
              onClick={saveSource}
              disabled={!name || !dirty || save.isPending}>
              {t('wf.save')}
            </Button>
            {save.error && (
              <>
                <InlineNotice variant="error">{save.error.message}</InlineNotice>
                <Button
                  onClick={async () => {
                    if (!window.confirm(t('wf.discard_confirm'))) return;
                    await client.fetchQuery({
                      queryKey: ['workflow', root, name],
                      queryFn: () => workflowRequest<Definition>(root, definitionRoute(name)),
                      staleTime: 0,
                    });
                    if (workflows.get(key) === draft) updateWorkflow(key, null);
                    save.reset();
                  }}>
                  {t('wf.reload')}
                </Button>
              </>
            )}
          </div>
        )}
      </details>
      {initial.revision && (
        <details>
          <summary className="cursor-pointer py-2 text-sm font-medium">{t('wf.manual')}</summary>
          <label>
            {t('wf.event')}
            <Textarea value={event} onChange={e => edit({ event: e.target.value })} rows={3} />
          </label>
          <Button onClick={() => run.mutate()} disabled={dirty || run.isPending}>
            {t(run.isPending ? 'wf.running' : 'wf.run')}
          </Button>
          {run.error && <InlineNotice variant="error">{run.error.message}</InlineNotice>}
        </details>
      )}
    </section>
  );
}
