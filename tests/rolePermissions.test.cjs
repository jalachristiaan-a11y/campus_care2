const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ADMIN_ROLES,
  PLATFORM_ADMIN_ROLES,
  ROLES,
  canManageAccountRole,
  canManageAdminAccounts,
} = require('../middleware/rolePermissions.cjs');

test('only admins access casework, while admins and superadmins access platform settings', () => {
  assert.deepEqual(ADMIN_ROLES, [ROLES.ADMIN]);
  assert.deepEqual(PLATFORM_ADMIN_ROLES, [ROLES.ADMIN, ROLES.SUPERADMIN]);
  assert.equal(ADMIN_ROLES.includes(ROLES.SUPERADMIN), false);
  assert.equal(ADMIN_ROLES.includes(ROLES.STUDENT), false);
});

test('only superadmins can manage admin accounts, never superadmin accounts', () => {
  assert.equal(canManageAdminAccounts(ROLES.SUPERADMIN), true);
  assert.equal(canManageAdminAccounts(ROLES.ADMIN), false);
  assert.equal(canManageAccountRole(ROLES.SUPERADMIN, ROLES.ADMIN), true);
  assert.equal(canManageAccountRole(ROLES.ADMIN, ROLES.ADMIN), false);
  assert.equal(canManageAccountRole(ROLES.SUPERADMIN, ROLES.SUPERADMIN), false);
});
