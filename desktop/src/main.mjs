import { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, session, shell } from 'electron';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contextMenuTemplate } from './contextMenu.mjs';
import { browserConnector, browserLauncher, refreshBrowserCommand } from './browserConnector.mjs';
import { createBrowserHost } from './browser.mjs';
import { isAllowedExternalUrl } from './externalUrl.mjs';
import { freePort, startUiServer } from './server.mjs';
import { existingDir, validateWorkspace, workspaceFromArgv } from './workspaces.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

app.setPath('userData', app.commandLine.getSwitchValue('user-data-dir') || path.join(app.getPath('appData'), 'ContenoxHarness'));

const storeBuild = process.platform === 'win32' && process.windowsStore === true;

function runtimeEnv(extra = {}) {
  const store = storeBuild ? { CONTENOX_UPDATE_CHECK: 'false' } : {};
  if (process.platform === 'win32' && app.isPackaged) {
    const launcher = path.join(process.resourcesPath, 'modeld', 'modeld.cmd');
    if (storeBuild || fs.existsSync(launcher)) store.CONTENOX_MODELD_BIN = launcher;
  }
  return { ...process.env, HOME: os.homedir(), ...store, ...extra,
    CONTENOX_DESKTOP_BROWSER: JSON.stringify(browserLauncher(process.execPath, browserEndpoint)),
  };
}

const configPath = path.join(app.getPath('userData'), 'workspace.json');
const logDir = path.join(app.getPath('userData'), 'logs');
const runtimeLogPath = path.join(logDir, 'runtime.log');

const IDLE_STOP_MS = 15 * 60 * 1000;
const IDLE_CHECK_MS = 60 * 1000;
const DEFAULT_KEY = 'default';
const INIT_TIMEOUT_MS = 120 * 1000;
// `serve` bounds its own startup probes; this is the supervisor's ceiling for the whole start.
const READY_TIMEOUT_MS = 60 * 1000;

// Supervisor state. One runtime instance per project folder, all sharing one --data-dir/--db.
// instance: { key, path, child, origin, startingPromise, lastUsed, stopping }
const instances = new Map();
let defaultInstance = null;
let runtimeInitPromise = null;
let idleTimer = null;
let pendingLaunchFolder = null;

let ui = null;
let mainWindow = null;
let browserPort;
const browserEndpoint = path.join(app.getPath('userData'), process.env.CONTENOX_DEV_URL ? 'browser-dev' : 'browser', 'endpoint.json');
const browser = createBrowserHost({
  window: () => mainWindow,
  isUi: isUiUrl,
  runtimeOrigin: () => defaultInstance?.origin || process.env.CONTENOX_DEV_URL,
  endpointFile: browserEndpoint,
  protectedPorts: () => [
    ui?.port, browserPort, defaultInstance?.origin && Number(new URL(defaultInstance.origin).port),
    ...Array.from(instances.values(), i => i.origin && Number(new URL(i.origin).port)),
    ...(process.env.CONTENOX_DEV_URL ? [Number(new URL(process.env.CONTENOX_DEV_URL).port), 32123] : []),
  ],
});
let quitAfterClose = false;
let quitState = 0; // 0 running, 1 cleaning up, 2 ready to exit
const isQuitting = () => quitState !== 0;

// Only the UI port is persisted; older files may still carry current/recent which are ignored.
function readConfig() {
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return { uiPort: Number.isInteger(parsed.uiPort) && parsed.uiPort > 0 ? parsed.uiPort : 0 };
  } catch {
    return { uiPort: 0 };
  }
}

function writeConfig(patch) {
  const next = { ...readConfig(), ...patch };
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(next, null, 2));
  return next;
}

// Short stable id used in /rt/<key>/ URLs.
function projectKey(normalizedPath) {
  const subject = process.platform === 'win32' ? normalizedPath.toLowerCase() : normalizedPath;
  return crypto.createHash('sha256').update(subject).digest('hex').slice(0, 12);
}

function appendLog(text) {
  try {
    fs.mkdirSync(logDir, { recursive: true });
    fs.appendFileSync(runtimeLogPath, text.endsWith('\n') ? text : `${text}\n`);
  } catch {}
}

