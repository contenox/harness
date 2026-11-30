import {
  AcpClient,
  AcpError,
  agentMeta,
  availableCommandsFromInit,
  createAcpClient,
  JSON_RPC_ERROR_CODES,
  missionAskFromMeta,
  workspaceConfigOptionsFromInit,
  type PromptCapabilities,
  type SessionConfigOption,
  type SessionConfigOptionValue,
  type SessionEventHandlers,
  type SessionId,
  type SessionInfo,
  type Transport,
} from '../lib/acp';
import { adoptMeta, type AdoptRef } from '../lib/adoptMeta';
import type { Connector, SessionMcpServerInput } from '../lib/connectorTypes';
import type { PendingAudioAttachment } from '../pages/chat/lib/audioAttachments';
import type { PendingImageAttachment } from '../pages/chat/lib/imageAttachments';
import { promptBlocksFromDraft, type WorkspaceFileRef } from '../pages/chat/lib/mentions';
import type { AcpSessionAction } from './acpSessionState';
import {
  EMPTY_SESSION_KEY,
  type AcpSessionsAction,
  type AcpWorkspaceAction,
} from './acpWorkspaceState';

export type WorkspaceDispatch = (action: AcpWorkspaceAction) => void;
export type SessionsDispatch = (action: AcpSessionsAction) => void;

export interface AcpWorkspaceControllerDeps {
  /**
   * Builds the transport for a runtime. `target` is '' for the default runtime or a project
   * folder path for that project's own runtime; `attempt` > 0 means a reconnect (re-ensure the
   * runtime, it may have idle-stopped).
   */
  createTransport: (target: string, attempt: number) => Transport | Promise<Transport>;
  /**
   * Maps a session cwd to the project target that owns it ('' = default runtime). Omit when
   * everything is served by one runtime.
   */
  resolveProject?: (cwd: string) => Promise<string>;
  createClient?: (transport: Transport) => AcpClient;
  cwd?: string;
  /**
   * Adapter for the runtime's ext method that returns the current workspace config options (used
   * by the empty chat). Return null when unsupported. Called after every (re)connect; the result
   * replaces the options from `initialize`.
   */
  fetchWorkspaceConfigOptions?: (client: AcpClient) => Promise<SessionConfigOption[] | null>;
  onAgentDeclarationsChanged?: () => void;
}

export interface AcpWorkspaceController {
  connect(): Promise<void>;
  refreshSessions(): Promise<void>;
  newSession(cwd?: string, agentName?: string | null): Promise<SessionId>;
  adoptSession(ref: AdoptRef, cwd?: string): Promise<SessionId>;
  openSession(id: SessionId): Promise<void>;
  openSessionTab(id: SessionId): Promise<void>;
  closeSessionTab(id: SessionId): void;
  focusSession(id: SessionId): void;
  focusEmptyTab(): void;
  deleteSession(id: SessionId): Promise<void>;
  clearActiveSession(): void;
  canSteer(sid: SessionId): boolean;
  steer(
    sid: SessionId,
    text: string,
    mentions?: WorkspaceFileRef[],
    images?: PendingImageAttachment[],
    audio?: PendingAudioAttachment[],
  ): Promise<void>;
  sendPrompt(
    text: string,
    mentions?: WorkspaceFileRef[],
    images?: PendingImageAttachment[],
    audio?: PendingAudioAttachment[],
  ): boolean;
  runTerminal(command: string): Promise<void>;
  respondPermission(optionId: string): void;
  cancel(): void;
  setConfigOption(configId: string, value: SessionConfigOptionValue): Promise<void>;
  applyConfigOptions(
    options: Array<{ configId: string; value: SessionConfigOptionValue }>,
  ): Promise<void>;
  reconnect(): Promise<void>;
  /** Re-reads the workspace config options through the ext-method adapter (no-op without one). */
  refreshWorkspaceConfigOptions(): Promise<void>;
  agentConfigOptions(agent: string, cwd?: string): Promise<SessionConfigOption[]>;
  sessionConnectors(sessionId: string): Promise<Connector[]>;
  setSessionConnector(sessionId: string, name: string, enabled: boolean): Promise<Connector[]>;
  addSessionConnector(sessionId: string, server: SessionMcpServerInput): Promise<Connector[]>;
  setSessionConnectorTool(
    sessionId: string,
    name: string,
    tool: string,
    enabled: boolean,
  ): Promise<Connector[]>;
  removeSessionConnector(sessionId: string, name: string): Promise<Connector[]>;
  /** Replaces the workspace config options (e.g. from a change notification). */
  setWorkspaceConfigOptions(configOptions: SessionConfigOption[]): void;
  dispose(): void;
}

const MAX_RECONNECT_ATTEMPTS = 8;
const RECONNECT_BASE_DELAY_MS = 1000;
const RECONNECT_MAX_DELAY_MS = 30000;

export const PROMPT_STALL_TIMEOUT_MS = 120_000;
const STALLED_TURN_MESSAGE =
  'The agent stopped responding before the turn completed (no result received).';

let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function isAuthRequired(err: unknown): boolean {
  return err instanceof AcpError && err.code === JSON_RPC_ERROR_CODES.authRequired;
}

