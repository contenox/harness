import { randomUUID } from 'node:crypto';

export function createFormFixture() {
  const submissions = [];
  async function handle(req, res) {
    if (req.method === 'GET' && req.url === '/form') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(`<!doctype html>
        <title>Workshop registration</title>
        <form action="/submitted" method="post">
          <label>Attendee <input name="attendee" value="Replace me" required></label>
          <label for="notes">Notes</label><textarea id="notes" name="notes">Existing notes</textarea>
          <output id="feedback"></output>
          <span id="session-label">Session</span>
          <select name="session" aria-labelledby="session-label" required>
            <option value="">Choose one</option><option value="am" disabled>Morning</option><option value="pm">Afternoon</option>
          </select>
          <label><input type="radio" name="format" value="onsite" checked>In person</label>
          <label><input type="radio" name="format" value="remote">Remote</label>
          <label><input name="reminder" type="checkbox" value="yes">Send reminder</label>
          <label>Locked <input readonly value="unchanged"></label>
          <label>Disabled <input disabled></label>
          <button type="button" onclick="this.replaceWith(this.cloneNode(true))">Replace control</button>
          <div style="height:120vh"></div>
          <button>Register</button>
        </form>
        <script>
          const form = document.querySelector('form');
          const feedback = document.querySelector('#feedback');
          form.elements.notes.addEventListener('input', () => { feedback.textContent = 'Notes length ' + form.elements.notes.value.length; });
          form.elements.session.addEventListener('change', () => { feedback.textContent += ' Session ' + form.elements.session.value; });
        </script>`);
      return true;
    }
    if (req.method === 'POST' && req.url === '/submitted') {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 65536) { res.writeHead(413).end(); return true; }
      }
      const receipt = randomUUID();
      submissions.push({ fields: Object.fromEntries(new URLSearchParams(body)), receipt });
      res.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Registered</title>Registration receipt ' + receipt);
      return true;
    }
    return false;
  }
  return { handle, submissions };
}