function runtimeBinary() {
  const suffix = process.platform === 'win32' ? '.exe' : '';
  return process.env.CONTENOX_RUNTIME_BIN || path.join(process.resourcesPath, 'runtime', `contenox-runtime${suffix}`);
}

async function waitForHealth(url, timeoutMs = READY_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  let lastFailure = '';
  while (Date.now() < deadline) {
    try {
      const signal = AbortSignal.timeout(Math.max(1, Math.min(3000, deadline - Date.now())));
      const response = await fetch(url, { signal });
      await response.body?.cancel();
      if (response.ok) return;
      lastFailure = `HTTP ${response.status} ${response.statusText}`.trim();
    } catch (error) {
      lastFailure = error.cause?.message || error.message;
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error(`runtime did not become ready at ${url}: ${lastFailure}`);
}

function logTail(maxLines = 20) {
  try {
    const { size } = fs.statSync(runtimeLogPath);
    const start = Math.max(0, size - 8192);
    const buffer = Buffer.alloc(size - start);
    const fd = fs.openSync(runtimeLogPath, 'r');
    fs.readSync(fd, buffer, 0, buffer.length, start);
    fs.closeSync(fd);
    const text = buffer.toString('utf8').trim();
    return text ? text.split('\n').slice(-maxLines).join('\n') : '';
  } catch {
    return '';
  }
}

function terminate(child) {
  return new Promise(resolve => {
    if (!child || child.exitCode !== null || child.signalCode !== null) {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(killTimer);
      resolve();
    };
    const killTimer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      setTimeout(finish, 1000);
    }, 5000);
    child.once('exit', finish);
    try {
      child.kill('SIGTERM');
    } catch {
      finish();
    }
  });
}

// ---- runtime supervisor ---------------------------------------------------------------------

function runtimeDirs() {
  return { data: path.join(app.getPath('userData'), 'data'), db: path.join(app.getPath('userData'), 'local.db') };
}

// Runs the idempotent "init" once per launch, before any serve starts. It creates missing
// defaults and the workspace marker and never overwrites a file the user edited, so a
// half-initialized install heals instead of failing every later start.
function initRuntimeOnce() {
  if (!runtimeInitPromise) {
    runtimeInitPromise = (async () => {
      const binary = runtimeBinary();
      if (!fs.existsSync(binary)) throw new Error(`bundled runtime missing: ${binary}`);
      const { data, db } = runtimeDirs();
      fs.mkdirSync(data, { recursive: true });
      fs.mkdirSync(logDir, { recursive: true });
      try {
        execFileSync(binary, ['--data-dir', data, '--db', db, 'init'], {
          env: runtimeEnv(),
          stdio: ['ignore', 'pipe', 'pipe'],
          encoding: 'utf8',
          timeout: INIT_TIMEOUT_MS,
          windowsHide: true,
        });
      } catch (error) {
        const output = [error.stdout, error.stderr].map(text => String(text ?? '').trim()).filter(Boolean).join('\n');
        appendLog(`=== ${new Date().toISOString()} init failed\n${output || error.message}`);
        throw new Error(`runtime init failed: ${output || error.message}`);
      }
    })().catch(error => {
      runtimeInitPromise = null;
      throw error;
    });
  }
  return runtimeInitPromise;
}

async function startInstance(inst) {
  await initRuntimeOnce();
  const binary = runtimeBinary();
  const { data, db } = runtimeDirs();
  const port = await freePort();
  const log = fs.openSync(runtimeLogPath, 'a');
  fs.writeSync(log, `\n=== ${new Date().toISOString()} serve ${inst.path} [${inst.key}]\n`);
  const child = spawn(binary, ['--data-dir', data, '--db', db, 'serve', inst.path], {
    cwd: inst.path,
    env: runtimeEnv({ ADDR: '127.0.0.1', PORT: String(port) }),
    stdio: ['ignore', log, log],
    windowsHide: true,
  });
  fs.closeSync(log);
  inst.child = child;

  const failed = new Promise((_, reject) => {
    child.once('exit', (code, signal) => reject(new Error(`runtime exited during startup (${signal || code})`)));
    child.once('error', error => reject(error));
  });
  failed.catch(() => {});

  try {
    await Promise.race([waitForHealth(`http://127.0.0.1:${port}/health`), failed]);
  } catch (error) {
    inst.child = null;
    await terminate(child);
    const tail = logTail();
    throw new Error(tail ? `${error.message}\n\n${tail}` : error.message);
  }
  if (inst.stopping) {
    inst.child = null;
    await terminate(child);
    throw new Error('runtime was stopped during startup');
  }

  inst.origin = `http://127.0.0.1:${port}`;
  inst.lastUsed = Date.now();
  child.once('exit', (code, signal) => handleInstanceExit(inst, child, code, signal));
  return inst.origin;
}

