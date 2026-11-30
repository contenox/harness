import {
  Button,
  Dialog,
  DialogFooter,
  ExternalLink,
  FormField,
  InlineNotice,
  Input,
  P,
  Select,
  Spinner,
} from '@contenox/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Github } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { folderBasename } from '../../components/workspace/folderTree';
import { ApiError } from '../../lib/fetch';
import { jsonRequest, repositoryApi, repositoryState, type Binding } from './repository';

type Access = 'public' | 'token' | 'cli' | 'env';

export function RepositoryDialog({
  root,
  onClose,
  onReady,
}: {
  root: string;
  onClose: () => void;
  onReady: () => void;
}) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const query = useQuery(repositoryState(root));
  const [remote, setRemote] = useState('');
  const [access, setAccess] = useState<Access>('public');
  const [token, setToken] = useState('');
  const remotes = query.data?.remotes ?? [];
  const selected =
    remotes.find(r => r.name === remote) ?? remotes.find(r => r.name === 'origin') ?? remotes[0];
  const connect = useMutation({
    mutationFn: () =>
      repositoryApi<Binding>(
        root,
        '',
        {},
        jsonRequest('PUT', {
          ...selected,
          credential: access,
          token: access === 'token' ? token.trim() : undefined,
        }),
      ),
    onSuccess: () => cache.invalidateQueries({ queryKey: repositoryState(root).queryKey }),
  });

  useEffect(() => {
    if (query.data?.binding && !query.isFetching && !query.error) onReady();
  }, [query.data?.binding, query.isFetching, query.error, onReady]);

  let error = connect.error?.message;
  if (connect.error instanceof ApiError) {
    if (connect.error.status === 401 && access === 'token') error = t('repoReview.invalidToken');
    if (connect.error.status === 404) error = t('repoReview.repositoryUnavailable');
  }
  const canConnect = !!selected && !connect.isPending && (access !== 'token' || !!token.trim());

  return (
    <Dialog
      open
      title={t('repoReview.connectTitle')}
      closeLabel={t('common.close')}
      onClose={() => {
        if (!connect.isPending) onClose();
      }}>
      {query.isPending || (query.data?.binding && !query.error) ? (
        <Spinner size="sm" />
      ) : query.error || !selected ? (
        <>
          {query.error ? (
            <InlineNotice role="alert" variant="error">
              {query.error.message}
            </InlineNotice>
          ) : (
            <P variant="muted">{t('repoReview.noRemote')}</P>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void query.refetch()} isLoading={query.isFetching}>
              {t('common.retry')}
            </Button>
          </DialogFooter>
        </>
      ) : (
        <form
          onSubmit={e => {
            e.preventDefault();
            if (canConnect) connect.mutate();
          }}>
          <div className="border-line mb-5 flex min-w-0 items-center gap-3 border-b pb-4">
            <div className="border-line bg-surface flex size-10 shrink-0 items-center justify-center rounded-lg border">
              <Github className="size-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              {remotes.length > 1 ? (
                <Select
                  aria-label={t('repoReview.remote')}
                  value={selected.name}
                  className="max-w-full"
                  disabled={connect.isPending}
                  onChange={e => {
                    connect.reset();
                    setToken('');
                    setRemote(e.target.value);
                  }}
                  options={remotes.map(r => ({ value: r.name, label: r.repo + ' · ' + r.name }))}
                />
              ) : (
                <div className="text-sm font-semibold break-all">{selected.repo}</div>
              )}
              <div className="text-text-muted truncate text-xs" title={root}>
                {folderBasename(root)}
              </div>
            </div>
          </div>
          <FormField label={t('repoReview.access')} description={t(`repoReview.${access}Hint`)}>
            <Select
              value={access}
              className="w-full"
              disabled={connect.isPending}
              onChange={e => {
                connect.reset();
                setAccess(e.target.value as Access);
                setToken('');
              }}
              options={[
                { value: 'public', label: t('repoReview.public') },
                { value: 'token', label: t('repoReview.token') },
                { value: 'cli', label: t('repoReview.cli'), group: t('repoReview.moreOptions') },
                { value: 'env', label: t('repoReview.env'), group: t('repoReview.moreOptions') },
              ]}
            />
          </FormField>
          {access === 'token' && (
            <div className="mt-4 space-y-2">
              <FormField label={t('repoReview.tokenLabel')} required>
                <Input
                  type="password"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  value={token}
                  disabled={connect.isPending}
                  onChange={e => {
                    connect.reset();
                    setToken(e.target.value);
                  }}
                />
              </FormField>
              <ExternalLink href="https://github.com/settings/personal-access-tokens/new">
                {t('repoReview.createToken')}
              </ExternalLink>
            </div>
          )}
          {error && (
            <InlineNotice className="mt-4" role="alert" variant="error">
              {error}
            </InlineNotice>
          )}
          <DialogFooter>
            <Button variant="outline" type="button" disabled={connect.isPending} onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!canConnect}
              isLoading={connect.isPending}>
              {t('github.connect_action')}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
