const test = require('node:test');
const assert = require('node:assert/strict');
const {
  canManageAccountRole,
  canManageAdminAccounts,
  canManageCasework,
  canManageStaffAccounts,
} = require('../middleware/rolePermissions.cjs');

test('staff and administrators can access casework, students cannot', () => {
  assert.equal(canManageCasework('staff'), true);
  assert.equal(canManageCasework('admin'), true);
  assert.equal(canManageCasework('superadmin'), true);
  assert.equal(canManageCasework('student'), false);
});

test('only administrators can manage staff accounts', () => {
  assert.equal(canManageStaffAccounts('admin'), true);
  assert.equal(canManageStaffAccounts('superadmin'), true);
  assert.equal(canManageStaffAccounts('staff'), false);
  assert.equal(canManageStaffAccounts('student'), false);
});

test('only superadmins can manage administrator accounts', () => {
  assert.equal(canManageAdminAccounts('superadmin'), true);
  assert.equal(canManageAdminAccounts('admin'), false);
  assert.equal(canManageAdminAccounts('staff'), false);
  assert.equal(canManageAdminAccounts('student'), false);
});

test('account managers cannot manage accounts at or above their own role', () => {
  assert.equal(canManageAccountRole('admin', 'staff'), true);
  assert.equal(canManageAccountRole('admin', 'admin'), false);
  assert.equal(canManageAccountRole('admin', 'superadmin'), false);
  assert.equal(canManageAccountRole('superadmin', 'admin'), true);
  assert.equal(canManageAccountRole('superadmin', 'superadmin'), false);
  assert.equal(canManageAccountRole('staff', 'staff'), false);
});