async function stopInstance(inst) {
  inst.stopping = true;
  if (instances.get(inst.key) === inst) instances.delete(inst.key);
  const child = inst.child;
  inst.child = null;
  inst.origin = null;
  if (child) await terminate(child);
  // A start still in flight sees inst.stopping and terminates its own child.
  if (inst.startingPromise) await inst.startingPromise.catch(() => {});
}

function stopAllInstances() {
  return Promise.all([...instances.values()].map(inst => stopInstance(inst)));
}

function handleInstanceExit(inst, child, code, signal) {
  if (inst.child !== child) return;
  inst.child = null;
  inst.origin = null;
  if (instances.get(inst.key) === inst) instances.delete(inst.key);
  if (isQuitting() || inst.stopping) return;
  appendLog(`=== ${new Date().toISOString()} runtime [${inst.key}] ${inst.path} exited unexpectedly (${signal || code})`);
  if (inst !== defaultInstance) return; // project runtimes restart on the next ensureProjectRuntime
  const tail = logTail();
  void dialog
    .showMessageBox({
      type: 'error',
      title: 'Contenox runtime stopped',
      message: 'The local runtime exited unexpectedly.',
      detail: `Exit: ${signal || code}\n\n${tail || 'No log output.'}`,
      buttons: ['Restart', 'Quit'],
      defaultId: 0,
      cancelId: 1,
    })
    .then(async result => {
      if (result.response !== 0) {
        app.quit();
        return;
      }
      try {
        await startDefaultInstance();
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reload();
      } catch (error) {
        showErrorDialog(error);
      }
    });
}

// The default project is the scratchpad for chats that don't belong to a project. Installs from
// before the rename keep using ~/Contenox, so sessions stored with that folder keep working.
function scratchpadDir() {
  const legacy = path.join(os.homedir(), 'Contenox');
  if (existingDir(legacy)) return legacy;
  return path.join(os.homedir(), 'Contenox Scratchpad');
}

// The default instance serves the scratchpad and all unprefixed (global) UI traffic.
async function startDefaultInstance() {
  const dir = scratchpadDir();
  fs.mkdirSync(dir, { recursive: true });
  const inst = {
    key: DEFAULT_KEY,
    path: existingDir(dir) ?? dir,
    child: null,
    origin: null,
    startingPromise: null,
    lastUsed: Date.now(),
    stopping: false,
  };
  defaultInstance = inst;
  instances.set(DEFAULT_KEY, inst);
  inst.startingPromise = startInstance(inst);
  try {
    await inst.startingPromise;
  } catch (error) {
    if (instances.get(DEFAULT_KEY) === inst) instances.delete(DEFAULT_KEY);
    throw error;
  } finally {
    inst.startingPromise = null;
  }
  return inst.origin;
}

