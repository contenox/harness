// Launch with Electron to exercise the desktop's registered stdio connector.
import { app, BrowserWindow, nativeImage } from 'electron';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { startUiServer } from '../src/server.mjs';
import { browserConnector } from '../src/browserConnector.mjs';
import { createBrowserHost } from '../src/browser.mjs';
import { createFormFixture } from './browser-form-fixture.mjs';

app.setPath('userData', mkdtempSync(path.join(tmpdir(), 'contenox-browser-test-')));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app
  .whenReady()
  .then(run)
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
async function checkPreviewCapture(win, id, request) {
  const shot = (session = 'acp-doc') => request('tools/call', {
    name: 'preview_screenshot', arguments: {},
    _meta: { 'contenox.dev/previewSession': session },
  });
  assert.ok((await shot()).isError, 'no article must not capture the whole window');
  const html = '<body style="background:red"><main data-preview-session="acp-doc" data-preview-browser="' + id +
    '" data-preview-path="guide.mdx"><article data-markdown-preview aria-busy="false" style="position:absolute;' +
    'left:100px;top:80px;width:210px;height:120px;background:lime;overflow:hidden">' +
    '<aside data-alert="tip" style="height:25px"></aside>' +
    '<aside data-alert="warning" style="margin-top:200px;height:25px"></aside></article></main></body>';
  await win.loadURL('data:text/html,' + encodeURIComponent(html));
  assert.ok((await shot('acp-other')).isError, 'other chats cannot capture this article');
  const forged = await request('tools/call', { name: 'preview_screenshot', arguments: { session: 'acp-doc' } });
  assert.ok(forged.isError, 'a tool argument cannot authorize the call');
  for (const zoom of [1, 1.25]) {
    win.webContents.setZoomFactor(zoom);
    await win.webContents.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
    const [summary, capture] = (await shot()).content;
    assert.deepEqual(JSON.parse(summary.text).renderedCallouts, ['tip'], 'include only visible callouts');
    assert.equal(capture.mimeType, 'image/jpeg', capture.text);
    const image = nativeImage.createFromBuffer(Buffer.from(capture.data, 'base64'));
    const { width, height } = image.getSize();
    assert.ok(Math.abs(width / height - 210 / 120) < 0.04, 'only the preview is included');
    const pixels = image.toBitmap();
    for (let i = 0; i < pixels.length; i += 4) {
      assert.ok(pixels[i + 1] > 210 && pixels[i + 2] < 40, 'the red surrounding UI must be absent');
    }
  }
  win.webContents.setZoomFactor(1);
  await win.webContents.executeJavaScript("document.querySelector('article').setAttribute('aria-busy', 'true')");
  assert.ok((await shot()).isError, 'a stale draft is not shared');
  await win.webContents.executeJavaScript("document.querySelector('article').setAttribute('aria-busy', 'false'); document.body.appendChild(document.createElement('dialog')).showModal()");
  assert.ok((await shot()).isError, 'dialogs must not be captured');
  await win.loadURL('data:text/html,Chat');
  console.log('Browser MCP preview passed isolation, image crop, zoom, stale draft and dialog checks.');
}

