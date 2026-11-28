import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, createSessionClient } from '../src/lib/api.ts';

test('các yêu cầu cùng gặp 401 chỉ làm mới phiên một lần và thử lại bằng token mới', async (t) => {
  process.env.EXPO_PUBLIC_API_URL = 'http://localhost:3000';
  const old = { accessToken: 'old', refreshToken: 'refresh-old' };
  const next = { accessToken: 'new', refreshToken: 'refresh-new' };
  const persisted = [];
  let refreshes = 0;
  let retries = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.endsWith('/refresh')) {
      refreshes++;
      assert.deepEqual(JSON.parse(init.body), { refreshToken: old.refreshToken });
      return Response.json(next);
    }
    if (init.headers.Authorization === 'Bearer new') {
      retries++;
      return Response.json({ ok: true });
    }
    assert.equal(init.headers.Authorization, 'Bearer old');
    return Response.json({ error: { code: 'EXPIRED', message: 'Phiên đã hết hạn.' } }, { status: 401 });
  });
  const client = createSessionClient(async (session) => persisted.push(session));
  await client.setSession(old);
  const responses = await Promise.all([
    client.request('/api/account/me'),
    client.request('/api/account/me'),
  ]);
  assert.deepEqual(responses, [{ ok: true }, { ok: true }]);
  assert.equal(refreshes, 1);
  assert.equal(retries, 2);
  assert.deepEqual(persisted, [old, next]);
});

test('lỗi 401 sau lần thử lại được trả về cùng thông tin lỗi tiếng Việt', async (t) => {
  process.env.EXPO_PUBLIC_API_URL = 'http://localhost:3000';
  const error = { code: 'UNAUTHORIZED', message: 'Phiên không hợp lệ.', details: { retry: false } };
  let refreshes = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/refresh')) {
      refreshes++;
      return Response.json({ accessToken: 'new', refreshToken: 'refresh-new' });
    }
    return Response.json({ error }, { status: 401 });
  });
  const client = createSessionClient(async () => {});
  await client.setSession({ accessToken: 'old', refreshToken: 'refresh-old' });
  await assert.rejects(client.request('/api/account/me'), (err) =>
    err instanceof ApiError && err.code === error.code && err.message === error.message &&
    err.details.retry === false,
  );
  assert.equal(refreshes, 1);
});