// Returns { ok, key, prefix } for a project folder, starting its runtime if needed (concurrent calls share one start).
async function ensureProjectRuntime(target) {
  if (process.env.CONTENOX_DEV_URL) {
    // dev.mjs serves every workspace from the same origin.
    return { ok: true, key: '', prefix: '' };
  }
  if (isQuitting()) return { ok: false, error: 'Contenox is quitting.' };
  const check = validateWorkspace(target);
  if (check.error) return { ok: false, error: check.error };
  const key = projectKey(check.path);
  let inst = instances.get(key);
  if (inst && inst.startingPromise) {
    try {
      await inst.startingPromise;
    } catch (error) {
      return { ok: false, error: String(error.message) };
    }
  } else if (!inst || !inst.child || !inst.origin) {
    inst = { key, path: check.path, child: null, origin: null, startingPromise: null, lastUsed: Date.now(), stopping: false };
    instances.set(key, inst);
    const starting = startInstance(inst);
    inst.startingPromise = starting;
    try {
      await starting;
    } catch (error) {
      if (instances.get(key) === inst) instances.delete(key);
      return { ok: false, error: String(error.message) };
    } finally {
      inst.startingPromise = null;
    }
  }
  inst.lastUsed = Date.now();
  return { ok: true, key, prefix: `/rt/${key}` };
}

async function stopProjectRuntime(target) {
  const check = validateWorkspace(target);
  if (check.error) return { ok: false, error: check.error };
  const inst = instances.get(projectKey(check.path));
  if (!inst || inst === defaultInstance) return { ok: true };
  await stopInstance(inst);
  return { ok: true };
}

// Called by the UI server for every request: null = default instance, otherwise a project key.
function resolveTarget(key) {
  const inst = key === null ? defaultInstance : instances.get(key);
  if (!inst || inst.stopping || !inst.child) return null;
  return inst.origin;
}

function markActivity(key) {
  if (key === null) return;
  const inst = instances.get(key);
  if (inst) inst.lastUsed = Date.now();
}

function stopIdleInstances() {
  const now = Date.now();
  for (const inst of [...instances.values()]) {
    if (inst === defaultInstance || !inst.origin || inst.startingPromise) continue;
    if (ui && ui.openWebSockets(inst.key) > 0) continue; // open websockets count as in use
    if (now - inst.lastUsed < IDLE_STOP_MS) continue;
    appendLog(`=== ${new Date().toISOString()} stopping idle runtime [${inst.key}] ${inst.path}`);
    void stopInstance(inst);
  }
}

async function openUi() {
  const preferred = readConfig().uiPort;
  const options = { uiDir: uiDir(), resolveTarget, onActivity: markActivity };
  let server;
  try {
    server = await startUiServer({ ...options, port: preferred });
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    server = await startUiServer({ ...options, port: 0 });
  }
  if (server.port !== preferred) writeConfig({ uiPort: server.port });
  return server;
}

function uiDir() {
  if (!app.isPackaged) return path.resolve(here, '../../packages/harness/dist');
  return path.join(process.resourcesPath, 'ui');
}

// ---- windows --------------------------------------------------------------------------------

// Top bar height in the renderer (TitleBar is h-12) and the matching caption-button overlay.
const TITLEBAR_HEIGHT = 48;
const TITLEBAR_THEMES = {
  dark: { color: '#0f0f0f', symbolColor: '#e5e5e5' },
  light: { color: '#f8f7f4', symbolColor: '#2b2925' },
};

function titleBarOptions() {
  if (process.platform === 'darwin') {
    return { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 16 } };
  }
  return {
    titleBarStyle: 'hidden',
    titleBarOverlay: { ...TITLEBAR_THEMES.dark, height: TITLEBAR_HEIGHT },
  };
}

function applyTitleBarTheme(window, theme) {
  if (process.platform === 'darwin' || !window || window.isDestroyed()) return;
  const colors = TITLEBAR_THEMES[theme];
  if (!colors || typeof window.setTitleBarOverlay !== 'function') return;
  window.setTitleBarOverlay({ ...colors, height: TITLEBAR_HEIGHT });
  window.setBackgroundColor(colors.color);
}

function windowIcon() {
  if (app.isPackaged) return undefined;
  const file = process.platform === 'win32' ? 'contenox.ico' : '512x512.png';
  return path.join(here, '..', 'build', 'icons', file);
}

function windowOptions(extra = {}) {
  return {
    ...titleBarOptions(),
    width: 1440,
    height: 960,
    minWidth: 960,
    minHeight: 640,
    title: 'Contenox',
    icon: windowIcon(),
    autoHideMenuBar: true,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(here, 'preload.cjs'),
      additionalArguments: [`--contenox-distribution=${storeBuild ? 'store' : 'direct'}`],
    },
    ...extra,
  };
}