async function checkDraftRendering(win, previewUrl, call) {
  await win.loadURL(previewUrl);
  const markdown = '## Invites\n\n:::tip[Before you start]\nCheck permissions.\n:::\n\n|Role|Access|\n|---|---|\n|Owner|Full|';
  const render = async (dialect, source = markdown, page = 1, expectedBlocks = ['tip', 'table'], expectedTitle) => {
    const { content } = await call('render_markdown', {
      markdown: source, dialect, page, expectedBlocks, expectedTitle,
    });
    assert.equal(content[1]?.mimeType, 'image/jpeg', content[0]?.text);
    const bytes = Buffer.from(content[1].data, 'base64');
    assert.ok(bytes.length > 5000 && !nativeImage.createFromBuffer(bytes).isEmpty());
    return JSON.parse(content[0].text);
  };
  const doc = await render('docusaurus');
  assert.deepEqual(doc.alerts, ['tip']);
  assert.deepEqual(doc.warnings, []);
  assert.deepEqual(doc.missingBlocks, []);
  const fake = await render('docusaurus', '## Before you start\n\n**Tip:** Check permissions.');
  assert.deepEqual(fake.missingBlocks, ['tip', 'table']);
  assert.match(fake.warnings.join(' '), /:::tip/);
  assert.equal(doc.tables, 1);
  assert.equal(doc.pages, 1);
  const plainNote = await render('github', '> **Note**: Hello', 1, ['note']);
  assert.deepEqual(plainNote.missingBlocks, ['note']);
  assert.ok(plainNote.warnings.join(' ').includes('> [!NOTE]\n> Body'));
  const props = '---\ntitle: My draft\n---\n\n';
  const empty = await render('devto', props + 'Just prose', 1, ['disclosure']);
  assert.deepEqual(empty.missingBlocks, ['disclosure'], 'YAML metadata is not a disclosure');
  const dev = await render('devto', props + '{% details Try %}\n{% summary Invalid %}\nBody\n{% enddetails %}', 1, ['disclosure']);
  assert.equal(dev.disclosures, 1);
  assert.match(dev.result, /Needs review/);
  assert.match(dev.warnings.join(' '), /Remove the .*summary/);
  const separate = await render('gitlab', '## Last check\n\n> [!WARNING]\n> Body', 1, ['warning'], 'Last check');
  assert.match(separate.warnings.join(' '), /\[!WARNING\] Last check/);
  const titled = await render('gitlab', '> [!WARNING] Last check\n> Body', 1, ['warning'], 'Last check');
  assert.deepEqual(titled.warnings, []);
  const github = await render('github');
  assert.deepEqual(github.alerts, []);
  assert.match(github.warnings.join(' '), /:::tip/);
  const long = await render('gitlab', '## More\n\n'.repeat(70), 2);
  assert.ok(long.pages >= 2 && long.page === 2);
  assert.ok((await call('render_markdown', { markdown, dialect: 'github', page: 2 })).isError);
  assert.ok((await call('render_markdown', { markdown, dialect: 'unknown' })).isError);
  await win.loadURL('data:text/html,Chat');
  console.log('Browser MCP draft rendering passed dialect, layout, image and page checks.');
}

