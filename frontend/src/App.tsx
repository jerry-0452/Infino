import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useUIStore } from './store/uiStore';
import { useEffect, Suspense, lazy, type ReactElement } from 'react';
import { getMyOrganizations } from './services/organization.service';
import { getSocket } from './services/socket';
import { CreateProjectModal } from './modules/project/CreateProjectModal';
import { CreateTicketModal } from './modules/ticket/CreateTicketModal';

const AuthPage = lazy(() => import('./pages/AuthPage'));
const DashboardOverview = lazy(() => import('./pages/DashboardOverview'));
const ProjectBoard = lazy(() => import('./pages/ProjectBoard'));
const TicketsPage = lazy(() => import('./pages/TicketsPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const TeamsPage = lazy(() => import('./pages/TeamsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const AcceptInvitePage = lazy(() => import('./pages/AcceptInvitePage'));
const SharedTicketPage = lazy(() => import('./pages/SharedTicketPage'));
const BacklogPage = lazy(() => import('./pages/BacklogPage'));
const AssignedToMePage = lazy(() => import('./pages/AssignedToMePage'));
const SprintsPage = lazy(() => import('./pages/SprintsPage'));
const SprintPlanningPage = lazy(() => import('./pages/SprintPlanningPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));

/**
 * Simple auth guard — non-logged-in users always go to /login.
 */
const AuthGuard = ({ children }: { children: ReactElement }) => {
  const token = useAuthStore(state => state.token);
  const loading = useAuthStore(state => state.loading);
  
  if (loading) return <FallbackLoader />;
  if (!token) return <Navigate to="/login" replace />;
  return children;
};

/**
 * Public route guard — logged-in users are redirected to dashboard.
 */
const PublicRoute = ({ children }: { children: ReactElement }) => {
  const token = useAuthStore(state => state.token);
  const loading = useAuthStore(state => state.loading);

  if (loading) return <FallbackLoader />;
  if (token) return <Navigate to="/" replace />;
  return children;
};

const FallbackLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-400 font-medium text-sm font-inter">
    <div className="flex flex-col items-center gap-4">
       <div className="w-12 h-12 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
       <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Initializing Nexus...</span>
    </div>
  </div>
);

const AppRoutes = () => (
  <Suspense fallback={<FallbackLoader />}>
    <Routes>
      <Route path="/login" element={<PublicRoute><AuthPage /></PublicRoute>} />
      <Route path="/verify-email" element={<PublicRoute><VerifyEmailPage /></PublicRoute>} />
      <Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />
      <Route path="/accept-invite" element={<PublicRoute><AcceptInvitePage /></PublicRoute>} />
      <Route path="/tickets/share/:token" element={<SharedTicketPage />} />
      <Route path="/" element={<AuthGuard><DashboardOverview /></AuthGuard>} />
      <Route path="/project/:id" element={<AuthGuard><ProjectBoard /></AuthGuard>} />
      <Route path="/tickets" element={<AuthGuard><TicketsPage /></AuthGuard>} />
      <Route path="/calendar" element={<AuthGuard><CalendarPage /></AuthGuard>} />
      <Route path="/teams" element={<AuthGuard><TeamsPage /></AuthGuard>} />
      <Route path="/settings" element={<AuthGuard><SettingsPage /></AuthGuard>} />
      <Route path="/backlog" element={<AuthGuard><BacklogPage /></AuthGuard>} />
      <Route path="/assigned-to-me" element={<AuthGuard><AssignedToMePage /></AuthGuard>} />
      <Route path="/sprints" element={<AuthGuard><SprintsPage /></AuthGuard>} />
      <Route path="/sprints/plan" element={<AuthGuard><SprintPlanningPage /></AuthGuard>} />
      <Route path="/sprints/edit/:id" element={<AuthGuard><SprintPlanningPage /></AuthGuard>} />
      <Route path="/chats" element={<AuthGuard><ChatPage /></AuthGuard>} />
      <Route path="/chats/:id" element={<AuthGuard><ChatPage /></AuthGuard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);

import { NotificationContainer } from './components/common/NotificationToast';
import { useNotificationSocket } from './hooks/useNotificationSocket';
import { useToastStore } from './store/toastStore';
import { useMetadataStore } from './store/metadataStore';

export default function App() {
  const { loading, token, user, currentOrg, setOrg } = useAuthStore();
  const { theme, isProjectModalOpen, setProjectModal, isTicketModalOpen, setTicketModal } = useUIStore();
  const { fetchMembers, fetchMetadata } = useMetadataStore();
  const { toasts: notificationToasts, removeToast: removeNotificationToast } = useNotificationSocket();
  const { toasts: appToasts, removeToast: removeAppToast } = useToastStore();

  // Combine notification toasts and app toasts
  const allToasts = [...notificationToasts, ...appToasts.map(t => ({ ...t, type: t.type }))];
  const handleRemoveToast = (id: string) => {
    removeNotificationToast(id);
    removeAppToast(id);
  };

  useEffect(() => {
    if (token) {
      fetchMembers();
      fetchMetadata();
    }
  }, [token, fetchMembers, fetchMetadata]);

  useEffect(() => {
    const darkThemes = ['dark', 'soft_dark', 'nord', 'dracula', 'synthwave', 'mocha'];
    if (darkThemes.includes(theme)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Request Notification Permissions
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Fetch only if we don't have a valid org object (check for .name)
  useEffect(() => {
    if (token && (!currentOrg || typeof currentOrg === 'string')) {
      getMyOrganizations().then(res => {
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          // Find if we matches currentOrg ID or just take first
          const match = res.data.find((o: any) => o._id === currentOrg) || res.data[0];
          setOrg(match);
        }
      }).catch((err) => {
        console.error('Org fetch failed:', err);
      });
    }
  }, [token, currentOrg, setOrg]);

  // Global Chat Notifications
  useEffect(() => {
    if (!token) return;
    const socket = getSocket();
    
    const handleGlobalMessage = (msg: any) => {
      // Don't notify if message is from self
      if (msg.senderId === user?._id) return;
      
      // Don't notify if user is already on the chat page and the tab is visible
      const isChatPage = window.location.hash.includes('/chats');
      const isVisible = document.visibilityState === 'visible';
      
      if (isChatPage && isVisible) return;
      
      const { addToast } = useToastStore.getState();
      addToast({
        title: `New Message from ${msg.senderName}`,
        message: msg.message || 'Sent an attachment',
        type: 'info'
      });

      // Show Browser Notification if tab is hidden
      if (!isVisible && Notification.permission === 'granted') {
        new Notification(`New Message from ${msg.senderName}`, {
          body: msg.message || 'Sent an attachment',
          icon: '/logo.png', // Fallback icon
        });
      }
    };

    socket.on('chat:message', handleGlobalMessage);
    return () => {
      socket.off('chat:message', handleGlobalMessage);
    };
  }, [token, user]);

  if (loading) return <FallbackLoader />;

  return (
    <HashRouter>
      <AppRoutes />
      {token && (
        <>
          <CreateProjectModal
            isOpen={isProjectModalOpen}
            onClose={() => setProjectModal(false)}
          />
          <CreateTicketModal
            isOpen={isTicketModalOpen}
            onClose={() => setTicketModal(false)}
          />
          <NotificationContainer toasts={allToasts} removeToast={handleRemoveToast} />
        </>
      )}
    </HashRouter>
  );
}