function hardenWindow(window) {
  window.webContents.on('context-menu', (_event, params) => {
    const template = contextMenuTemplate(params, { copyLink: url => clipboard.writeText(url) });
    Menu.buildFromTemplate(template).popup({ window });
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    const allowed = [];
    if (process.env.CONTENOX_DEV_URL) allowed.push(new URL(process.env.CONTENOX_DEV_URL).origin);
    if (ui) allowed.push(`http://127.0.0.1:${ui.port}`);
    try {
      const target = new URL(url);
      if (!allowed.some(entry => target.origin === entry)) event.preventDefault();
    } catch {
      event.preventDefault();
    }
  });
}

function createMainWindow(url) {
  mainWindow = new BrowserWindow(windowOptions());
  hardenWindow(mainWindow);
  mainWindow.webContents.on('did-start-navigation', details => {
    if (details.isMainFrame && !details.isSameDocument) browser.hide();
  });
  mainWindow.webContents.on('will-prevent-unload', event => {
    const de = app.getLocale().startsWith('de');
    const discard = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      message: de ? 'Ungespeicherte Änderungen verwerfen?' : 'Discard unsaved changes?',
      buttons: de ? ['Weiter bearbeiten', 'Verwerfen'] : ['Keep editing', 'Discard'],
      defaultId: 0,
      cancelId: 0,
    });
    // Electron uses preventDefault here to override the renderer's veto.
    if (discard === 1) event.preventDefault();
    else quitAfterClose = false;
  });
  mainWindow.on('closed', () => {
    browser.close();
    mainWindow = null;
    if (quitAfterClose) app.quit();
  });
  void mainWindow.loadURL(url);
}

function showMain(port) {
  const url = `http://127.0.0.1:${port}/`;
  if (!mainWindow || mainWindow.isDestroyed()) createMainWindow(url);
}

function focusMain() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

// Hands a folder requested from outside (argv, env, second instance) to the UI.
// takeLaunchFolder() returns it once; the event reaches an already-loaded window immediately.
function offerLaunchFolder(folder) {
  const real = existingDir(folder);
  if (!real) return;
  pendingLaunchFolder = real;
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isLoading()) {
    mainWindow.webContents.send('contenox:launch-folder', real);
  }
}

// ---- menu / dialogs -------------------------------------------------------------------------

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        ...(storeBuild
          ? [{ label: 'Command Line Tools…', click: () => void showStoreCommandLineTools() }]
          : [
              { label: 'Install ‘contenox’ Command in PATH', enabled: app.isPackaged, click: () => void installCommandLineTool('contenox', app.getPath('exe')) },
              { label: 'Install ‘contenox-runtime’ Command in PATH', enabled: app.isPackaged, click: () => void installCommandLineTool('contenox-runtime', runtimeBinary()) },
            ]),
        { label: 'Open Logs Folder', click: () => void shell.openPath(logDir) },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      role: 'help',
      submenu: [{ label: 'Contenox Website', click: () => void shell.openExternal('https://contenox.com') }],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function chooseFolder(parent = mainWindow) {
  const options = {
    title: 'Choose a project folder',
    buttonLabel: 'Choose Folder',
    properties: ['openDirectory', 'createDirectory'],
  };
  const result = parent && !parent.isDestroyed()
    ? await dialog.showOpenDialog(parent, options)
    : await dialog.showOpenDialog(options);
  if (result.canceled) return null;
  return result.filePaths[0] ?? null;
}

function showErrorDialog(error) {
  void dialog.showMessageBox({
    type: 'error',
    title: 'Contenox',
    message: 'Contenox ran into a problem.',
    detail: String(error?.message ?? error),
    buttons: ['OK'],
  });
}

