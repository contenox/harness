import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { initialAcpSessionState } from '../../../hooks/acpSessionState';
import { EMPTY_SESSION_KEY } from '../../../hooks/acpWorkspaceState';
import { promoteChatPane, useChatPane } from '../../../hooks/chatPaneStore';
import { useAcpWorkspace } from '../../../hooks/useAcpWorkspace';
import { useAgentTitles } from '../../../hooks/useAgentTitles';
import { useSetupStatus } from '../../../hooks/useSetupStatus';
import { useWorkspaceFiles } from '../../../hooks/useWorkspaceFiles';
import { useWorkspaceRoots } from '../../../hooks/useWorkspaceRoots';
import {
  externalAgentFromMeta,
  type SessionConfigOption,
  type SessionConfigOptionValue,
} from '../../../lib/acp';
import { classifyAcpExecutionError } from '../../../lib/acpFailureKind';
import { adoptResultFromMeta } from '../../../lib/adoptMeta';
import { useStagedAgent } from '../../../lib/stagedAgent';
import { useStagedRoot } from '../../../lib/stagedRoot';
import type { SearchLocation } from '../../../lib/workspaceReplace';
import { canAttachAudio } from '../lib/audioAttachments';
import {
  splitComposerOptions,
  withLiveModelValues,
  WORKSPACE_ROOT_CONFIG_ID,
} from '../lib/composerChips';
import { canAttachImages } from '../lib/imageAttachments';
import { selectAvailableCommands } from '../lib/slashMenuState';
import { submitChatTurn, type PromptPayload, type SubmitPayload } from '../lib/submitTurn';
import {
  mostRecentProjectRoot,
  relativeWorkspacePath,
  resolveWorkspaceRoot,
} from '../lib/workspaceRoot';
import { useWorkspaceDispatch } from './useWorkspaceDispatch';

const HITL_POLICY_CONFIG_ID = 'hitl-policy';

function configOptionCurrentValue(options: SessionConfigOption[], id: string): string | undefined {
  return options.find(o => o.id === id)?.currentValue;
}

export function overlayStagedValues(
  options: SessionConfigOption[],
  staged: Record<string, SessionConfigOptionValue>,
): SessionConfigOption[] {
  if (options.length === 0 || Object.keys(staged).length === 0) return options;
  return options.map(opt => {
    const value = staged[opt.id];
    return value === undefined ? opt : { ...opt, currentValue: String(value) };
  });
}

/**
 * Orchestration for one chat tab: which session / root / agent it shows, staged (pre-session)
 * config, the right pane, and the submit / cancel / config actions. Holds no composer state, so
 * typing never re-renders whatever consumes this hook.
 */
