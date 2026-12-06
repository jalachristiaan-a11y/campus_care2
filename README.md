# CampusCare

## Run locally

1. Configure the PostgreSQL connection in `.env`. CampusCare loads `..\.env` when it exists; otherwise it loads the project-root `.env`.
2. Run `npm install` once to install project dependencies.
3. Run `npm run db:init` to create or update the database tables.
4. Run `npm run dev` in PowerShell and open the local URL printed by Vite.

Run `npm run db:init` again after pulling changes that update the database schema. It runs transactionally and preserves existing rows, but may map legacy complaint statuses or add missing complaint activity entries. It aborts and rolls back if the existing complaints schema is incompatible; plan a reviewed, data-preserving migration rather than resetting the database.

## Login sessions

Successful logins use an opaque, server-managed session stored in PostgreSQL. The browser receives only an HttpOnly, SameSite=Lax session cookie; cookies are Secure automatically when `NODE_ENV=production`. Sessions expire after eight hours and are removed from the database when users log out. Unsafe API requests must include the application's CSRF-protection header, which the shared API client adds automatically.

## Staff and administrator accounts

The roles are Student, Staff, Admin, and Super Admin. Staff can review and update complaints. Admins can do casework, review student verification, send notices, change portal settings, and create or deactivate Staff accounts. The Super Admin has those permissions and can also create or deactivate Admin accounts. Account deactivation blocks sign-in and revokes existing sessions. New Staff and Admin accounts receive a temporary password and must change it at first sign-in. Account creation and status changes are recorded in the account audit table.

The account-management screen does not create Super Admins. Bootstrap the single active Super Admin from a trusted server environment after running `npm run db:init`:

```powershell
$env:CAMPUSCARE_PROVISION_PASSWORD = "<temporary-password>"
npm run account:add -- <account-id> "<full name>" <wmsu-email> superadmin
Remove-Item Env:CAMPUSCARE_PROVISION_PASSWORD
```

The bootstrap password is not printed by the script and must be changed after first sign-in. Keep it out of source control and chat. The database prevents provisioning a second active Super Admin.

## Complaint workflow

Student complaints, staff and administrator review and reassignment, student portal notices, intake status, and SLA settings use PostgreSQL. Students can edit or withdraw their complaints while they are Under Review; withdrawn complaints remain in the database with a Withdrawn status. Caseworkers can add responses to complaint histories and must provide a resolution note when resolving a case. Students can view responses, status changes, and resolution notes in ticket tracking. Admin complaint counts and analytics are based on saved complaint records. Website visits and outbound email delivery are not configured.

Complaints saved only in browser local storage are not imported automatically. Do not copy those records into an account unless the owner has confirmed they belong to that student.
