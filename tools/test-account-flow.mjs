import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileModel } from '../assets/profile-model.js';
import { accountFlow } from '../assets/account-flow.js';

const today = '2026-10-19';
const profile = { full_name: 'Бат', organization: 'Зенит', affiliation: 'company' };
const licence = { id: 1, status: 'active', valid_from: '2026-10-01', valid_until: '2027-09-30', machine_id: 'AAAABBBBCCCCDDDD' };
function flow({ personal = profile, licences = [], requests = [] } = {}) {
  const model = profileModel({ profile: personal, email: 'test@example.com', licences, requests, today });
  return accountFlow({ complete: model.complete, primaryState: model.primary?.state, pendingCount: model.pendingCount });
}

test('incomplete profile needs details even if an older licence exists', () => {
  const result = flow({ personal: { ...profile, affiliation: null }, licences: [licence] });
  assert.equal(result.step, 0);
  assert.equal(result.target, '#profile-panel');
});
test('new complete user proceeds to the request form', () => {
  assert.equal(flow().target, '#request-form');
});
test('a pending request goes to its decision history', () => {
  const result = flow({ requests: [{ status: 'pending', machine_id: licence.machine_id }] });
  assert.equal(result.step, 2);
  assert.equal(result.target, '#request-history');
});
test('a granted licence asks the user to import it, never claims Civil 3D activation', () => {
  const result = flow({ licences: [licence] });
  assert.equal(result.step, 3);
  assert.equal(result.target, '#profile-primary');
  assert.match(result.detail, /ZLWLICENSE/);
});
test('expired or revoked licences require a new request unless a decision is pending', () => {
  for (const override of [{ valid_until: '2026-10-01' }, { status: 'revoked' }]) {
    assert.equal(flow({ licences: [{ ...licence, ...override }] }).step, 1);
    assert.equal(flow({ licences: [{ ...licence, ...override }], requests: [{ status: 'pending', machine_id: licence.machine_id }] }).step, 2);
  }
});
test('future licence shows its validity condition; active licence wins over pending renewal', () => {
  assert.match(flow({ licences: [{ ...licence, valid_from: '2026-11-01' }] }).detail, /огноогоо/);
  assert.equal(flow({ licences: [licence], requests: [{ status: 'pending', machine_id: licence.machine_id }] }).step, 3);
});