export function useChatSession(
  sessionId: string | null,
  onSessionCreated: (sessionId: string) => void,
  active: boolean,
) {
  const navigate = useNavigate();
  const acp = useAcpWorkspace();
  const {
    workspace,
    sessions,
    newSession,
    sendPrompt,
    runTerminal,
    cancel,
    setConfigOption,
    applyConfigOptions,
    controller,
  } = acp;

  const sessionKey = sessionId ?? EMPTY_SESSION_KEY;
  const session = sessions.slices[sessionKey] ?? initialAcpSessionState;
  const onEmptyChat = sessionId == null;

  const { stagedAgent, setStagedAgent } = useStagedAgent();
  const sessionInfo = workspace.sessions.find(s => s.sessionId === sessionId);
  const sessionAgentName = externalAgentFromMeta(sessionInfo?._meta);
  const adopted = adoptResultFromMeta(sessionInfo?._meta);
  const stagedExternalAgent = onEmptyChat ? stagedAgent : null;
  const titleOf = useAgentTitles();
  const attributionAgentName = titleOf(sessionAgentName ?? workspace.agentName);
  const sessionAgentTitle = titleOf(sessionAgentName);
  const stagedAgentTitle = titleOf(stagedExternalAgent);

  const [stagedConfig, setStagedConfig] = useState<Record<string, SessionConfigOptionValue>>({});
  // Keep the explicit project above routes. Consuming it into component state
  // makes Back reopen the most recent chat's project instead of this draft.
  const { stagedRoot, setStagedRoot: selectProject } = useStagedRoot();
  const defaultRoot = configOptionCurrentValue(
    workspace.workspaceConfigOptions,
    WORKSPACE_ROOT_CONFIG_ID,
  );
  const { roots: projectRoots, defaultRoot: localRoot } = useWorkspaceRoots();
  const recentRoot = useMemo(
    () => mostRecentProjectRoot(workspace.sessions, projectRoots),
    [workspace.sessions, projectRoots],
  );
  const workspaceRoot = resolveWorkspaceRoot({
    onEmptyChat,
    stagedRoot: stagedRoot ?? undefined,
    recentRoot,
    defaultRoot: defaultRoot ?? localRoot?.path,
    activeSessionCwd: sessionInfo?.cwd ?? null,
  });

  const currentHitlPolicy = onEmptyChat
    ? configOptionCurrentValue(
        overlayStagedValues(workspace.workspaceConfigOptions, stagedConfig),
        HITL_POLICY_CONFIG_ID,
      )
    : configOptionCurrentValue(session.configOptions, HITL_POLICY_CONFIG_ID);
  const files = useWorkspaceFiles(workspaceRoot, currentHitlPolicy, active);

  const paneKey =
    sessionId ?? (workspaceRoot ? EMPTY_SESSION_KEY + ':' + workspaceRoot : EMPTY_SESSION_KEY);
  const { state: paneState, dispatch } = useChatPane(paneKey);
  const dispatchPane = useWorkspaceDispatch(dispatch);
  const openFile = useCallback(
    (path: string, reveal?: SearchLocation) => {
      const relative = relativeWorkspacePath(path, workspaceRoot, window.contenoxDesktop?.platform);
      if (relative !== null) dispatchPane({ type: 'openFile', path: relative, reveal });
    },
    [dispatchPane, workspaceRoot],
  );
  const canOpenFile = useCallback(
    (path: string) =>
      relativeWorkspacePath(path, workspaceRoot, window.contenoxDesktop?.platform) != null,
    [workspaceRoot],
  );
  const openTerminal = useCallback(
    () => dispatchPane({ type: 'show', pane: 'terminal' }),
    [dispatchPane],
  );
  const closePane = useCallback(() => dispatchPane({ type: 'close' }), [dispatchPane]);

  const { refetch: refetchSetupStatus } = useSetupStatus(true);
  const lastRefetchedErrorRef = useRef<string | null>(null);
  useEffect(() => {
    if (!session.error) {
      lastRefetchedErrorRef.current = null;
      return;
    }
    if (lastRefetchedErrorRef.current === session.error) return;
    if (classifyAcpExecutionError(session.error) === 'generic') return;
    lastRefetchedErrorRef.current = session.error;
    void refetchSetupStatus();
  }, [session.error, refetchSetupStatus]);

  const openSettings = useCallback(() => navigate('/settings'), [navigate]);

  const submit = useCallback(
    (payload: SubmitPayload) =>
      submitChatTurn(
        {
          sessionId,
          workspaceRoot,
          stagedExternalAgent,
          stagedConfig,
          newSession,
          applyConfigOptions,
          sendPrompt,
          runTerminal,
          openTerminal,
          clearStagedAgent: () => setStagedAgent(null),
          onSessionCreated: sid => {
            promoteChatPane(paneKey, sid);
            onSessionCreated(sid);
          },
        },
        payload,
      ),
    [
      sessionId,
      workspaceRoot,
      stagedExternalAgent,
      stagedConfig,
      newSession,
      applyConfigOptions,
      sendPrompt,
      runTerminal,
      openTerminal,
      setStagedAgent,
      onSessionCreated,
      paneKey,
    ],
  );

  const changeConfig = useCallback(
    (configId: string, value: SessionConfigOptionValue) => {
      if (sessionId != null) setConfigOption(configId, value);
      else if (configId === WORKSPACE_ROOT_CONFIG_ID && typeof value === 'string')
        selectProject(value);
      else setStagedConfig(prev => ({ ...prev, [configId]: value }));
    },
    [sessionId, setConfigOption, selectProject],
  );

  const refreshCatalog = useCallback(() => {
    void controller.refreshWorkspaceConfigOptions();
  }, [controller]);

  const stagedAgentOptions = useQuery({
    queryKey: ['agent-config-options', stagedExternalAgent, workspaceRoot],
    queryFn: () =>
      controller.agentConfigOptions(stagedExternalAgent ?? '', workspaceRoot ?? undefined),
    enabled: !!stagedExternalAgent,
    staleTime: 30_000,
  });

  const sourceOptions = onEmptyChat
    ? stagedExternalAgent
      ? overlayStagedValues(stagedAgentOptions.data ?? [], stagedConfig)
      : overlayStagedValues(workspace.workspaceConfigOptions, stagedConfig)
    : sessionAgentName == null
      ? withLiveModelValues(session.configOptions, workspace.workspaceConfigOptions)
      : session.configOptions;
  const chipOptions = useMemo(() => splitComposerOptions(sourceOptions ?? []), [sourceOptions]);

  return {
    sessionId,
    controller,
    onEmptyChat,
    session,
    workspaceStatus: workspace.status,
    attributionAgentName,
    sessionAgentName,
    steer:
      sessionId && !sessionAgentName && controller.canSteer(sessionId)
        ? (payload: PromptPayload) =>
            controller.steer(
              sessionId,
              payload.text,
              payload.mentions,
              payload.images,
              payload.takeAudio(),
            )
        : undefined,
    sessionAgentTitle,
    stagedAgentTitle,
    adopted,
    stagedExternalAgent,
    workspaceRoot,
    files,
    paneKey,
    paneState,
    dispatchPane,
    openFile,
    canOpenFile,
    closePane,
    openSettings,
    respondPermission: acp.respondPermission,
    cancel,
    submit,
    changeConfig,
    selectProject,
    refreshCatalog,
    chipOptions,
    configOptions: sourceOptions ?? [],
    imagesSupported: canAttachImages(workspace.promptCapabilities),
    audioSupported: canAttachAudio(workspace.promptCapabilities),
    availableCommands: selectAvailableCommands(
      session.availableCommands,
      workspace.workspaceAvailableCommands,
    ),
  };
}

export type ChatSessionModel = ReturnType<typeof useChatSession>;
