import {
  Button,
  Container,
  InlineNotice,
  P,
  Page,
  ScreenBody,
  ScreenHeader,
  SettingsGroup,
  SettingsRow,
  Spinner,
} from '@contenox/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitPullRequest } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { folderBasename } from '../../components/workspace/folderTree';
import { CursorPager } from '../admin/events/CursorPager';
import { useCursorPages } from '../admin/events/useCursorPages';
import { PullReview } from './PullReview';
import {
  repositoryApi,
  repositoryState,
  type Binding,
  type Pull,
  type ResultPage,
} from './repository';
import { RepositoryDialog } from './RepositoryDialog';

function PullList({
  root,
  binding,
  branch,
  open,
}: {
  root: string;
  binding: Binding;
  branch?: string;
  open: (n: number) => void;
}) {
  const { t } = useTranslation();
  const pages = useCursorPages();
  const prs = useQuery({
    queryKey: ['github-pulls', root, binding.id, pages.cursor],
    queryFn: () =>
      repositoryApi<ResultPage<Pull>>(root, 'pulls', {
        repoId: String(binding.id),
        cursor: pages.cursor,
      }),
  });
  return (
    <>
      {prs.isPending && <Spinner size="sm" />}
      {prs.error && <InlineNotice variant="error">{prs.error.message}</InlineNotice>}
      <SettingsGroup title={t('github.tabs.pull_requests')}>
        {prs.data?.items.map(pr => (
          <SettingsRow
            key={pr.number}
            icon={<GitPullRequest />}
            title={
              <Button variant="text" onClick={() => open(pr.number)}>
                {pr.title}
              </Button>
            }
            description={[
              '#' + pr.number,
              pr.authorLogin,
              pr.head + ' → ' + pr.base,
              pr.draft && t('repoReview.draft'),
              pr.head === branch &&
                binding.repo.split('/')[0].toLowerCase() === pr.headOwner.toLowerCase() &&
                t('repoReview.currentBranch'),
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
        {prs.data?.items.length === 0 && <SettingsRow title={t('github.no_prs')} />}
      </SettingsGroup>
      <CursorPager pages={pages} next={prs.data?.nextCursor} />
    </>
  );
}

function WorkspaceRepository({ root }: { root: string }) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [setupOpen, setSetupOpen] = useState(false);
  const query = useQuery({ ...repositoryState(root), enabled: !!root });
  const binding = query.data?.binding;
  const disconnect = useMutation({
    mutationFn: () => repositoryApi(root, '', {}, { method: 'DELETE' }),
    onSuccess: async () => {
      setParams({ root });
      await cache.invalidateQueries({ queryKey: ['github-state', root] });
    },
  });
  const number = Number(params.get('pr'));
  return (
    <Page bodyScroll="auto">
      <Container padding="px-4 py-4 sm:px-6" innerPadding="p-0">
        <ScreenBody width="narrow" padded={false}>
          {(!binding || !number) && (
            <ScreenHeader
              title={binding?.repo ?? t('github.tabs.pull_requests')}
              subtitle={folderBasename(root)}
              actions={
                binding && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={disconnect.isPending}
                    onClick={() => disconnect.mutate()}>
                    {t('repoReview.disconnect')}
                  </Button>
                )
              }
            />
          )}
          {(!root || query.error || disconnect.error) && (
            <InlineNotice variant="error" role="alert">
              {query.error?.message ?? disconnect.error?.message ?? t('repoReview.selectWorkspace')}
            </InlineNotice>
          )}
          {root && query.isPending && <Spinner size="sm" />}
          {query.data && !binding && (
            <div>
              <Button onClick={() => setSetupOpen(true)}>{t('github.connect_action')}</Button>
            </div>
          )}
          {setupOpen && (
            <RepositoryDialog
              root={root}
              onClose={() => setSetupOpen(false)}
              onReady={() => setSetupOpen(false)}
            />
          )}
          {binding &&
            (number > 0 ? (
              <PullReview
                key={binding.id + '-' + number}
                root={root}
                binding={binding}
                number={number}
                back={() => setParams({ root })}
              />
            ) : (
              <>
                <P variant="muted">
                  {binding.name} · {t('repoReview.attached')}
                </P>
                <PullList
                  key={binding.id}
                  root={root}
                  binding={binding}
                  branch={query.data?.branch}
                  open={n => setParams({ root, pr: String(n) })}
                />
              </>
            ))}
        </ScreenBody>
      </Container>
    </Page>
  );
}
export default function RepositoryPage() {
  const [params] = useSearchParams();
  const root = params.get('root') ?? '';
  return <WorkspaceRepository key={root} root={root} />;
}
