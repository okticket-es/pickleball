import { test } from 'node:test';
import assert from 'node:assert/strict';
import { returnPath } from './return-path.js';

const BASE = 'https://pickleball.ia.okticket.io';

test('solo vuelve a rutas del propio origen', () => {
  assert.equal(returnPath('/matches?season=2026-Q4#x', BASE), '/matches?season=2026-Q4#x');
  assert.equal(returnPath(null, BASE), '/');
  ['//evil.com', '/\\evil.com', '\\\\evil.com', 'https://evil.com/x', 'javascript:alert(1)', '/\t/evil.com'].forEach((v) =>
    assert.equal(returnPath(v, BASE), '/', v),
  );
  assert.equal(returnPath(`${BASE}/players/3`, BASE), '/players/3');
  ['/.//evil.com', `${BASE}//evil.com`, '/%2F/evil.com'].forEach((v) =>
    assert.ok(!returnPath(v, BASE).startsWith('//'), v),
  );
});

test('nunca vuelve a la página de entrada', () => {
  ['/login', '/login?returnTo=%2F', `${BASE}/login?error=oidc`].forEach((v) => assert.equal(returnPath(v, BASE), '/', v));
  assert.equal(returnPath('/login-x', BASE), '/login-x');
});
