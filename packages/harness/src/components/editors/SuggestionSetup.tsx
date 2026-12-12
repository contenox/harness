import { Button, Dialog, DialogFooter, InlineNotice, Select } from '@contenox/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  endpoint,
  requestInsertion,
  type EditorSetup,
  type SuggestionPreference,
} from '../../lib/editorSuggestions';
import {
  isWorking,
  modelSize,
  type LocalHardware,
  type LocalModel,
  type ModelOperation,
} from '../../lib/localAI';
import { cwdApiFetch } from '../../lib/projectRuntime';

const choiceId = (provider: string, model: string) => JSON.stringify([provider, model]);

export function SuggestionSetup({
  cwd,
  preference,
  error,
  onSave,
  onClose,
}: {
  cwd: string;
  preference: SuggestionPreference | null;
  error: string;
  onSave: (value: SuggestionPreference | null) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [local, setLocal] = useState(false);
  const [choice, setChoice] = useState('');
  const [localModel, setLocalModel] = useState('');
  const [mode, setMode] = useState<'automatic' | 'manual'>(preference?.mode ?? 'manual');
  const [operation, setOperation] = useState('');
  const [finished, setFinished] = useState('');
  const getSetup = () => cwdApiFetch<EditorSetup>(cwd, endpoint);
  const setup = useQuery({
    queryKey: ['editor-autocomplete', cwd],
    queryFn: getSetup,
    refetchOnMount: 'always',
  });
  const cfg = setup.data;
  const selected = choice || (cfg?.model ? choiceId(cfg.provider, cfg.model) : '');
  const target = cfg?.choices.find(c => choiceId(c.provider, c.model) === selected);
  const library = useQuery({
    queryKey: ['editor-autocomplete-library', cwd],
    enabled: local,
    queryFn: async () => {
      const [hardware, models] = await Promise.all([
        cwdApiFetch<LocalHardware>(cwd, '/api/local-ai/hardware'),
        cwdApiFetch<LocalModel[]>(cwd, '/api/local-ai/models'),
      ]);
      return { hardware, models: models.filter(m => m.completion) };
    },
  });
  const installed = library.data?.models;
  const hardware = library.data?.hardware;
  const chosenLocal = installed?.find(
    m => m.name === (localModel || hardware?.autocompleteRecommendation),
  );
  const selectedMode = local ? chosenLocal?.completionMode : target?.mode;
  const modelOptions = local
    ? (installed ?? []).map(m => ({
        mode: m.completionMode,
        value: m.name,
        label: [
          m.label,
          modelSize(m.bytes, i18n.language),
          m.name === hardware?.autocompleteRecommendation && t('suggestions.recommended'),
        ]
          .filter(Boolean)
          .join(' · '),
      }))
    : (cfg?.choices ?? []).map(c => ({
        mode: c.mode,
        value: choiceId(c.provider, c.model),
        label: c.label + ' · ' + c.model,
      }));
  const options = [
    { label: t('localAI.choose'), value: '' },
    ...modelOptions
      .filter(m => m.mode === 'fim')
      .map(m => ({ ...m, group: t('suggestions.native') })),
    ...modelOptions
      .filter(m => m.mode === 'instruct' || m.mode === 'prompt')
      .map(m => ({ ...m, group: t('suggestions.emulated') })),
    ...modelOptions.filter(m => !m.mode).map(m => ({ ...m, group: t('suggestions.otherMode') })),
  ];
  const progress = useQuery({
    queryKey: ['editor-autocomplete-operation', cwd],
    enabled: local || Boolean(operation),
    queryFn: () => cwdApiFetch<ModelOperation>(cwd, '/api/local-ai/operations/current'),
    refetchInterval: q =>
      (operation && !q.state.data) || isWorking(q.state.data?.phase) ? 750 : false,
  });
  const op = progress.data?.action === 'use-autocomplete' ? progress.data : undefined;
  const active = isWorking(op?.phase);
  const sample = t('suggestions.sample');
  const verify = useMutation({
    mutationFn: async (route: EditorSetup) => {
      if (!route.fingerprint) throw new Error(t('suggestions.unverified'));
      const { text } = await requestInsertion(cwd, route, sample, '', 'plaintext');
      if (!text.trim()) throw new Error(t('suggestions.empty'));
      return { route, text };
    },
  });
  const { refetch: refreshSetup } = setup;
  const { mutate: verifySample } = verify;
  useEffect(() => {
    if (op?.phase === 'done' && op.id === operation && finished !== op.id) {
      setFinished(op.id);
      void refreshSetup().then(result => {
        if (result.data?.model === op.model) verifySample(result.data);
      });
    }
  }, [op, operation, finished, refreshSetup, verifySample]);
  const test = useMutation({
    mutationFn: async () => {
      verify.reset();
      if (local && chosenLocal) {
        const current = await cwdApiFetch<ModelOperation>(cwd, '/api/local-ai/operations', {
          method: 'POST',
          body: JSON.stringify({ action: 'use-autocomplete', model: chosenLocal.name }),
        });
        setOperation(current.id);
        await progress.refetch();
      } else if (target && cfg) {
        const route = await cwdApiFetch<EditorSetup>(cwd, endpoint, {
          method: 'PUT',
          body: JSON.stringify({
            model: target.model,
            provider: target.provider,
            mode: target.mode,
            revision: cfg.revision,
          }),
        });
        await verify.mutateAsync(route);
        void setup.refetch();
      }
    },
  });
  const cancel = useMutation({
    mutationFn: () =>
      cwdApiFetch(cwd, '/api/local-ai/operations/' + encodeURIComponent(op!.id), {
        method: 'DELETE',
      }),
  });
  const busy = active || test.isPending || verify.isPending;
  const result = verify.data;
  const previous =
    !error &&
    !local &&
    cfg &&
    preference &&
    cfg.revision === preference.revision &&
    cfg.fingerprint === preference.fingerprint &&
    selected === choiceId(preference.provider, preference.model)
      ? preference
      : null;
  const reviewed = result?.route ?? previous;
  const issue =
    test.error || verify.error || setup.error || library.error || progress.error || cancel.error;
  const reset = () => {
    verify.reset();
    test.reset();
    setOperation('');
  };
  return (
    <Dialog open title={t('suggestions.title')} closeLabel={t('common.close')} onClose={onClose}>
      <div className="flex flex-col gap-4 py-2 text-sm">
        <p>{t('suggestions.intro')}</p>
        <label className="flex min-w-0 flex-col gap-1">
          {t('suggestions.source')}
          <Select
            aria-label={t('suggestions.source')}
            value={local ? 'local' : 'connected'}
            disabled={busy}
            onChange={e => {
              reset();
              setLocal(e.target.value === 'local');
            }}
            options={[
              { value: 'connected', label: t('suggestions.connected') },
              { value: 'local', label: t('suggestions.local') },
            ]}
          />
        </label>
        {local ? (
          <>
            {hardware && (
              <p className="text-text-muted">
                {hardware.device} · {modelSize(hardware.memory, i18n.language)}
              </p>
            )}
            <label className="flex min-w-0 flex-col gap-1">
              {t('suggestions.model')}
              <Select
                aria-label={t('suggestions.model')}
                disabled={busy}
                value={chosenLocal?.name ?? ''}
                onChange={e => {
                  reset();
                  setLocalModel(e.target.value);
                }}
                options={options}
              />
            </label>
            <p className="text-text-muted">
              {library.isLoading ? t('workspace.loading') : t('suggestions.onDevice')}
            </p>
          </>
        ) : (
          <>
            <label className="flex min-w-0 flex-col gap-1">
              {t('suggestions.model')}
              <Select
                aria-label={t('suggestions.model')}
                value={selected}
                disabled={busy}
                onChange={e => {
                  reset();
                  setChoice(e.target.value);
                }}
                options={options}
              />
            </label>
            {target && (
              <p className="text-text-muted">
                {t('suggestions.destination', { provider: target.label })}
              </p>
            )}
            <a
              href="#/backends?tab=providers"
              target="_blank"
              rel="noreferrer"
              className="text-link self-start underline">
              {t('suggestions.addProvider')}
            </a>
          </>
        )}
        {selectedMode && (
          <p>
            <strong>
              {t(selectedMode === 'fim' ? 'suggestions.native' : 'suggestions.emulated')}
            </strong>
            {' · '}
            {t(selectedMode === 'fim' ? 'suggestions.nativeHelp' : 'suggestions.emulatedHelp')}
          </p>
        )}
        <div className="border-line rounded border p-3">
          <p className="text-text-muted mb-1 text-xs">{t('suggestions.preview')}</p>
          <p>
            {sample}
            <span className="text-text-muted">{result?.text}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy || (local ? !chosenLocal : !target)}
            onClick={() => test.mutate()}>
            {busy
              ? t('suggestions.testing')
              : local && chosenLocal && !chosenLocal.installed
                ? t('suggestions.download')
                : t('suggestions.test')}
          </Button>
          {active && (
            <span role="status">
              {t(
                op?.phase === 'download'
                  ? 'suggestions.phases.download'
                  : op?.phase === 'verify'
                    ? 'suggestions.phases.verify'
                    : 'suggestions.phases.prepare',
              )}{' '}
              {op?.phase === 'download' && modelSize(op.current, i18n.language)}
            </span>
          )}
          {active && (
            <Button size="sm" variant="ghost" onClick={() => cancel.mutate()}>
              {t('localAI.cancel')}
            </Button>
          )}
        </div>
        {issue || (operation && op?.phase === 'failed') || (error && !result) ? (
          <InlineNotice role="alert" variant="error">
            {issue?.message || op?.error || error}
          </InlineNotice>
        ) : null}
        {reviewed && (
          <label className="flex min-w-0 flex-col gap-1">
            {t('suggestions.when')}
            <Select
              aria-label={t('suggestions.when')}
              value={mode}
              onChange={e => setMode(e.target.value === 'manual' ? 'manual' : 'automatic')}
              options={[
                { value: 'manual', label: t('suggestions.manual') },
                { value: 'automatic', label: t('suggestions.automatic') },
              ]}
            />
          </label>
        )}
        <p className="text-text-muted text-xs">{t('suggestions.keys')}</p>
      </div>
      <DialogFooter>
        {preference && (
          <Button variant="ghost" onClick={() => onSave(null)}>
            {t('suggestions.off')}
          </Button>
        )}
        <Button variant="outline" onClick={onClose}>
          {t('common.close')}
        </Button>
        <Button
          disabled={!reviewed || busy}
          onClick={() =>
            reviewed &&
            onSave({
              revision: reviewed.revision,
              fingerprint: reviewed.fingerprint,
              model: reviewed.model,
              provider: reviewed.provider,
              mode,
            })
          }>
          {preference ? t('editor.save') : t('suggestions.enable')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