async function run() {
  const id = randomUUID();
  const endpointFile = path.join(app.getPath('userData'), 'browser', 'endpoint.json');
  const config = browserConnector(id, endpointFile);
  let installed = true;
  let pendingImage;
  const form = createFormFixture();
  const fixture = http.createServer(async (req, res) => {
    if (await form.handle(req, res)) return;
    if (req.url === '/api/mcp-servers/by-name/browser') {
      res
        .writeHead(installed ? 200 : 404)
        .end(
          JSON.stringify(config),
        );
    } else if (req.url === '/redirect') {
      res.writeHead(302, { Location: '/readable' }).end();
    } else if (req.url === '/readable') {
      res.writeHead(200, { 'Content-Type': 'text/html' }).end(
        '<title>Readable page</title><body style="background:red">Price: 199 EUR<img src="/pending.png">',
      );
    } else if (req.url === '/pending.png') {
      pendingImage = res; // Keep the window load event pending until the assertions finish.
    } else {
      res
        .writeHead(200, { 'Content-Type': 'text/html' })
        .end(
          `<title>Capture test</title><body style="background:${req.url === '/second' ? 'red' : 'blue'}">
            <input style="position:absolute;left:30px;top:30px" oninput="document.querySelector('output').textContent=this.value">
            <output>Browser test</output><script>const audio=new AudioContext();const tone=audio.createOscillator();tone.frequency.value=440;tone.connect(audio.destination);tone.start();</script>`,
        );
    }
  });
  await new Promise((resolve) => fixture.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + fixture.address().port;
  const win = new BrowserWindow({ show: false, width: 700, height: 500 });
  const ui = await startUiServer({
    uiDir: fileURLToPath(new URL('../../packages/harness/dist', import.meta.url)),
    resolveTarget: () => null,
  });
  const previewUrl = 'http://127.0.0.1:' + ui.port + '/preview.html';
  const host = createBrowserHost({
    window: () => win,
    isUi: url => url === previewUrl || url.startsWith('data:text/html,'),
    runtimeOrigin: () => origin,
    protectedPorts: () => [],
    endpointFile,
  });
  await host.start();
  let child;
  const timeout = setTimeout(() => {
    child?.kill();
    app.exit(1);
  }, 45000);
  try {
    await win.loadURL('data:text/html,Chat');
    win.showInactive();
    child = spawn(config.command, config.args, {
      env: { ...process.env, ...config.env },
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    let seq = 0;
    async function request(method, params) {
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++seq, method, params }) + '\n');
      let reply;
      do {
        const line = await lines.next();
        assert.ok(!line.done, 'MCP peer ended');
        reply = JSON.parse(line.value);
      } while (reply.method?.startsWith('notifications/'));
      assert.equal(reply.id, seq);
      assert.equal(reply.error, undefined);
      return reply.result;
    }
    const call = (name, args = {}) => request('tools/call', { name, arguments: args });
    async function checkScreenshot(color = 'blue') {
      const shot = (await call('screenshot')).content[0];
      assert.equal(shot.mimeType, 'image/jpeg', shot.text);
      const jpeg = Buffer.from(shot.data, 'base64');
      assert.ok(jpeg.length > 500);
      const [blue, green, red] = nativeImage.createFromBuffer(jpeg).toBitmap();
      assert.ok(
        green < 20 && (color === 'blue' ? blue > 230 && red < 20 : red > 230 && blue < 20),
        'Screenshot must contain the ' + color + ' test page',
      );
    }
    await request('initialize', {
      protocolVersion: '2025-06-18',
      clientInfo: { name: 'smoke', version: '1' },
      capabilities: {},
    });
    child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
    const declared = (await request('tools/list', {})).tools;
    assert.deepEqual(Object.fromEntries(declared.map(t => [t.name, t.annotations.readOnlyHint])), {
      navigate: false, snapshot: true, screenshot: true, preview_screenshot: true, render_markdown: true, click: false, type_text: false, tab_audio: true,
      fill: false, select_option: false, press_key: false,
    });
    await checkPreviewCapture(win, id, request);
    await checkDraftRendering(win, previewUrl, call);
    assert.ok(!(await call('navigate', { url: origin })).isError);
    await checkScreenshot(); // MCP created this tab while chat was open.
    assert.match((await call('snapshot')).content[0].text, /Capture test/);
    assert.ok((await call('click', { x: 5000, y: 10 })).isError);
    assert.ok(!(await call('click', { x: 43, y: 40 })).isError);
    assert.ok(!(await call('type_text', { text: 'Typed from chat' })).isError);
    assert.match(JSON.parse((await call('snapshot')).content[0].text).text, /Typed from chat/);
    await host.mount(id);
    host.layout(id, { x: 0, y: 0, width: 640, height: 400 });
    const guest = win.contentView.children[0].webContents;
    guest.setZoomFactor(1.5);
    await guest.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    await checkScreenshot();
    await guest.executeJavaScript('document.activeElement.blur()');
    assert.ok(!(await call('click', { x: 43, y: 40 })).isError);
    assert.equal(await guest.executeJavaScript('document.activeElement.tagName'), 'INPUT');
    host.layout(id, { x: 5000, y: 0, width: 640, height: 400 });
    assert.equal(win.contentView.children[0].getBounds().width, 640);
    host.layout(id, null); // Return to chat; capture the same tab through MCP.
    await guest.executeJavaScript("document.activeElement.blur(); document.addEventListener('pointerdown', e => { window.hiddenClick = [e.target.tagName, e.isTrusted] }, { once: true })");
    assert.ok(!(await call('click', { x: 43, y: 40 })).isError);
    assert.deepEqual(await guest.executeJavaScript('window.hiddenClick'), ['INPUT', true], 'a coordinate click reaches the parked zoomed tab');
    assert.ok(!(await call('navigate', { url: origin + '/second' })).isError);
    await checkScreenshot('red');
    const readableUrl = origin + '/readable';
    const navigation = await call('navigate', { url: origin + '/redirect' });
    assert.deepEqual(JSON.parse(navigation.content[0].text), { url: readableUrl, title: 'Readable page' });
    const snapshot = JSON.parse((await call('snapshot')).content[0].text);
    assert.deepEqual(snapshot, { url: readableUrl, title: 'Readable page', text: 'Price: 199 EUR' });
    await checkScreenshot('red');
    assert.ok(pendingImage && !pendingImage.writableEnded, 'the image must still be loading');
    pendingImage.end();
    const fragment = await call('navigate', { url: readableUrl + '#price' });
    assert.equal(JSON.parse(fragment.content[0].text).url, readableUrl + '#price');
    assert.ok((await call('navigate', { url: 'file:///invalid' })).isError);
    async function perform(name, args) {
      const result = await call(name, args);
      assert.ok(!result.isError, name + ': ' + result.content[0]?.text);
      return JSON.parse(result.content[0].text);
    }
    await perform('navigate', { url: origin + '/form' });
    const formPage = await perform('snapshot');
    const ref = name => {
      const control = formPage.controls.find(c => c.name === name);
      assert.ok(control, 'Missing control ' + name);
      return control.ref;
    };
    assert.ok((await call('fill', { ref: ref('Locked'), value: 'changed' })).isError);
    assert.ok((await call('fill', { ref: ref('Disabled'), value: 'changed' })).isError);
    await perform('click', { ref: ref('Replace control') });
    assert.ok((await call('click', { ref: ref('Replace control') })).isError);
    await perform('fill', { ref: ref('Attendee'), value: 'Renée Park' });
    await perform('fill', { ref: ref('Notes'), value: '' });
    await perform('click', { ref: ref('Notes') });
    await perform('type_text', { text: 'Bring notes' });
    const dropdown = formPage.controls.find(c => c.name === 'Session');
    assert.ok(dropdown.options.find(o => o.label === 'Morning').disabled);
    assert.ok((await call('select_option', { ref: dropdown.ref, value: 'am' })).isError);
    await perform('select_option', { ref: dropdown.ref, value: dropdown.options.find(o => o.label === 'Afternoon').value });
    await perform('click', { ref: ref('Remote') });
    await perform('press_key', { key: 'Tab' });
    await perform('press_key', { key: 'Space' });
    const updated = await perform('snapshot');
    assert.ok(updated.controls.find(c => c.name === 'Send reminder').checked);
    assert.match(updated.text, /Notes length 11 Session pm/);
    assert.ok((await call('click', { ref: ref('Register') })).isError, 'previous snapshot must expire');
    await perform('click', { ref: updated.controls.find(c => c.name === 'Register').ref });
    // Click dispatch can return before the submission commits its new document.
    let submitted;
    for (let n = 0; n < 50; n++) {
      const result = await call('snapshot');
      if (!result.isError && (submitted = JSON.parse(result.content[0].text)).title === 'Registered') break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.equal(form.submissions.length, 1);
    assert.deepEqual(form.submissions[0].fields, { attendee: 'Renée Park', notes: 'Bring notes', session: 'pm', format: 'remote', reminder: 'yes' });
    assert.equal(submitted.text, 'Registration receipt ' + form.submissions[0].receipt);
    assert.ok(!(await call('navigate', { url: origin + '/second' })).isError);
    async function checkAudio() {
      const clip = (await call('tab_audio', { seconds: 2 })).content[0];
      assert.equal(clip.mimeType, 'audio/wav', clip.text);
      const wav = Buffer.from(clip.data, 'base64');
      assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
      assert.equal(wav.readUInt32LE(24), 16000);
      let crossings = 0;
      for (let i = 46; i < wav.length; i += 2)
        if (wav.readInt16LE(i - 2) <= 0 && wav.readInt16LE(i) > 0) crossings++;
      assert.ok(crossings > 600 && crossings < 1000, 'Expected the 440 Hz tab tone, got ' + crossings + ' crossings');
    }
    await checkAudio();
    const pendingMount = host.mount(id);
    host.close(id);
    await assert.rejects(pendingMount, /closed/);
    assert.ok(guest.isDestroyed());
    assert.equal(win.contentView.children.length, 0);
    const fresh = await host.mount(id);
    assert.ok(!fresh.url || fresh.url === 'about:blank');
    assert.match((await call('screenshot')).content[0].text, /Open a page/);
    assert.ok(!(await call('navigate', { url: origin })).isError);
    await checkAudio(); // The new tab has never been displayed or captured.
    installed = false;
    assert.ok((await call('screenshot')).isError);
    console.log('Browser MCP passed navigation, redirects, snapshot refs, form entry and submission, keyboard, stale controls, screenshot, layout, tab audio, close, reopen and uninstall.');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    clearTimeout(timeout);
    child?.kill();
    host.stop();
    await ui.close();
    fixture.closeAllConnections();
    fixture.close();
    win.destroy();
    app.exit(process.exitCode || 0);
  }
}