function classifySessionOpenFailure(err: unknown): 'not_found' | 'error' {
  if (
    err instanceof AcpError &&
    (err.code === JSON_RPC_ERROR_CODES.resourceNotFound ||
      err.code === JSON_RPC_ERROR_CODES.invalidParams)
  ) {
    return 'not_found';
  }
  return 'error';
}

interface ProjectConn {
  target: string;
  client: AcpClient;
  transport: Transport;
}

interface OpenSessionEntry {
  /** '' = default runtime connection, otherwise the project path owning the connection. */
  target: string;
  unsubscribe: () => void;
  currentTurnId: string;
  promptInFlight: boolean;
  promptDone?: Promise<boolean>;
  firstActivity?: Promise<void>;
  signalActivity?: () => void;
  permissionResolve: ((optionId: string) => void) | null;
  permissionReject: ((err: Error) => void) | null;
  stallTimer: ReturnType<typeof setTimeout> | null;
  turnSettled: boolean;
}

export function createAcpWorkspaceController(
  deps: AcpWorkspaceControllerDeps,
  workspaceDispatch: WorkspaceDispatch,
  sessionsDispatch: SessionsDispatch,
): AcpWorkspaceController {
  const cwd = deps.cwd ?? '/';
  // Older sessions may omit cwd. Preserve the controller default for those records.
  const cwdFor = (id: SessionId): string => sessionCwds.get(id) ?? cwd;
  const buildClient = deps.createClient ?? ((transport: Transport) => createAcpClient(transport));

  let disposed = false;
  let client: AcpClient | null = null;
  let currentTransport: Transport | null = null;
  let connectPromise: Promise<void> | null = null;
  let sessionIndex: { client: AcpClient; ready: Promise<void>; complete: boolean } | null = null;
  const openingTabs = new Map<SessionId, { done: Promise<void>; cancel: AbortController }>();

  const openSessions = new Map<SessionId, OpenSessionEntry>();
  const projectConns = new Map<string, ProjectConn>();
  const projectConnecting = new Map<string, Promise<ProjectConn>>();
  const projectReconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const sessionCwds = new Map<SessionId, string>();
  let focusedSessionId: SessionId | null = null;

  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  function keyOf(sid: SessionId | null): string {
    return sid ?? EMPTY_SESSION_KEY;
  }

  function sessionDispatch(sid: SessionId | null, action: AcpSessionAction): void {
    sessionsDispatch({ type: 'session_dispatch', key: keyOf(sid), action });
  }

  function removeSlice(sid: SessionId): void {
    sessionsDispatch({ type: 'session_closed', key: keyOf(sid) });
  }

  function setFocus(sid: SessionId | null): void {
    focusedSessionId = sid;
    sessionsDispatch({ type: 'session_focused', key: keyOf(sid) });
    workspaceDispatch({ type: 'active_session_changed', sessionId: sid });
  }

  function entryClient(sid: SessionId | null): AcpClient | null {
    if (!sid) return null;
    const target = openSessions.get(sid)?.target ?? '';
    return target === '' ? client : (projectConns.get(target)?.client ?? null);
  }

  async function targetForCwd(sessionCwd: string | undefined): Promise<string> {
    if (!deps.resolveProject || !sessionCwd) return '';
    return deps.resolveProject(sessionCwd);
  }

  async function clientForTarget(target: string): Promise<AcpClient> {
    if (target === '') {
      if (!client) throw new Error('acp: workspace controller is not connected');
      return client;
    }
    return (await getProjectConn(target)).client;
  }

  function getProjectConn(target: string): Promise<ProjectConn> {
    const existing = projectConns.get(target);
    if (existing) return Promise.resolve(existing);
    let pending = projectConnecting.get(target);
    if (!pending) {
      pending = (async () => {
        const established = await establishConnection(target, 0);
        if (disposed) {
          established.transport.close();
          throw new Error('acp: workspace controller disposed');
        }
        return adoptProjectConn(target, established.client, established.transport);
      })().finally(() => projectConnecting.delete(target));
      projectConnecting.set(target, pending);
    }
    return pending;
  }

  function adoptProjectConn(target: string, c: AcpClient, transport: Transport): ProjectConn {
    const conn: ProjectConn = { target, client: c, transport };
    projectConns.set(target, conn);
    transport.onClose(() => handleProjectClose(conn));
    return conn;
  }

  function sessionsOfTarget(target: string): SessionId[] {
    return [...openSessions.entries()].filter(([, e]) => e.target === target).map(([sid]) => sid);
  }

  function closeIdleProject(target: string): void {
    if (target === '' || sessionsOfTarget(target).length > 0) return;
    const conn = projectConns.get(target);
    if (!conn) return;
    projectConns.delete(target);
    conn.client.close();
  }

  function handleProjectClose(conn: ProjectConn): void {
    if (disposed || projectConns.get(conn.target) !== conn) return;
    projectConns.delete(conn.target);
    const sids = sessionsOfTarget(conn.target);
    if (sids.length === 0) return;
    for (const sid of sids) {
      const entry = openSessions.get(sid);
      if (entry) {
        clearStallTimer(entry);
        entry.turnSettled = true;
        entry.promptInFlight = false;
      }
      sessionDispatch(sid, { type: 'connection_lost' });
    }
    scheduleProjectReconnect(conn.target, 0);
  }

  function scheduleProjectReconnect(target: string, attemptIndex: number): void {
    if (disposed) return;
    const delay = Math.min(RECONNECT_BASE_DELAY_MS * 2 ** attemptIndex, RECONNECT_MAX_DELAY_MS);
    const timer = setTimeout(() => {
      projectReconnectTimers.delete(target);
      void attemptProjectReconnect(target, attemptIndex);
    }, delay);
    projectReconnectTimers.set(target, timer);
  }

  async function attemptProjectReconnect(target: string, attemptIndex: number): Promise<void> {
    if (disposed || projectConns.has(target)) return;
    const sids = sessionsOfTarget(target);
    if (sids.length === 0) return;
    try {
      const established = await establishConnection(target, attemptIndex + 1);
      if (disposed) {
        established.transport.close();
        return;
      }
      const conn = adoptProjectConn(target, established.client, established.transport);
      for (const sid of sids) {
        if (disposed) return;
        if (openSessions.has(sid)) await restoreOneSession(sid, conn.client);
      }
    } catch (err) {
      if (disposed) return;
      if (isAuthRequired(err)) {
        workspaceDispatch({ type: 'setup_required', message: errMessage(err) });
        return;
      }
      const next = attemptIndex + 1;
      if (next < MAX_RECONNECT_ATTEMPTS) scheduleProjectReconnect(target, next);
    }
  }

  function trackSubscription(sid: SessionId, c: AcpClient, target = ''): OpenSessionEntry {
    const entry: OpenSessionEntry = {
      target,
      unsubscribe: () => {},
      currentTurnId: '',
      promptInFlight: false,
      permissionResolve: null,
      permissionReject: null,
      stallTimer: null,
      turnSettled: true,
    };
    openSessions.set(sid, entry);
    entry.unsubscribe = c.subscribe(sid, buildSessionHandlers(sid));
    return entry;
  }

  function teardownSession(sid: SessionId, fallback: AcpClient | null): void {
    rejectPendingPermission(sid);
    const entry = openSessions.get(sid);
    const c = entryClient(sid) ?? fallback;
    clearStallTimer(entry);
    entry?.unsubscribe();
    openSessions.delete(sid);
    removeSlice(sid);
    if (c) void c.closeSession(sid).catch(() => {});
    if (entry) closeIdleProject(entry.target);
  }

  function guardAuthRequired(err: unknown): void {
    if (isAuthRequired(err)) {
      workspaceDispatch({ type: 'setup_required', message: errMessage(err) });
    }
  }

  async function runGuarded<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      guardAuthRequired(err);
      throw err;
    }
  }

  function rejectPendingPermission(sid: SessionId): void {
    const entry = openSessions.get(sid);
    if (!entry) return;
    const reject = entry.permissionReject;
    entry.permissionResolve = null;
    entry.permissionReject = null;
    reject?.(new Error('acp: pending permission request was superseded'));
  }

  function rejectAllPendingPermissions(): void {
    for (const sid of openSessions.keys()) rejectPendingPermission(sid);
  }

  function clearStallTimer(entry: OpenSessionEntry | undefined): void {
    if (entry?.stallTimer) {
      clearTimeout(entry.stallTimer);
      entry.stallTimer = null;
    }
  }

  function armStallTimer(sid: SessionId): void {
    const entry = openSessions.get(sid);
    if (!entry || !entry.promptInFlight || entry.turnSettled) return;
    clearStallTimer(entry);
    entry.stallTimer = setTimeout(() => {
      const e = openSessions.get(sid);
      if (!e || e.turnSettled || !e.promptInFlight) return;
      e.stallTimer = null;
      e.turnSettled = true;
      e.promptInFlight = false;
      sessionDispatch(sid, { type: 'prompt_error', message: STALLED_TURN_MESSAGE });
    }, PROMPT_STALL_TIMEOUT_MS);
  }

  function noteActivity(sid: SessionId): void {
    const entry = openSessions.get(sid);
    if (entry?.signalActivity) {
      entry.signalActivity();
      entry.signalActivity = undefined;
    }
    if (entry?.promptInFlight && !entry.turnSettled && entry.stallTimer) armStallTimer(sid);
  }

  function buildSessionHandlers(sid: SessionId): SessionEventHandlers {
    const turnId = () => openSessions.get(sid)?.currentTurnId ?? '';
    const active = (fn: () => void) => {
      noteActivity(sid);
      fn();
    };
    return {
      onSteeringMessage: (text, id, status) =>
        active(() => sessionDispatch(sid, { type: 'steering_message', id, text, status })),
      onUserMessageChunk: (text, id, image, audio, attachmentIndex) =>
        active(() =>
          sessionDispatch(sid, {
            type: 'user_message_chunk',
            id: id ?? nextId('user'),
            text,
            image,
            audio,
            attachmentIndex,
          }),
        ),
      onMessageChunk: (text, id, image, meta) =>
        active(() =>
          sessionDispatch(sid, {
            type: 'message_chunk',
            id: id ?? turnId(),
            text,
            image,
            missionAsk: missionAskFromMeta(meta) ?? undefined,
          }),
        ),
      onThoughtChunk: (text, id) =>
        active(() => sessionDispatch(sid, { type: 'thought_chunk', id: id ?? turnId(), text })),
      onToolCall: event => active(() => sessionDispatch(sid, { type: 'tool_call', event })),
      onPlan: entries => active(() => sessionDispatch(sid, { type: 'plan', entries })),
      onUsage: usage => active(() => sessionDispatch(sid, { type: 'usage', usage })),
      onTerminalOutput: payload =>
        active(() => sessionDispatch(sid, { type: 'terminal_output', payload })),
      onAvailableCommands: commands => {
        sessionDispatch(sid, { type: 'available_commands', commands });
        // Fallback cache for runtimes that don't advertise commands on initialize.
        workspaceDispatch({ type: 'workspace_available_commands', commands });
      },
      onConfigOptions: configOptions =>
        sessionDispatch(sid, { type: 'config_options', configOptions }),
      onSessionInfo: info =>
        workspaceDispatch({
          type: 'session_upserted',
          session: { sessionId: sid, title: info.title, updatedAt: info.updatedAt },
        }),
      onPermissionRequest: request =>
        new Promise<string>((resolve, reject) => {
          const entry = openSessions.get(sid);
          if (entry) {
            entry.permissionResolve = resolve;
            entry.permissionReject = reject;
            clearStallTimer(entry);
          }
          sessionDispatch(sid, { type: 'permission_request', request });
        }),
      onPermissionCancelled: () => {
        const entry = openSessions.get(sid);
        const reject = entry?.permissionReject;
        if (entry) {
          entry.permissionResolve = null;
          entry.permissionReject = null;
        }
        sessionDispatch(sid, { type: 'permission_resolved' });
        reject?.(new Error('permission request withdrawn by the agent'));
        armStallTimer(sid);
      },
    };
  }

  async function establishConnection(
    target: string,
    attempt: number,
  ): Promise<{
    client: AcpClient;
    transport: Transport;
    agentName: string | null;
    workspaceConfigOptions: SessionConfigOption[];
    promptCapabilities: PromptCapabilities;
  }> {
    const transport = await deps.createTransport(target, attempt);
    const c = buildClient(transport);
    try {
      const init = await c.initialize();
      if (!disposed) {
        workspaceDispatch({
          type: 'workspace_available_commands',
          commands: availableCommandsFromInit(init),
        });
      }
      return {
        client: c,
        transport,
        agentName: init.agentInfo?.name ?? null,
        workspaceConfigOptions: workspaceConfigOptionsFromInit(init),
        promptCapabilities: init.agentCapabilities?.promptCapabilities ?? {},
      };
    } catch (err) {
      transport.close();
      throw err;
    }
  }

  function adoptClient(c: AcpClient, transport: Transport): void {
    client = c;
    currentTransport = transport;
    transport.onClose(() => handleTransportClose(transport));
    c.onWorkspaceConfigOptionsChanged?.(setWorkspaceConfigOptions);
    if (deps.onAgentDeclarationsChanged)
      c.onAgentDeclarationsChanged?.(deps.onAgentDeclarationsChanged);
  }

  async function readSessionIndex(c: AcpClient): Promise<void> {
    const collected: SessionInfo[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = await runGuarded(() => c.listSessions(cursor));
      collected.push(...(page.sessions ?? []));
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }
    if (disposed || client !== c) return;
    for (const s of collected) if (s.cwd) sessionCwds.set(s.sessionId, s.cwd);
    workspaceDispatch({ type: 'sessions_replaced', sessions: collected });
  }

  async function loadSessionIndex(c: AcpClient, refresh = false): Promise<void> {
    if (sessionIndex?.client === c && (!refresh || !sessionIndex.complete))
      return sessionIndex.ready;
    const entry = { client: c, ready: readSessionIndex(c), complete: false };
    sessionIndex = entry;
    try {
      await entry.ready;
      entry.complete = true;
    } catch (error) {
      if (sessionIndex === entry) sessionIndex = null;
      throw error;
    }
  }

  function connect(): Promise<void> {
    if (disposed) return Promise.reject(new Error('acp: workspace controller disposed'));
    if (!connectPromise) {
      connectPromise = doConnect();
    }
    return connectPromise;
  }

  async function refreshWorkspaceConfigOptionsFor(c: AcpClient): Promise<void> {
    if (!deps.fetchWorkspaceConfigOptions) return;
    try {
      const options = await deps.fetchWorkspaceConfigOptions(c);
      if (!disposed && options)
        workspaceDispatch({ type: 'workspace_config_options', configOptions: options });
    } catch {
      // Optional ext method: the options from initialize stay.
    }
  }

  async function agentConfigOptions(agent: string, cwd?: string): Promise<SessionConfigOption[]> {
    if (disposed || !client) return [];
    try {
      return (await client.agentConfigOptions(agent, cwd)) ?? [];
    } catch {
      return [];
    }
  }

  function connectorClient(sessionId: string) {
    if (disposed) throw new Error('Not connected to the runtime.');
    const c = entryClient(sessionId as SessionId) ?? client;
    if (!c) throw new Error('Not connected to the runtime.');
    return c;
  }

  async function sessionConnectors(sessionId: string): Promise<Connector[]> {
    return connectorClient(sessionId).sessionConnectors<Connector>(sessionId);
  }

  async function setSessionConnector(
    sessionId: string,
    name: string,
    enabled: boolean,
  ): Promise<Connector[]> {
    return connectorClient(sessionId).setSessionConnector<Connector>(sessionId, name, enabled);
  }

  async function setSessionConnectorTool(
    sessionId: string,
    name: string,
    tool: string,
    enabled: boolean,
  ): Promise<Connector[]> {
    return connectorClient(sessionId).setSessionConnectorTool<Connector>(
      sessionId,
      name,
      tool,
      enabled,
    );
  }

  async function addSessionConnector(
    sessionId: string,
    server: SessionMcpServerInput,
  ): Promise<Connector[]> {
    return connectorClient(sessionId).addSessionConnector<Connector>(sessionId, server);
  }

  async function removeSessionConnector(sessionId: string, name: string): Promise<Connector[]> {
    return connectorClient(sessionId).removeSessionConnector<Connector>(sessionId, name);
  }

  async function refreshWorkspaceConfigOptions(): Promise<void> {
    if (client) await refreshWorkspaceConfigOptionsFor(client);
  }

  function setWorkspaceConfigOptions(configOptions: SessionConfigOption[]): void {
    if (!disposed) workspaceDispatch({ type: 'workspace_config_options', configOptions });
  }

  async function doConnect(): Promise<void> {
    workspaceDispatch({ type: 'connecting' });
    try {
      const established = await establishConnection('', 0);
      if (disposed) {
        established.transport.close();
        return;
      }
      adoptClient(established.client, established.transport);
      workspaceDispatch({
        type: 'ready',
        agentName: established.agentName,
        workspaceConfigOptions: established.workspaceConfigOptions,
        promptCapabilities: established.promptCapabilities,
      });
      void refreshWorkspaceConfigOptionsFor(established.client);
      await loadSessionIndex(established.client);
    } catch (err) {
      if (disposed) return;
      guardAuthRequired(err);
      if (!isAuthRequired(err)) {
        workspaceDispatch({ type: 'error', message: errMessage(err) });
      }
    }
  }

  async function restoreOneSession(sid: SessionId, c: AcpClient): Promise<void> {
    const target = openSessions.get(sid)?.target ?? '';
    try {
      const result = await c.resumeSession(sid, cwdFor(sid));
      trackSubscription(sid, c, target);
      if (result.configOptions)
        sessionDispatch(sid, { type: 'config_options', configOptions: result.configOptions });
      sessionDispatch(sid, { type: 'connection_resumed' });
      return;
    } catch {}
    sessionDispatch(sid, { type: 'session_reset', sessionId: sid });
    trackSubscription(sid, c, target);
    try {
      const result = await c.loadSession(sid, cwdFor(sid));
      if (result.configOptions)
        sessionDispatch(sid, { type: 'config_options', configOptions: result.configOptions });
      sessionDispatch(sid, { type: 'connection_resumed' });
    } catch (err) {
      sessionDispatch(sid, {
        type: 'prompt_error',
        message: `failed to restore session after reconnect: ${errMessage(err)}`,
      });
    }
  }

  async function restoreOpenSessions(c: AcpClient): Promise<void> {
    for (const sid of sessionsOfTarget('')) {
      if (disposed) return;
      await restoreOneSession(sid, c);
    }
  }

  function scheduleReconnectAttempt(attemptIndex: number): void {
    if (disposed) return;
    const delay = Math.min(RECONNECT_BASE_DELAY_MS * 2 ** attemptIndex, RECONNECT_MAX_DELAY_MS);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void attemptReconnect(attemptIndex);
    }, delay);
  }

  async function attemptReconnect(attemptIndex: number): Promise<void> {
    if (disposed) return;
    try {
      const established = await establishConnection('', 1);
      if (disposed) {
        established.transport.close();
        return;
      }
      adoptClient(established.client, established.transport);
      workspaceDispatch({
        type: 'ready',
        agentName: established.agentName,
        workspaceConfigOptions: established.workspaceConfigOptions,
        promptCapabilities: established.promptCapabilities,
      });
      void refreshWorkspaceConfigOptionsFor(established.client);
      await restoreOpenSessions(established.client);
      if (disposed) return;
      await loadSessionIndex(established.client);
    } catch (err) {
      if (disposed) return;
      if (isAuthRequired(err)) {
        workspaceDispatch({ type: 'setup_required', message: errMessage(err) });
        return;
      }
      const next = attemptIndex + 1;
      if (next >= MAX_RECONNECT_ATTEMPTS) {
        workspaceDispatch({ type: 'disconnected' });
        return;
      }
      scheduleReconnectAttempt(next);
    }
  }

  function reconnect(): Promise<void> {
    if (disposed) return Promise.reject(new Error('acp: workspace controller disposed'));
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    workspaceDispatch({ type: 'reconnecting' });
    for (const target of new Set([...openSessions.values()].map(e => e.target))) {
      if (target === '' || projectConns.has(target)) continue;
      const timer = projectReconnectTimers.get(target);
      if (timer) clearTimeout(timer);
      projectReconnectTimers.delete(target);
      void attemptProjectReconnect(target, 0);
    }
    return attemptReconnect(0);
  }

  function handleTransportClose(transport: Transport): void {
    if (disposed) return;
    if (transport !== currentTransport) return;
    workspaceDispatch({ type: 'reconnecting' });
    for (const sid of sessionsOfTarget('')) {
      const entry = openSessions.get(sid);
      if (entry) {
        clearStallTimer(entry);
        entry.turnSettled = true;
        entry.promptInFlight = false;
      }
      sessionDispatch(sid, { type: 'connection_lost' });
    }
    scheduleReconnectAttempt(0);
  }

  async function refreshSessions(): Promise<void> {
    if (disposed || !client) return;
    await loadSessionIndex(client, true);
  }

  function focusEmpty(): void {
    sessionDispatch(null, { type: 'session_reset', sessionId: null });
    setFocus(null);
  }

  async function newSession(overrideCwd?: string, agentName?: string | null): Promise<SessionId> {
    if (disposed || !client) throw new Error('acp: workspace controller is not connected');
    const sessionCwd = overrideCwd && overrideCwd.trim() !== '' ? overrideCwd : cwd;
    const target = deps.resolveProject ? await targetForCwd(sessionCwd) : '';
    const c = await clientForTarget(target).catch(err => {
      sessionDispatch(focusedSessionId, { type: 'prompt_error', message: errMessage(err) });
      throw err;
    });

    const meta = agentName && agentName.trim() !== '' ? agentMeta(agentName.trim()) : undefined;

    const previousId = focusedSessionId;
    if (previousId) rejectPendingPermission(previousId);

    const result = await runGuarded(() => c.newSession(sessionCwd, [], meta)).catch(err => {
      if (!isAuthRequired(err)) {
        sessionDispatch(focusedSessionId, { type: 'prompt_error', message: errMessage(err) });
      }
      throw err;
    });
    const sid = result.sessionId;
    sessionCwds.set(sid, sessionCwd);

    sessionDispatch(sid, { type: 'session_reset', sessionId: sid });
    trackSubscription(sid, c, target);
    if (result.configOptions)
      sessionDispatch(sid, { type: 'config_options', configOptions: result.configOptions });

    workspaceDispatch({
      type: 'session_upserted',
      session: { sessionId: sid, cwd: sessionCwd, _meta: result._meta },
    });
    setFocus(sid);
    workspaceDispatch({ type: 'session_load_succeeded' });

    if (previousId && previousId !== sid) teardownSession(previousId, client);

    return sid;
  }

  async function adoptSession(ref: AdoptRef, overrideCwd?: string): Promise<SessionId> {
    if (disposed || !client) throw new Error('acp: workspace controller is not connected');
    const sessionCwd = overrideCwd && overrideCwd.trim() !== '' ? overrideCwd : cwd;
    const target = deps.resolveProject ? await targetForCwd(sessionCwd) : '';
    const c = await clientForTarget(target);
    const meta = adoptMeta(ref.instanceId, ref.sessionId);

    const result = await runGuarded(() => c.newSession(sessionCwd, [], meta)).catch(err => {
      if (!isAuthRequired(err)) {
        sessionDispatch(focusedSessionId, { type: 'prompt_error', message: errMessage(err) });
      }
      throw err;
    });
    const sid = result.sessionId;
    sessionCwds.set(sid, sessionCwd);
    const adoptedTitle = ref.title?.trim();

    sessionDispatch(sid, { type: 'session_reset', sessionId: sid });
    trackSubscription(sid, c, target);
    if (result.configOptions)
      sessionDispatch(sid, { type: 'config_options', configOptions: result.configOptions });
    workspaceDispatch({
      type: 'session_upserted',
      session: {
        sessionId: sid,
        cwd: sessionCwd,
        ...(adoptedTitle ? { title: adoptedTitle } : {}),
        _meta: result._meta,
      },
    });
    setFocus(sid);
    workspaceDispatch({ type: 'session_load_succeeded' });
    return sid;
  }

  async function openSessionTab(id: SessionId): Promise<void> {
    if (disposed) return;
    const pending = openingTabs.get(id);
    if (pending) {
      setFocus(id);
      return pending.done;
    }

    if (openSessions.has(id)) {
      setFocus(id);
      workspaceDispatch({ type: 'session_load_succeeded' });
      return;
    }

    const cancel = new AbortController();
    const done = loadTab(id, cancel.signal);
    openingTabs.set(id, { done, cancel });
    try {
      await done;
    } finally {
      if (openingTabs.get(id)?.done === done) openingTabs.delete(id);
    }
  }

  async function loadTab(id: SessionId, signal: AbortSignal): Promise<void> {
    const start = performance.now();
    workspaceDispatch({ type: 'session_load_start' });
    setFocus(id);
    sessionDispatch(id, { type: 'session_reset', sessionId: id });

    let target = '';
    let c: AcpClient;
    let sessionCwd: string;
    try {
      if (!client) await connect();
      if (disposed || signal.aborted) return;
      if (!client) throw new Error('acp: workspace controller is not connected');
      const indexClient = client;
      if (!sessionCwds.has(id)) await loadSessionIndex(indexClient);
      if (disposed || signal.aborted) return;
      if (indexClient !== client)
        throw new Error('The workspace connection changed. Reopen the session to retry.');
      const savedCwd = sessionCwds.get(id);
      sessionCwd = savedCwd ?? cwd;
      target = await targetForCwd(savedCwd);
      if (disposed || signal.aborted) return;
      c = await clientForTarget(target);
    } catch (err) {
      if (disposed || signal.aborted) return;
      removeSlice(id);
      if (focusedSessionId === id) {
        focusEmpty();
        workspaceDispatch({ type: 'session_load_failed', message: errMessage(err) });
      }
      return;
    }
    if (disposed || signal.aborted) {
      closeIdleProject(target);
      return;
    }
    trackSubscription(id, c, target);

    try {
      const result = await runGuarded(() => c.loadSession(id, sessionCwd));
      if (disposed || signal.aborted) return;
      if (result.configOptions)
        sessionDispatch(id, { type: 'config_options', configOptions: result.configOptions });
    } catch (err) {
      if (disposed || signal.aborted) return;
      teardownSession(id, c);
      if (focusedSessionId === id) focusEmpty();
      if (classifySessionOpenFailure(err) === 'not_found') {
        workspaceDispatch({ type: 'session_load_not_found' });
      } else {
        workspaceDispatch({ type: 'session_load_failed', message: errMessage(err) });
      }
      return;
    }

    workspaceDispatch({ type: 'session_load_succeeded' });
    performance.clearMeasures('contenox.session.load');
    performance.measure('contenox.session.load', { start });
  }

  async function openSession(id: SessionId): Promise<void> {
    if (disposed || !client) return;
    if (focusedSessionId === id) return;
    const c = client;
    const previousId = focusedSessionId;
    await openSessionTab(id);
    if (previousId && previousId !== id) teardownSession(previousId, c);
  }

  function closeSessionTab(id: SessionId): void {
    if (disposed) return;
    const pending = openingTabs.get(id);
    pending?.cancel.abort();
    openingTabs.delete(id);
    if (!pending && !openSessions.has(id)) return;
    const wasFocused = focusedSessionId === id;
    if (openSessions.has(id)) teardownSession(id, client);
    else removeSlice(id);
    if (wasFocused) {
      const next = openSessions.keys().next();
      if (next.done) focusEmpty();
      else setFocus(next.value);
    }
  }

  function focusSession(id: SessionId): void {
    if (disposed || !openSessions.has(id)) return;
    setFocus(id);
  }

  function focusEmptyTab(): void {
    if (disposed) return;
    focusEmpty();
  }

  async function deleteSession(id: SessionId): Promise<void> {
    if (disposed || !client) return;
    const c = entryClient(id) ?? client;

    if (openSessions.has(id)) {
      const wasFocused = focusedSessionId === id;
      teardownSession(id, c);
      if (wasFocused) focusEmpty();
    }

    await runGuarded(() => c.deleteSession(id));
    workspaceDispatch({ type: 'session_removed', sessionId: id });
  }

  function clearActiveSession(): void {
    if (disposed) return;
    const previousId = focusedSessionId;
    if (!previousId) return;
    teardownSession(previousId, client);
    focusEmpty();
  }

  function sendPrompt(
    text: string,
    mentions: WorkspaceFileRef[] = [],
    images: PendingImageAttachment[] = [],
    audio: PendingAudioAttachment[] = [],
  ): boolean {
    return !!focusedSessionId && sendPromptTo(focusedSessionId, text, mentions, images, audio);
  }

  function sendPromptTo(
    sid: SessionId,
    text: string,
    mentions: WorkspaceFileRef[] = [],
    images: PendingImageAttachment[] = [],
    audio: PendingAudioAttachment[] = [],
  ): boolean {
    if (disposed || !client) return false;
    const entry = openSessions.get(sid);
    if (!entry || entry.promptInFlight) return false;
    const c = entryClient(sid);
    if (!c) return false;
    const blocks = promptBlocksFromDraft(text, mentions, images, audio);
    if (blocks.length === 0) return false;
    entry.currentTurnId = nextId('assistant');

    const echoId = nextId('user');
    sessionDispatch(sid, { type: 'user_message_chunk', id: echoId, text });
    for (const image of images) {
      sessionDispatch(sid, {
        type: 'user_message_chunk',
        id: echoId,
        text: '',
        image: { data: image.data, mimeType: image.mimeType },
      });
    }
    for (const clip of audio) {
      sessionDispatch(sid, {
        type: 'user_message_chunk',
        id: echoId,
        text: '',
        audio: { data: clip.data, mimeType: clip.mimeType },
      });
    }
    sessionDispatch(sid, { type: 'prompt_start' });
    entry.promptInFlight = true;
    entry.turnSettled = false;
    entry.firstActivity = new Promise<void>(resolve => {
      entry.signalActivity = resolve;
    });
    armStallTimer(sid);

    const completion = c
      .prompt(sid, blocks)
      .then(({ stopReason }) => {
        const e = openSessions.get(sid);
        if (e !== entry || e.promptDone !== completion) return false;
        clearStallTimer(e);
        if (e.turnSettled) return false;
        e.turnSettled = true;
        e.promptInFlight = false;
        e.permissionResolve = null;
        e.permissionReject = null;
        sessionDispatch(sid, { type: 'prompt_end', stopReason });
        return stopReason === 'end_turn';
      })
      .catch((err: unknown) => {
        const e = openSessions.get(sid);
        if (e !== entry || e.promptDone !== completion) return false;
        clearStallTimer(e);
        e.promptInFlight = false;
        if (!disposed) guardAuthRequired(err);
        if (e.turnSettled) return false;
        e.turnSettled = true;
        sessionDispatch(sid, { type: 'prompt_error', message: errMessage(err) });
        return false;
      });
    entry.promptDone = completion;
    return true;
  }

  async function steer(
    sid: SessionId,
    text: string,
    mentions: WorkspaceFileRef[] = [],
    images: PendingImageAttachment[] = [],
    audio: PendingAudioAttachment[] = [],
  ): Promise<void> {
    const entry = openSessions.get(sid);
    const c = entryClient(sid);
    const blocks = promptBlocksFromDraft(text, mentions, images, audio);
    if (!entry || !c?.supportsSteering || !blocks.length) throw new Error('Steering unavailable');
    const completion = entry.promptDone;
    if (entry.promptInFlight) {
      const starting = entry.signalActivity && entry.firstActivity;
      if ((await c.steer(sid, blocks)).queued) return;
      // Admission can also race the original prompt's startup. Retry once the
      // runtime produces its first event if that prompt is still running.
      if (starting) {
        await Promise.race([starting, completion]);
        if (
          openSessions.get(sid) === entry &&
          entry.promptDone === completion &&
          entry.promptInFlight &&
          (await c.steer(sid, blocks)).queued
        )
          return;
      }
    }
    // The runtime finished between the keystroke and admission. Wait for its
    // response before opening the follow-up on the same session, even if focus moved.
    if (completion && !(await completion)) throw new Error('Turn interrupted');
    if (openSessions.get(sid) !== entry || !sendPromptTo(sid, text, mentions, images, audio))
      throw new Error('Follow-up unavailable');
  }

  async function runTerminal(command: string): Promise<void> {
    if (disposed || !client || !focusedSessionId) return;
    const sid = focusedSessionId;
    const c = entryClient(sid);
    if (!c) return;
    const res = await runGuarded(() => c.runTerminal(sid, command));
    if (openSessions.has(sid)) {
      sessionDispatch(sid, {
        type: 'terminal_card',
        id: nextId('term'),
        command,
        output: res.output ?? '',
      });
    }
  }

  function respondPermission(optionId: string): void {
    if (!focusedSessionId) return;
    const entry = openSessions.get(focusedSessionId);
    const resolve = entry?.permissionResolve;
    if (entry) {
      entry.permissionResolve = null;
      entry.permissionReject = null;
    }
    if (!resolve) return;
    sessionDispatch(focusedSessionId, { type: 'permission_resolved' });
    resolve(optionId);
    armStallTimer(focusedSessionId);
  }

  function cancel(): void {
    const c = entryClient(focusedSessionId);
    if (!c || !focusedSessionId) return;
    c.cancel(focusedSessionId);
  }

  async function setConfigOption(configId: string, value: SessionConfigOptionValue): Promise<void> {
    if (disposed || !client || !focusedSessionId) return;
    const sid = focusedSessionId;
    const c = entryClient(sid);
    if (!c) return;
    const result = await runGuarded(() => c.setConfigOption(sid, configId, value));
    sessionDispatch(sid, { type: 'config_options', configOptions: result.configOptions });
  }

  async function applyConfigOptions(
    options: Array<{ configId: string; value: SessionConfigOptionValue }>,
  ): Promise<void> {
    if (disposed || !client || !focusedSessionId || options.length === 0) return;
    const sid = focusedSessionId;
    try {
      for (const { configId, value } of options) {
        await setConfigOption(configId, value);
      }
    } catch (err) {
      if (openSessions.has(sid))
        sessionDispatch(sid, { type: 'prompt_error', message: errMessage(err) });
      throw err;
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    rejectAllPendingPermissions();
    for (const entry of openSessions.values()) clearStallTimer(entry);
    for (const timer of projectReconnectTimers.values()) clearTimeout(timer);
    projectReconnectTimers.clear();
    for (const conn of projectConns.values()) conn.client.close();
    projectConns.clear();
    client?.close();
    client = null;
    currentTransport = null;
  }

  return {
    connect,
    refreshSessions,
    newSession,
    adoptSession,
    openSession,
    openSessionTab,
    closeSessionTab,
    focusSession,
    focusEmptyTab,
    deleteSession,
    clearActiveSession,
    sendPrompt,
    canSteer: sid => entryClient(sid)?.supportsSteering === true,
    steer,
    runTerminal,
    respondPermission,
    cancel,
    setConfigOption,
    applyConfigOptions,
    reconnect,
    refreshWorkspaceConfigOptions,
    agentConfigOptions,
    sessionConnectors,
    setSessionConnector,
    addSessionConnector,
    setSessionConnectorTool,
    removeSessionConnector,
    setWorkspaceConfigOptions,
    dispose,
  };
}
