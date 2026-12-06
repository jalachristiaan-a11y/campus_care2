import { useState } from 'react';

export default function FirstLoginPasswordChange({ user, onSubmit, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }

    setIsSaving(true);
    try {
      await onSubmit({ currentPassword, newPassword });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to change your password.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-9">
        <p className="text-sm font-semibold text-slate-600">CampusCare · Secure account setup</p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">Set your new password</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Welcome, {user.fullName}. Your account was issued a temporary password. Change it before continuing.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <label className="block space-y-1.5 text-sm font-medium text-slate-800">
            Temporary password
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              required
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-slate-800">
            New password
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              required
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-slate-800">
            Confirm new password
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              required
            />
          </label>
          <p className="text-xs leading-5 text-slate-600">Use at least 8 characters. Your new password must differ from the temporary password.</p>
          {error && <p role="alert" className="text-sm font-medium text-rose-800">{error}</p>}
          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? 'Saving password…' : 'Save new password'}
          </button>
        </form>

        <button
          type="button"
          onClick={onLogout}
          className="mt-5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100"
        >
          Sign out
        </button>
      </section>
    </main>
  );
}
