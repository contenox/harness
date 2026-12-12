export const poolKeys = {
  all: ['pools'] as const,
  detail: (id: string) => [...poolKeys.all, id] as const,
  backends: (poolID: string) => [...poolKeys.all, poolID, 'backends'] as const,
  models: (poolID: string) => [...poolKeys.all, poolID, 'models'] as const,
  byPurpose: (purpose: string) => [...poolKeys.all, 'purpose', purpose] as const,
  byName: (name: string) => [...poolKeys.all, 'name', name] as const,
};

export const backendKeys = {
  all: ['backends'] as const,
  detail: (id: string) => [...backendKeys.all, id] as const,
  pools: (backendID: string) => [...backendKeys.all, backendID, 'pools'] as const,
};

export const githubKeys = {
  all: ['github'] as const,
  repos: () => [...githubKeys.all, 'repos'] as const,
  repo: (id: string) => [...githubKeys.all, 'repo', id] as const,
  prs: (repoID: string) => [...githubKeys.all, 'prs', repoID] as const,
};

export const providerKeys = {
  status: (provider: string) => ['providers', provider, 'status'] as const,
  login: (provider: string) => ['providers', provider, 'login'] as const,
};

export const connectionKeys = {
  all: ['connections'] as const,
  list: () => [...connectionKeys.all, 'list'] as const,
  login: (id: string) => [...connectionKeys.all, id, 'login'] as const,
};

export const stateKeys = {
  all: ['state'] as const,
  pending: () => [...stateKeys.all, 'pending'],
  inProgress: () => [...stateKeys.all, 'inprogress'],
};

export const jobKeys = {
  all: ['jobs'] as const,
  pending: () => [...jobKeys.all, 'pending'],
  inprogress: () => [...jobKeys.all, 'inprogress'],
};

export const accessKeys = {
  all: ['accessEntries'] as const,
  list: (expand: boolean, identity?: string) => [...accessKeys.all, { expand, identity }] as const,
};

export const permissionKeys = {
  all: ['perms'] as const,
};

export const setupKeys = {
  all: ['setup'] as const,
  status: () => [...setupKeys.all, 'status'] as const,
  workspaceSearch: () => [...setupKeys.all, 'workspace-search'] as const,
  cliConfig: () => [...setupKeys.all, 'cli-config'] as const,
  shellEnv: () => [...setupKeys.all, 'shell-env'] as const,
};

export const systemKeys = {
  all: ['system'] as const,
  resources: () => [...systemKeys.all, 'resources'],
};

export const authKeys = {
  all: ['auth'] as const,
  status: () => [...authKeys.all, 'status'] as const,
};

export const typeKeys = {
  all: ['types'] as const,
};

export const chainKeys = {
  all: ['chains'] as const,
  list: () => [...chainKeys.all, 'list'] as const,
};

export const hitlPolicyKeys = {
  all: ['hitl-policies'] as const,
  list: () => [...hitlPolicyKeys.all, 'list'] as const,
};

export const envelopeKeys = {
  all: ['envelopes'] as const,
  list: (workspace = '') => [...envelopeKeys.all, 'list', workspace] as const,
};

export const agentIdentityKeys = {
  all: ['agent-identity'] as const,
  state: () => [...agentIdentityKeys.all, 'state'] as const,
};

export const telegramKeys = {
  all: ['telegramFrontends'] as const,
  detail: (id: string) => [...telegramKeys.all, id] as const,
  list: () => [...telegramKeys.all, 'list'] as const,
  byUser: (userId: string) => [...telegramKeys.all, 'user', userId] as const,
};

export const botKeys = {
  all: ['bots'] as const,
  list: () => [...botKeys.all, 'list'] as const,
  detail: (id: string) => [...botKeys.all, id] as const,
};
export const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  list: (params: {
    event_type?: string;
    from?: string;
    to?: string;
    limit?: number;
    aggregate_type?: string;
    aggregate_id?: string;
    event_source?: string;
  }) => [...eventKeys.lists(), params] as const,
  detail: (id: string) => [...eventKeys.all, 'detail', id] as const,
  types: (params: { from?: string; to?: string; limit?: number }) =>
    [...eventKeys.all, 'types', params] as const,
  byAggregate: (params: {
    event_type: string;
    aggregate_type: string;
    aggregate_id: string;
    from?: string;
    to?: string;
    limit?: number;
  }) => [...eventKeys.all, 'aggregate', params] as const,
  byType: (params: { event_type: string; from?: string; to?: string; limit?: number }) =>
    [...eventKeys.all, 'type', params] as const,
  bySource: (params: {
    event_type: string;
    event_source: string;
    from?: string;
    to?: string;
    limit?: number;
  }) => [...eventKeys.all, 'source', params] as const,
};

