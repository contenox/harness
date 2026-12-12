// Executed over stdio by the released runtime using Electron's bundled Node.
const { readFile } = require('node:fs/promises');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const { blockNames, checkDraft } = require('./markdownCheck.cjs');

const [endpointFile, installation] = process.argv.slice(2);
const limit = 5 * 1024 * 1024;
const server = new McpServer({ name: 'Browser', version: '1.0.0' });

async function call(action, args, signal) {
  const { port, key } = JSON.parse(await readFile(endpointFile, 'utf8'));
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !/^[a-f0-9]{64}$/.test(key))
    throw new Error('Browser requires the running Contenox desktop app.');
  const response = await fetch(`http://127.0.0.1:${port}/${installation}/${action}`, {
    method: 'POST', redirect: 'error',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
  });
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw new Error('Browser capture exceeds 5 MiB.');
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  if (!response.ok) throw new Error(bytes.toString('utf8', 0, 2048) || 'Browser unavailable.');
  if (action === 'render_markdown' || action === 'preview_screenshot') {
    const { report, jpeg } = JSON.parse(bytes.toString('utf8'));
    const details = action === 'render_markdown' ? checkDraft(report, args.expectedBlocks, args.expectedTitle) : report;
    return { content: [
      { type: 'text', text: JSON.stringify(details) },
      { type: 'image', mimeType: 'image/jpeg', data: jpeg },
    ] };
  }
  const mimeType = response.headers.get('content-type');
  if (mimeType === 'image/jpeg' || mimeType === 'audio/wav') {
    const type = mimeType === 'image/jpeg' ? 'image' : 'audio';
    return { content: [{ type, mimeType, data: bytes.toString('base64') }] };
  }
  return { content: [{ type: 'text', text: bytes.toString('utf8') }] };
}

function tool(name, description, inputSchema, readOnlyHint) {
  server.registerTool(name, { description, inputSchema, annotations: { readOnlyHint } },
    (input, { signal }) => call(name, input, signal));
}
tool('navigate', 'Open an HTTP or HTTPS URL in Browser.', { url: z.string() }, false);
tool('snapshot', 'Read page text and labeled main-frame controls, including checked states and select options. Use control refs from the latest snapshot. Take another after navigation or when a control changes.', {}, true);
tool('screenshot', 'Capture the current Browser viewport as an image, including while chat is open.', {}, true);
// The runtime supplies the requesting chat via MCP metadata, outside the
// model's argument schema. The agent cannot select another chat or a rectangle.
server.registerTool('preview_screenshot', {
  description: 'Inspect the user’s OPEN draft visually. Use first for questions like “does my tip render correctly?” or “how does this page look?” Returns a screenshot of the current chat’s visible Markdown/MDX preview with unsaved edits. Also identifies callouts and tables rendered in the visible area. No filename needed. For text you are composing, use render_markdown.',
  inputSchema: {}, annotations: { readOnlyHint: true },
}, (_, { signal, _meta }) => {
  const session = _meta?.['contenox.dev/previewSession'];
  if (typeof session !== 'string' || !session) throw new Error('Open a desktop chat with a document preview.');
  return call('preview_screenshot', { session }, signal);
});
tool('render_markdown',
  'Visually check a draft before sending or saving it. Render your own Markdown for GitHub, GitLab, DEV.to, Docusaurus or CommonMark. Include the blocks the user requested in expectedBlocks. Check the image, missingBlocks and warnings. Stop after success or two repair attempts. Never repeat an unchanged check. This local approximation reads no files, executes no MDX and does not publish. Use preview_screenshot for the user’s open document.',
  {
    markdown: z.string().min(1).max(20000).describe('The Markdown source to check. Include the real front matter, headings and blocks. Do not fence the entire draft.'),
    dialect: z.enum(['github', 'gitlab', 'devto', 'docusaurus', 'commonmark']).describe('Target format. GitHub alerts start with > [!NOTE] on a line alone. GitLab also supports [[_TOC_]], > [!WARNING] Title and {+changes+}. DEV.to uses {% details Title %} and {% enddetails %}. Docusaurus tips use :::tip[Title]\nBody\n::: on separate lines.'),
    expectedBlocks: z.array(z.enum(blockNames)).max(blockNames.length).optional().describe('Block types requested by the author, for example ["tip","table"]. Checks the entire draft, including other pages.'),
    expectedTitle: z.string().trim().min(1).max(120).optional().describe('Use only for an explicitly requested GitLab or Docusaurus callout title or DEV.to disclosure label. Omit for headings, checklists and GitHub alerts, which use fixed labels.'),
    page: z.number().int().min(1).optional().describe('One-based page. Starts at 1. Repeat with the same source to see later pages.'),
  }, true);
tool('tab_audio', 'Record audio playing in the Browser tab as a WAV clip.', { seconds: z.number().int().min(1).max(10) }, true);
const ref = z.string().min(1).describe('Control reference from the latest snapshot.');
const coordinate = z.number().int().nonnegative().optional();
tool('click', 'Click a control by ref, or supply both x and y viewport CSS pixel coordinates.', { ref: ref.optional(), x: coordinate, y: coordinate }, false);
tool('type_text', 'Type into the focused field in the Browser tab.', { text: z.string() }, false);
tool('fill', 'Replace the contents of an editable control. An empty value clears it. Use click for checkboxes and radio buttons.', { ref, value: z.string() }, false);
tool('select_option', 'Choose a native dropdown option using the exact option value from snapshot.', { ref, value: z.string() }, false);
tool('press_key', 'Send a key to the tab to move focus, operate the focused widget, submit a form or scroll the page.', {
  key: z.enum(['Tab', 'Shift+Tab', 'Enter', 'Space', 'Escape', 'Backspace', 'Delete', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']),
}, false);

server.connect(new StdioServerTransport()).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