async function installCommandLineTool(name, target) {
  try {
    if (!app.isPackaged) throw new Error('Available in the packaged app.');
    if (!fs.existsSync(target)) throw new Error(`target missing: ${target}`);
    let destination;
    if (process.platform === 'win32') {
      const dir = path.join(app.getPath('userData'), 'bin');
      fs.mkdirSync(dir, { recursive: true });
      destination = path.join(dir, `${name}.cmd`);
      fs.writeFileSync(destination, `@echo off\r\n"${target}" %*\r\n`);
    } else {
      const dir = path.join(os.homedir(), '.local', 'bin');
      fs.mkdirSync(dir, { recursive: true });
      destination = path.join(dir, name);
      let existing = null;
      try { existing = fs.readlinkSync(destination); } catch {}
      if (existing === target) {
        await showInfo(`${destination} already points at Contenox.`);
        return;
      }
      if (existing) fs.unlinkSync(destination);
      else if (fs.existsSync(destination)) throw new Error(`${destination} exists and is not a symlink`);
      fs.symlinkSync(target, destination);
    }
    const onPath = (process.env.PATH || '').split(path.delimiter).includes(path.dirname(destination));
    await showInfo(
      `Installed ${destination}.` +
        (onPath ? '' : `\n\nAdd ${path.dirname(destination)} to your PATH to use it from any terminal.`),
    );
  } catch (error) {
    showErrorDialog(error);
  }
}

function showStoreCommandLineTools() {
  return showInfo(
    'The Microsoft Store installed contenox and contenox-runtime for you. Open a new terminal and run contenox-runtime --help. They update together with the app.',
  );
}

function showInfo(detail) {
  return dialog.showMessageBox({ type: 'info', title: 'Contenox', message: 'Command line tool', detail, buttons: ['OK'] });
}

// ---- IPC ------------------------------------------------------------------------------------

function trusted(event) {
  if (!mainWindow || event.sender !== mainWindow.webContents || event.senderFrame !== event.sender.mainFrame) return false;
  return isUiUrl(event.senderFrame.url);
}

function isUiUrl(url) {
  try {
    const origin = new URL(url).origin;
    return Boolean(
      (ui && origin === `http://127.0.0.1:${ui.port}`) ||
      (process.env.CONTENOX_DEV_URL && origin === new URL(process.env.CONTENOX_DEV_URL).origin)
    );
  } catch {
    return false;
  }
}

function allowOwnUiPermissions() {
  const ownOrigin = origin => {
    if (!origin) return false;
    if (ui && origin === `http://127.0.0.1:${ui.port}`) return true;
    return Boolean(process.env.CONTENOX_DEV_URL) && origin === new URL(process.env.CONTENOX_DEV_URL).origin;
  };
  const allowed = (permission, origin, mediaTypes) => {
    if (!ownOrigin(origin)) return false;
    if (permission === 'clipboard-sanitized-write') return true;
    return permission === 'media' && !(mediaTypes ?? []).includes('video');
  };
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => {
    let origin = '';
    try {
      origin = new URL(details.requestingUrl).origin;
    } catch {}
    callback(allowed(permission, origin, details.mediaTypes));
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission, requestingOrigin, details) =>
    allowed(permission, requestingOrigin, details.mediaType === 'video' ? ['video'] : []),
  );
}

function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!trusted(event)) return { ok: false, error: 'Untrusted sender' };
    try {
      return await fn(...args);
    } catch (error) {
      return { ok: false, error: String(error?.message ?? error) };
    }
  });
}

handle('contenox:select-directory', () => chooseFolder());
handle('contenox:browser-connector', id => browserConnector(id, browserEndpoint));
handle('contenox:browser-mount', id => browser.mount(id));
handle('contenox:browser-layout', (id, bounds) => browser.layout(id, bounds));
handle('contenox:browser-action', (id, action, args) => browser.action(id, action, args));
handle('contenox:browser-close', id => browser.close(id));
handle('contenox:ensure-project-runtime', target => ensureProjectRuntime(target));
handle('contenox:stop-project-runtime', target => stopProjectRuntime(target));
// Opens an existing project folder in the OS file manager. Only existing directories are
// accepted (validateWorkspace), never files, so this cannot launch an executable.
handle('contenox:reveal-path', async target => {
  const check = validateWorkspace(target);
  if (check.error) return { ok: false, error: check.error };
  const error = await shell.openPath(check.path);
  return error ? { ok: false, error } : { ok: true };
});
ipcMain.on('contenox:set-titlebar-theme', (event, theme) => {
  if (!trusted(event)) return;
  applyTitleBarTheme(BrowserWindow.fromWebContents(event.sender), theme);
});

