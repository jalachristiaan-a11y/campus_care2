# CampusCare

## Run locally

1. Configure the PostgreSQL connection in `.env`. CampusCare loads `..\.env` when it exists; otherwise it loads the project-root `.env`.
2. Run `npm install` once to install project dependencies.
3. Run `npm run db:init` to create or update the database tables.
4. Run `npm run dev` in PowerShell and open the local URL printed by Vite.

Run `npm run db:init` again after pulling changes that update the database schema. It runs transactionally and preserves existing rows, but may map legacy complaint statuses or add missing complaint activity entries. It aborts and rolls back if the existing complaints schema is incompatible; plan a reviewed, data-preserving migration rather than resetting the database.

## Login sessions

Successful logins use an opaque, server-managed session stored in PostgreSQL. The browser receives only an HttpOnly, SameSite=Lax session cookie; cookies are Secure automatically when `NODE_ENV=production`. Sessions expire after eight hours and are removed from the database when users log out. Unsafe API requests must include the application's CSRF-protection header, which the shared API client adds automatically.

## Administrator roles

Students use the student portal. Admins handle grievance operations, including access to complaint-level records. Superadmins can use the full admin casework portal and the separate platform console for aggregate complaint counts, portal settings, platform account management, and audit history. Admins cannot access superadmin account management or audit history. Superadmins can promote admins and demote superadmins; multiple superadmins are supported. Role changes revoke the affected account's active sessions. Superadmins can reset admin passwords; resets revoke active sessions, issue a one-time temporary password, and require a password change at next sign-in. Admin accounts cannot be deactivated while active complaints are assigned to them, and deactivation revokes their active sessions. New admin accounts and the bootstrapped Superadmin must change their temporary password at first sign-in.

After running `npm run db:init`, bootstrap an initial Superadmin from a trusted server environment. Set `CAMPUSCARE_PROVISION_PASSWORD` privately; the provisioning script stores only a bcrypt hash and does not print the password:

```powershell
$env:CAMPUSCARE_PROVISION_PASSWORD = "<temporary-password>"
npm run account:add -- SUPERADMIN "CampusCare Superadmin" superadmin@wmsu.edu.ph superadmin
Remove-Item Env:CAMPUSCARE_PROVISION_PASSWORD
```

The Superadmin Console can promote existing admin accounts and demote superadmin accounts. Multiple active superadmins are allowed.

## Complaint workflow

Student complaints, admin review and reassignment, student portal notices, intake status, and SLA settings use PostgreSQL. Students can edit or withdraw their complaints while they are Under Review; withdrawn complaints remain in the database with a Withdrawn status. Administrators can add responses to complaint histories and must provide a resolution note when resolving a case. Students can view responses, status changes, and resolution notes in ticket tracking. Platform overview counts are based on saved complaint records and do not expose complaint-level data to Superadmins. Website visits and outbound email delivery are not configured.

Complaints saved only in browser local storage are not imported automatically. Do not copy those records into an account unless the owner has confirmed they belong to that student.