export const rawEventKeys = {
  all: ['rawEvents'] as const,
  lists: () => [...rawEventKeys.all, 'list'] as const,
  list: (params: { from?: string; to?: string; limit?: number }) =>
    [...rawEventKeys.lists(), params] as const,
  detail: (nid: number, from: string, to: string) =>
    [...rawEventKeys.all, 'detail', nid, from, to] as const,
};

export const mappingKeys = {
  all: ['mappings'] as const,
  list: () => [...mappingKeys.all, 'list'] as const,
  detail: (path: string) => [...mappingKeys.all, 'detail', path] as const,
};

export const functionKeys = {
  all: ['functions'] as const,
  lists: () => [...functionKeys.all, 'list'] as const,
  list: (params?: { limit?: number; cursor?: string }) =>
    [...functionKeys.lists(), params] as const,
  detail: (name: string) => [...functionKeys.all, 'detail', name] as const,
};

export const agentKeys = {
  all: ['agents'] as const,
  list: (params: { limit?: number; cursor?: string }) =>
    [...agentKeys.all, 'list', params] as const,
  detail: (id: string) => [...agentKeys.all, id] as const,
  byName: (name: string) => [...agentKeys.all, 'name', name] as const,
};

export const fleetKeys = {
  all: ['fleet'] as const,
  list: () => [...fleetKeys.all, 'list'] as const,
};

export const missionKeys = {
  all: ['missions'] as const,
  list: () => [...missionKeys.all, 'list'] as const,
  detail: (id: string) => [...missionKeys.all, id] as const,
  reports: (id: string) => [...missionKeys.all, id, 'reports'] as const,
  changes: (id: string) => [...missionKeys.all, id, 'changes'] as const,
  changeDiff: (id: string, path: string) =>
    [...missionKeys.all, id, 'changes', 'diff', path] as const,
};

export const approvalKeys = {
  all: ['approvals'] as const,
  list: () => [...approvalKeys.all, 'list'] as const,
};

export const operatorInboxKeys = {
  all: ['operatorInbox'] as const,
  list: () => [...operatorInboxKeys.all, 'list'] as const,
};

export const workspaceRootKeys = {
  all: ['workspaceRoots'] as const,
  list: () => [...workspaceRootKeys.all, 'list'] as const,
};

export const workspaceAccessKeys = {
  all: ['workspaceAccess'] as const,
  batch: (root: string, policy: string, pathsKey: string) =>
    [...workspaceAccessKeys.all, root, policy, pathsKey] as const,
};

export const terminalKeys = {
  all: ['terminal'] as const,
  session: (ownerKey: string) => [...terminalKeys.all, 'session', ownerKey] as const,
};

export const planKeys = {
  all: ['plans'] as const,
  list: () => [...planKeys.all, 'list'] as const,
  active: () => [...planKeys.all, 'active'] as const,
  compilePreviewPrefix: () => [...planKeys.all, 'compile-preview'] as const,
  compilePreview: (planId: string, executorChainId: string, stepsDigest: string) =>
    [...planKeys.compilePreviewPrefix(), planId, executorChainId, stepsDigest] as const,
};

export const agentsConfigKeys = {
  all: ['agents-config'] as const,
  envelopes: (workspace = '') => [...agentsConfigKeys.all, 'envelopes', workspace] as const,
  toolsets: (workspace = '') => [...agentsConfigKeys.all, 'toolsets', workspace] as const,
  document: (workspace = '') => [...agentsConfigKeys.all, 'document', workspace] as const,
};

export const connectorKeys = {
  all: ['connectors'] as const,
  list: () => [...connectorKeys.all, 'list'] as const,
  browser: () => [...connectorKeys.all, 'browser'] as const,
  mcp: (id: string) => [...connectorKeys.all, 'mcp', id] as const,
  remote: (id: string) => [...connectorKeys.all, 'remote', id] as const,
  session: (sessionId: string) => [...connectorKeys.all, 'session', sessionId] as const,
};

export const externalAgentKeys = {
  all: ['external-agents'] as const,
  list: () => [...externalAgentKeys.all, 'list'] as const,
  presets: () => [...externalAgentKeys.all, 'presets'] as const,
  check: (name: string) => [...externalAgentKeys.all, 'check', name] as const,
  login: (name: string) => [...externalAgentKeys.all, 'login', name] as const,
};