handle('contenox:take-launch-folder', () => {
  const folder = pendingLaunchFolder;
  pendingLaunchFolder = null;
  return folder;
});

// ---- shutdown -------------------------------------------------------------------------------

// Last resort: a socket that resets while we are tearing down must not pop the Electron
// "JavaScript error in the main process" dialog. Anything else is rethrown as usual.
process.on('uncaughtException', error => {
  const benign = error && (error.code === 'ECONNRESET' || error.code === 'EPIPE');
  if (isQuitting() && benign) {
    appendLog(`=== ${new Date().toISOString()} ignored ${error.code} during shutdown: ${error.message}`);
    return;
  }
  throw error;
});

async function shutdown() {
  browser.stop();
  if (idleTimer) clearInterval(idleTimer);
  idleTimer = null;
  // 1. windows (and with them their live websockets), 2. UI server, 3. runtimes.
  for (const window of BrowserWindow.getAllWindows()) {
    try { window.destroy(); } catch {}
  }
  mainWindow = null;
  if (ui) {
    const closing = ui;
    ui = null;
    await closing.close();
  }
  await stopAllInstances();
}

// ---- app lifecycle --------------------------------------------------------------------------

const hasLock = process.env.CONTENOX_DEV_URL ? true : app.requestSingleInstanceLock();
if (!hasLock) {
  app.quit();
}

if (hasLock) {
  app.on('second-instance', (_event, argv, workingDirectory) => {
    const args = argv.slice(1);
    const requested = args.some(arg => arg && !arg.startsWith('-')) ? workspaceFromArgv(args, workingDirectory) : null;
    if (requested) offerLaunchFolder(requested);
    if (mainWindow && !mainWindow.isDestroyed()) focusMain();
    else if (ui) showMain(ui.port);
  });

  app.whenReady().then(async () => {
    browserPort = await browser.start();
    buildMenu();
    allowOwnUiPermissions();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length !== 0) return;
      if (ui) showMain(ui.port);
    });

    if (process.env.CONTENOX_DEV_URL) {
      await refreshBrowserCommand(process.env.CONTENOX_DEV_URL, browserEndpoint).catch(error => appendLog(error.message));
      createMainWindow(process.env.CONTENOX_DEV_URL);
      return;
    }

    const args = process.argv.slice(app.isPackaged ? 1 : 2)
      .filter(arg => app.isPackaged || path.resolve(arg) !== app.getAppPath());
    const fromArgv = workspaceFromArgv(args, process.cwd());
    const fromEnv = process.env.CONTENOX_WORKSPACE ? path.resolve(process.env.CONTENOX_WORKSPACE) : null;
    const wanted = fromArgv ?? fromEnv;
    if (wanted) offerLaunchFolder(wanted);

    try {
      await startDefaultInstance();
      await refreshBrowserCommand(defaultInstance.origin, browserEndpoint).catch(error => appendLog(error.message));
      ui = await openUi();
    } catch (error) {
      dialog.showErrorBox(
        'Contenox could not start',
        `${String(error?.message ?? error)}\n\nLogs: ${runtimeLogPath}`,
      );
      app.quit();
      return;
    }
    idleTimer = setInterval(stopIdleInstances, IDLE_CHECK_MS);
    idleTimer.unref?.();
    showMain(ui.port);
  });
}

app.on('before-quit', event => {
  if (quitState === 2) return;
  event.preventDefault();
  if (quitState === 1) return;
  // Let the renderer protect working copies before shutting down the runtime.
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (!quitAfterClose) {
      quitAfterClose = true;
      mainWindow.close();
    }
    return;
  }
  quitState = 1;
  void shutdown()
    .catch(error => appendLog(`=== shutdown error: ${error?.message ?? error}`))
    .finally(() => {
      quitState = 2;
      app.quit();
    });
});

app.on('window-all-closed', () => {
  if (isQuitting()) return;
  if (process.platform !== 'darwin') app.quit();
});
