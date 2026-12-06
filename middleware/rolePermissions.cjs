const ROLES = Object.freeze({
  STUDENT: 'student',
  STAFF: 'staff',
  ADMIN: 'admin',
  SUPERADMIN: 'superadmin',
});

const CASEWORKER_ROLES = Object.freeze([ROLES.STAFF, ROLES.ADMIN, ROLES.SUPERADMIN]);
const ADMIN_ROLES = Object.freeze([ROLES.ADMIN, ROLES.SUPERADMIN]);

const canManageStaffAccounts = (role) => ADMIN_ROLES.includes(role);
const canManageAdminAccounts = (role) => role === ROLES.SUPERADMIN;
const canManageAccountRole = (actorRole, targetRole) => (
  (targetRole === ROLES.STAFF && canManageStaffAccounts(actorRole))
  || (targetRole === ROLES.ADMIN && canManageAdminAccounts(actorRole))
);
const canManageCasework = (role) => CASEWORKER_ROLES.includes(role);

module.exports = {
  ADMIN_ROLES,
  CASEWORKER_ROLES,
  ROLES,
  canManageAccountRole,
  canManageAdminAccounts,
  canManageCasework,
  canManageStaffAccounts,
};
