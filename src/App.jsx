import { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import campusCareAuthBackground from './assets/campuscare-auth-background.png';
import CampusCareLanding from './CampusCareLanding.jsx';
import Register from './Register.jsx';
import StudentVerification from './StudentVerification.jsx';
import Dashboard from './Dashboard.jsx';
import SubmitGrievance from './SubmitGrievance.jsx';
import GrievanceQueue from './GrievanceQueue.jsx';
import FirstLoginPasswordChange from './FirstLoginPasswordChange.jsx';
import { apiRequest } from './apiClient.js';
import useScrollReveal from './useScrollReveal.js';

const protectedViews = new Set(['dashboard', 'admin', 'submit-grievance', 'verification', 'change-password']);

const mapApiUser = (user) => ({
  universityEmail: user.email,
  fullName: user.full_name,
  studentId: user.id,
  college: user.department || '',
  department: user.department || '',
  role: user.role,
  emailVerified: Boolean(user.email_verified_at || user.emailVerified),
  corStatus: user.cor_status || user.corStatus || 'pending',
  corSubmitted: Boolean(user.corSubmitted || user.cor_submitted_at),
  corFileName: user.corFileName || user.cor_file_name || '',
  isActive: user.isActive !== false,
  mustChangePassword: Boolean(user.mustChangePassword || user.must_change_password),
});

const getInitialView = () => {
  if (typeof window === 'undefined') {
    return 'login';
  }

  if (window.location.hash === '#register') {
    return 'register';
  }

  if (window.location.hash === '#submit-grievance') {
    return 'submit-grievance';
  }
  if (window.location.hash === '#verification') {
    return 'verification';
  }

  if (window.location.hash === '#change-password') {
    return 'change-password';
  }

  if (window.location.hash === '#admin') {
    return 'admin';
  }

  if (window.location.hash === '#dashboard') {
    return 'dashboard';
  }

  if (window.location.hash === '#login') {
    return 'login';
  }

  if (window.location.hash === '#landing') {
    return 'landing';
  }

  if (window.location.hash === '#submit' || window.location.hash === '#view') {
    return 'login';
  }

  return 'landing';
};

export default function App() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const loginRequestInProgress = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [authSession, setAuthSession] = useState(null);
  const authSessionRef = useRef(null);
  const [currentView, setCurrentView] = useState(getInitialView);
  const [dashboardUser, setDashboardUser] = useState(null);
  const [dashboardTab, setDashboardTab] = useState('Dashboard');
  const [savedGrievanceState, setSavedGrievanceState] = useState({ grievances: [], error: '' });
  const updateAuthSession = (session) => {
    authSessionRef.current = session;
    setAuthSession(session);
  };
  useScrollReveal(
    `${currentView}:${isAuthLoading ? 'loading' : 'ready'}`,
    !isAuthLoading && !['dashboard', 'admin'].includes(currentView),
  );

  useEffect(() => {
    try {
      window.sessionStorage.removeItem('campuscare.session');
    } catch (error) {
      console.error('Unable to clear the previous browser session data:', error);
    }

    let active = true;
    apiRequest('/api/auth/session')
      .then((result) => {
        if (!active) return;
        const session = { user: mapApiUser(result.user) };
        updateAuthSession(session);
        setDashboardUser(session.user);
      })
      .catch((error) => {
        if (active && error.status !== 401) {
          setNotification({
            type: 'error',
            message: error instanceof Error ? error.message : 'Unable to verify your login session.',
          });
        }
      })
      .finally(() => {
        if (active) setIsAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isAuthLoading) return undefined;

    const syncViewFromHash = () => {
      const requestedView = getInitialView();
      const currentSession = authSessionRef.current;
      if (protectedViews.has(requestedView) && !currentSession) {
        window.location.hash = '#login';
        setCurrentView('login');
        return;
      }
      if (currentSession?.user.mustChangePassword) {
        if (requestedView !== 'change-password') window.location.hash = '#change-password';
        setCurrentView('change-password');
        return;
      }
      if (requestedView === 'change-password' && currentSession) {
        const user = currentSession.user;
        const destination = user.role !== 'student'
          ? 'admin'
          : (!user.emailVerified || user.corStatus !== 'approved')
            ? 'verification'
            : 'dashboard';
        window.location.hash = `#${destination}`;
        setCurrentView(destination);
        return;
      }
      setCurrentView(requestedView);
    };

    syncViewFromHash();
    window.addEventListener('hashchange', syncViewFromHash);

    return () => window.removeEventListener('hashchange', syncViewFromHash);
  }, [authSession, isAuthLoading]);

  useEffect(() => {
    if (!authSession || authSession.user.mustChangePassword) return undefined;

    let active = true;
    const refreshComplaints = async () => {
      try {
        const result = await apiRequest('/api/complaints');
        if (active) {
          setSavedGrievanceState({ grievances: result.complaints, error: '' });
        }
      } catch (error) {
        if (active) {
          setSavedGrievanceState((previousState) => ({
            ...previousState,
            error: error instanceof Error ? error.message : 'Unable to load complaints.',
          }));
        }
      }
    };

    refreshComplaints();
    const intervalId = window.setInterval(refreshComplaints, 15000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [authSession]);

  const handleGoToRegister = () => {
    setCurrentView('register');
    window.location.hash = '#register';
  };

  const handleGoToLogin = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
      setNotification(null);
    } catch (error) {
      setNotification({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unable to end your session.',
      });
    } finally {
      updateAuthSession(null);
      setDashboardUser(null);
      setDashboardTab('Dashboard');
      setSavedGrievanceState({ grievances: [], error: '' });
      setCurrentView('login');
      window.location.hash = '#login';
    }
  };

  const handleLandingLogin = () => {
    setCurrentView('login');
    window.location.hash = '#login';
  };

  const handleGoToLanding = () => {
    setCurrentView('landing');
    window.location.hash = '#landing';
  };

  const handleOpenSubmitGrievance = () => {
    if (!dashboardUser?.emailVerified || dashboardUser?.corStatus !== 'approved') {
      setCurrentView('verification');
      window.location.hash = '#verification';
      return;
    }
    setCurrentView('submit-grievance');
    window.location.hash = '#submit-grievance';
  };

  const handleOpenMyGrievances = () => {
    setDashboardTab('My Grievances');
    setCurrentView('dashboard');
    window.location.hash = '#dashboard';
  };

  const handleSaveGrievance = async (formData) => {
    if (!authSession) {
      throw new Error('Please log in again before submitting a complaint.');
    }

    const result = await apiRequest('/api/complaints', {
      method: 'POST',
      body: JSON.stringify(formData),
    });
    const savedGrievance = result.complaint;
    setSavedGrievanceState((previousState) => ({
      grievances: [
        savedGrievance,
        ...previousState.grievances.filter((grievance) => grievance.id !== savedGrievance.id),
      ],
      error: '',
    }));
    return savedGrievance;
  };

  const handleUpdateGrievance = async (grievanceId, formData) => {
    if (!authSession) {
      throw new Error('Please log in again before editing a complaint.');
    }

    const result = await apiRequest(
      `/api/complaints/${encodeURIComponent(grievanceId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(formData),
      },
    );
    const updatedGrievance = result.complaint;
    setSavedGrievanceState((previousState) => ({
      grievances: previousState.grievances.map((grievance) => (
        grievance.id === updatedGrievance.id ? updatedGrievance : grievance
      )),
      error: '',
    }));
    return updatedGrievance;
  };

  const handleWithdrawGrievance = async (grievanceId) => {
    if (!authSession) {
      throw new Error('Please log in again before withdrawing a complaint.');
    }

    const result = await apiRequest(
      `/api/complaints/${encodeURIComponent(grievanceId)}`,
      { method: 'DELETE' },
    );
    const withdrawnGrievance = result.complaint;
    setSavedGrievanceState((previousState) => ({
      grievances: previousState.grievances.map((grievance) => (
        grievance.id === withdrawnGrievance.id ? withdrawnGrievance : grievance
      )),
      error: '',
    }));
    return withdrawnGrievance;
  };

  const handleComplaintStatusUpdate = (updatedComplaint) => {
    setSavedGrievanceState((previousState) => ({
      grievances: previousState.grievances.map((grievance) => (
        grievance.id === updatedComplaint.id ? updatedComplaint : grievance
      )),
      error: '',
    }));
  };

  const handleGrievanceSubmitted = () => {
    setDashboardTab('Dashboard');
    setCurrentView('dashboard');
    window.location.hash = '#dashboard';
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    if (loginRequestInProgress.current) return;

    const formData = new FormData(event.currentTarget);
    const submittedIdentifier = formData.get('identifier');
    const submittedPassword = formData.get('password');
    if (typeof submittedIdentifier !== 'string' || typeof submittedPassword !== 'string') {
      setNotification({
        type: 'error',
        message: 'Enter your account ID or email and password.',
      });
      return;
    }

    loginRequestInProgress.current = true;
    setIsLoading(true);
    setNotification(null);

    try {
      const result = await apiRequest('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: submittedIdentifier, password: submittedPassword }),
      });

      const user = result.user;
      const session = { user: mapApiUser(user) };
      updateAuthSession(session);
      setDashboardUser(session.user);
      const destination = session.user.mustChangePassword
        ? 'change-password'
        : session.user.role !== 'student'
          ? 'admin'
          : (!session.user.emailVerified || session.user.corStatus !== 'approved')
            ? 'verification'
            : 'dashboard';
      setCurrentView(destination);
      window.location.hash = `#${destination}`;
    } catch (error) {
      setNotification({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unable to reach the login service.',
      });
    } finally {
      loginRequestInProgress.current = false;
      setIsLoading(false);
    }
  };

  const handleFirstPasswordChange = async ({ currentPassword, newPassword }) => {
    await apiRequest('/api/auth/password/change', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const updatedUser = { ...authSession.user, mustChangePassword: false };
    updateAuthSession({ user: updatedUser });
    setDashboardUser(updatedUser);
    const destination = updatedUser.role === 'student' ? 'verification' : 'admin';
    setCurrentView(destination);
    window.location.hash = `#${destination}`;
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600" role="status">
        Checking your session…
      </div>
    );
  }

  if (currentView === 'admin') {
    return (
      <div className="app-view-transition">
        <GrievanceQueue
          user={dashboardUser}
          onLogout={handleGoToLogin}
        />
      </div>
    );
  }

  if (currentView === 'change-password' && authSession) {
    return (
      <FirstLoginPasswordChange
        user={authSession.user}
        onSubmit={handleFirstPasswordChange}
        onLogout={handleGoToLogin}
      />
    );
  }

  if (currentView === 'landing') {
    return (
      <div className="app-view-transition">
        <CampusCareLanding
          onLogin={handleLandingLogin}
        />
      </div>
    );
  }

  if (currentView === 'register') {
    return (
      <div className="app-view-transition">
        <Register
          onBackToLogin={handleGoToLogin}
        />
      </div>
    );
  }

  if (currentView === 'verification') {
    return (
      <div className="app-view-transition">
        <StudentVerification
          user={dashboardUser}
          onComplete={async () => {
            try {
              const result = await apiRequest('/api/auth/session');
              const refreshedUser = mapApiUser(result.user);
              setDashboardUser(refreshedUser);
              updateAuthSession({ user: refreshedUser });
              if (refreshedUser.emailVerified && refreshedUser.corStatus === 'approved') {
                setCurrentView('dashboard');
                window.location.hash = '#dashboard';
              }
            } catch {
              setNotification({
                type: 'error',
                message: 'Unable to refresh verification status. Please log in again.',
              });
            }
          }}
          onBack={handleGoToLogin}
        />
      </div>
    );
  }

  if (currentView === 'dashboard') {
    return (
      <div className="app-view-transition">
        <Dashboard
          user={dashboardUser}
          grievances={savedGrievanceState.grievances}
          grievanceError={savedGrievanceState.error}
          onFileGrievance={handleOpenSubmitGrievance}
          onUpdateGrievance={handleUpdateGrievance}
          onWithdrawGrievance={handleWithdrawGrievance}
          onComplaintStatusUpdate={handleComplaintStatusUpdate}
          onLogout={handleGoToLogin}
          initialTab={dashboardTab}
        />
      </div>
    );
  }

  if (currentView === 'submit-grievance') {
    return (
      <div className="app-view-transition">
        <SubmitGrievance
          user={dashboardUser}
          onCancel={handleGrievanceSubmitted}
          onSubmit={handleSaveGrievance}
          onViewTickets={handleOpenMyGrievances}
        />
      </div>
    );
  }

  return (
    <div className="app-view-transition min-h-screen w-full bg-[#f3f4f6] flex items-center justify-center p-4 md:p-8 font-sans antialiased">
      <div className="w-full max-w-[1080px] bg-white rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[640px] border border-gray-100" data-scroll-reveal>
        <a
          href="#landing"
          onClick={handleGoToLanding}
          aria-label="Return to CampusCare home"
          className="md:col-span-5 relative flex flex-col justify-end p-8 md:p-12 text-white overflow-hidden min-h-[340px] md:min-h-full cursor-pointer focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-[-8px] focus-visible:outline-white"
        >
          <div
            className="absolute inset-0 bg-cover bg-center transition-transform duration-700 hover:scale-105"
            style={{
              backgroundImage: `url("${campusCareAuthBackground}")`,
            }}
          />

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/60 to-black/30" />

          <div className="relative z-10 space-y-4">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Welcome Home,
              <br />
              <span className="text-[#00A3FF]">Crimsons.</span>
            </h1>

            <p className="text-gray-200 text-xs sm:text-sm leading-relaxed max-w-md font-normal opacity-90">
              Step back into the heart of the Crimson Frontier. Access your official campus grievance and student support portal, and stay connected with the WMSU community.
            </p>
          </div>
        </a>

        <div className="md:col-span-7 p-6 sm:p-10 md:p-12 flex flex-col justify-between bg-white">
          <div className="max-w-md mx-auto w-full space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Welcome to CampusCare
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 leading-snug">
                Sign in to track your grievances, submit new concerns, and access ombudsman support.
              </p>
            </div>

            {notification && (
              <div
                role="status"
                aria-live="polite"
                className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                  notification.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
                <span>{notification.message}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4 pt-1">
              <div className="space-y-1">
                <label htmlFor="campus-identifier" className="text-[10px] font-bold tracking-wider text-gray-500 uppercase">
                  ACCOUNT ID OR WMSU EMAIL
                </label>
                <div className="relative">
                  <input
                    id="campus-identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    spellCheck={false}
                    required
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    placeholder="Student ID, staff ID, or WMSU email"
                    className="w-full cursor-text caret-[#800020] px-3.5 py-2.5 sm:py-3 bg-white text-slate-900 font-semibold text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-[border-color,box-shadow,background-color] placeholder:text-gray-400"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label htmlFor="campus-password" className="text-[10px] font-bold tracking-wider text-gray-500 uppercase">
                    PASSWORD
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-controls="campus-password"
                    aria-pressed={showPassword}
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium flex items-center gap-1.5 transition-colors focus:outline-none"
                  >
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                    {showPassword ? (
                      <EyeOff className="w-3.5 h-3.5 text-gray-500" />
                    ) : (
                      <Eye className="w-3.5 h-3.5 text-gray-500" />
                    )}
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="campus-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••••••"
                    className="w-full cursor-text caret-[#800020] px-3.5 py-2.5 sm:py-3 bg-white text-slate-900 font-semibold text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-[border-color,box-shadow,background-color] placeholder:text-gray-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                aria-busy={isLoading}
                className="w-full py-3 px-4 bg-[#800020] hover:bg-[#66001a] text-white font-semibold rounded-xl text-sm shadow-md hover:shadow-lg active:scale-[0.99] transition-[transform,color,background-color,box-shadow] duration-150 flex items-center justify-center gap-2 disabled:opacity-70 mt-2"
              >
                {isLoading ? (
                  <>
                    <span aria-hidden="true" className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span role="status">Signing in…</span>
                  </>
                ) : (
                  <span>Log in</span>
                )}
              </button>
            </form>

            <p className="text-center text-xs text-gray-500 font-normal pt-1">
              Don't have an active tracking ID?{' '}
              <button type="button" onClick={handleGoToRegister} className="font-semibold text-[#800020] hover:underline">
                Register account
              </button>
            </p>
          </div>

          <div className="pt-6 mt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between text-[11px] text-gray-400 gap-2">
            <span>© Western Mindanao State University</span>
            <a href="#privacy" className="hover:text-gray-600 transition-colors">
              Data Privacy (RA 10173)
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
