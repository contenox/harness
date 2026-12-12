import assert from 'node:assert/strict';
import test from 'node:test';
import { capturePreview } from '../src/previewCapture.mjs';

const visible = {
  browser: 'installation', session: 'current', path: 'chapter.md',
  left: 10.25, top: 21.75, right: 310.5, bottom: 220.25, scroll: 0,
};

function fixture(before, after = before) {
  const calls = [];
  const areas = [before, after];
  const contents = {
    isDestroyed: () => false,
    getURL: () => 'http://127.0.0.1:8123/',
    getZoomFactor: () => 1,
    executeJavaScriptInIsolatedWorld: async () => areas.shift(),
    capturePage: async rect => {
      calls.push(rect);
      return { isEmpty: () => false, toJPEG: () => Buffer.from('capture') };
    },
  };
  return {
    calls,
    take: (trusted = true) => capturePreview(contents, () => trusted, 'installation', 'current'),
  };
}

test('preview rounds inwards and never supplies an empty clip to Electron', async () => {
  const valid = fixture(visible);
  const image = await valid.take();
  assert.equal(Buffer.from(image.jpeg, 'base64').toString(), 'capture');
  assert.deepEqual(valid.calls, [{ x: 11, y: 22, width: 299, height: 198 }]);
  for (const invalid of [{ left: -1 }, { right: 10.5 }, { bottom: NaN }, { path: '' }]) {
    const { take, calls } = fixture({ ...visible, ...invalid });
    await assert.rejects(take(), /Open Split/);
    assert.deepEqual(calls, []);
  }
});

test('missing, busy, unrelated and untrusted readers never start a capture', async () => {
  const untrusted = fixture(visible);
  await assert.rejects(untrusted.take(false), /Open Split/);
  assert.deepEqual(untrusted.calls, []);
  for (const before of [null, { ...visible, busy: true }, { ...visible, session: 'other' },
    { ...visible, browser: 'replaced' }]) {
    const { take, calls } = fixture(before);
    await assert.rejects(take(), /Open Split/);
    assert.deepEqual(calls, []);
  }
});

test('discard the screenshot if the reader moves, closes or switches documents mid-capture', async () => {
  for (const after of [null, { ...visible, path: 'other.md' }, { ...visible, left: 90 },
    { ...visible, scroll: 3 }, { ...visible, session: 'other' }]) {
    const { take, calls } = fixture(visible, after);
    await assert.rejects(take(), /moved or changed/);
    assert.equal(calls.length, 1);
  }
});
