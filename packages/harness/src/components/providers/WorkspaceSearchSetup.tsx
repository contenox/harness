import { Button, InlineNotice, Select, SettingsGroup } from '@contenox/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/fetch';
import { setupKeys } from '../../lib/queryKeys';

type Choice = { provider: string; label: string; model: string };
type Setup = {
  enabled: boolean;
  model: string;
  provider: string;
  revision: string;
  choices: Choice[];
};
const endpoint = '/api/workspace-search/setup';
const key = setupKeys.workspaceSearch();
const choiceId = (c: Choice) => JSON.stringify([c.provider, c.model]);

export function WorkspaceSearchSetup() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [selected, setSelected] = useState('');
  const query = useQuery({ queryKey: key, queryFn: () => apiFetch<Setup>(endpoint) });
  const cfg = query.data;
  const choice = cfg?.choices.find(c => choiceId(c) === selected);
  const update = useMutation({
    mutationFn: (enabled: boolean) =>
      apiFetch<Setup>(endpoint, {
        method: 'PUT',
        body: JSON.stringify({
          enabled,
          model: choice?.model,
          provider: choice?.provider,
          revision: cfg?.revision,
        }),
      }),
    onSuccess: data => {
      client.setQueryData(key, data);
      setSelected('');
    },
    onError: () => {
      void query.refetch();
    },
  });
  return (
    <SettingsGroup title={t('localAI.workspaceSearch')}>
      <div className="flex flex-col items-start gap-3 px-4 py-4">
        {cfg?.enabled && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-sm">
              {t('localAI.searchEnabled')} · {cfg.model}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={update.isPending}
              onClick={() => update.mutate(false)}>
              {t('localAI.pauseSearch')}
            </Button>
          </div>
        )}
        {cfg && cfg.choices.length > 0 && (
          <>
            <label className="flex max-w-full flex-col items-start gap-1 text-sm">
              <span>{t('localAI.searchProvider')}</span>
              <Select
                aria-label={t('localAI.searchProvider')}
                value={selected}
                disabled={update.isPending}
                onChange={event => setSelected(event.target.value)}
                options={[
                  { value: '', label: t('localAI.choose') },
                  ...cfg.choices.map(c => ({
                    value: choiceId(c),
                    label: c.label + ' · ' + c.model,
                  })),
                ]}
              />
            </label>
            {choice && (
              <>
                <p className="text-text-muted text-sm">
                  {t('localAI.remoteSearchHelp', { provider: choice.label })}
                </p>
                <Button
                  disabled={update.isPending}
                  isLoading={update.isPending}
                  onClick={() => update.mutate(true)}>
                  {t('localAI.enableSearch')}
                </Button>
              </>
            )}
          </>
        )}
        {cfg && cfg.choices.length === 0 && (
          <p className="text-text-muted text-sm">{t('localAI.searchConnect')}</p>
        )}
        <Link className="text-link text-sm hover:underline" to="/local-models?setup=search">
          {t('localAI.chooseLocalSearch')}
        </Link>
        {(query.error || update.error) && (
          <InlineNotice variant="error" role="alert">
            {(query.error || update.error)?.message}
          </InlineNotice>
        )}
      </div>
    </SettingsGroup>
  );
}
