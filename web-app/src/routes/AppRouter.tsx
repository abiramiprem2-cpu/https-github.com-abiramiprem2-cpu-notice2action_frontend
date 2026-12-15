import { lazy, Suspense, type ComponentType } from 'react';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout, AuthLayout } from '@/layouts';
import { ProtectedRoute, PublicOnlyRoute, RootRedirect } from './RouteGuards';
import { ROUTES } from './routeConfig';

function lazyNamed<TModule extends Record<string, unknown>, TKey extends keyof TModule>(
  loader: () => Promise<TModule>,
  exportName: TKey
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as ComponentType<Record<string, never>> };
  });
}

// Route-based code-split pages
const OnboardingPage = lazyNamed(() => import('@/pages/auth/OnboardingPage'), 'OnboardingPage');
const LoginPage = lazyNamed(() => import('@/pages/auth/LoginPage'), 'LoginPage');
const CreateAccountPage = lazyNamed(
  () => import('@/pages/auth/CreateAccountPage'),
  'CreateAccountPage'
);
const ForgotPasswordPage = lazyNamed(
  () => import('@/pages/auth/ForgotPasswordPage'),
  'ForgotPasswordPage'
);

const DashboardPage = lazyNamed(() => import('@/pages/dashboard/DashboardPage'), 'DashboardPage');
const ScanDocumentPage = lazyNamed(
  () => import('@/pages/documents/ScanDocumentPage'),
  'ScanDocumentPage'
);
const UploadDocumentPage = lazyNamed(
  () => import('@/pages/documents/UploadDocumentPage'),
  'UploadDocumentPage'
);
const DocumentPreviewPage = lazyNamed(
  () => import('@/pages/documents/DocumentPreviewPage'),
  'DocumentPreviewPage'
);
const NoticeAnalysisPage = lazyNamed(
  () => import('@/pages/documents/NoticeAnalysisPage'),
  'NoticeAnalysisPage'
);
const ReviewSuggestedActionsPage = lazyNamed(
  () => import('@/pages/documents/ReviewSuggestedActionsPage'),
  'ReviewSuggestedActionsPage'
);
const UpcomingActionsPage = lazyNamed(
  () => import('@/pages/documents/UpcomingActionsPage'),
  'UpcomingActionsPage'
);
const MyDocumentsPage = lazyNamed(
  () => import('@/pages/documents/MyDocumentsPage'),
  'MyDocumentsPage'
);
const DocumentDetailsPage = lazyNamed(
  () => import('@/pages/documents/DocumentDetailsPage'),
  'DocumentDetailsPage'
);
const ShareNoticePage = lazyNamed(
  () => import('@/pages/documents/ShareNoticePage'),
  'ShareNoticePage'
);
const SmartMultiDocPage = lazyNamed(
  () => import('@/pages/documents/SmartMultiDocPage'),
  'SmartMultiDocPage'
);
const DocumentInsightsPage = lazyNamed(
  () => import('@/pages/documents/DocumentInsightsPage'),
  'DocumentInsightsPage'
);

const MyTasksPage = lazyNamed(() => import('@/pages/tasks/MyTasksPage'), 'MyTasksPage');
const TaskFormPage = lazyNamed(() => import('@/pages/tasks/TaskFormPage'), 'TaskFormPage');
const TaskDetailsPage = lazyNamed(
  () => import('@/pages/tasks/TaskDetailsPage'),
  'TaskDetailsPage'
);

const RemindersPage = lazyNamed(() => import('@/pages/schedule/RemindersPage'), 'RemindersPage');
const ReminderSettingsPage = lazyNamed(
  () => import('@/pages/schedule/ReminderSettingsPage'),
  'ReminderSettingsPage'
);
const CalendarPage = lazyNamed(() => import('@/pages/schedule/CalendarPage'), 'CalendarPage');
const AiAssistantPage = lazyNamed(
  () => import('@/pages/ai/AiAssistantPage'),
  'AiAssistantPage'
);

const ProfilePage = lazyNamed(() => import('@/pages/account/ProfilePage'), 'ProfilePage');
const SettingsPrivacyPage = lazyNamed(
  () => import('@/pages/SettingsPrivacyPage'),
  'SettingsPrivacyPage'
);
const LanguageSettingsPage = lazyNamed(
  () => import('@/pages/account/LanguageSettingsPage'),
  'LanguageSettingsPage'
);
const HelpSupportPage = lazyNamed(
  () => import('@/pages/account/HelpSupportPage'),
  'HelpSupportPage'
);
const DesignSystemPage = lazyNamed(() => import('@/pages/DesignSystemPage'), 'DesignSystemPage');
const NotFoundPage = lazyNamed(() => import('@/pages/NotFoundPage'), 'NotFoundPage');

function RouteFallback() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center p-6">
      <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-500 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <Loader2 size={15} className="animate-spin text-blue-600" />
        <span>Loading view...</span>
      </div>
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path={ROUTES.ROOT} element={<RootRedirect />} />

          {/* Public Auth & Onboarding Routes */}
          <Route element={<PublicOnlyRoute />}>
            <Route element={<AuthLayout />}>
              <Route path={ROUTES.ONBOARDING} element={<OnboardingPage />} />
              <Route path={ROUTES.LOGIN} element={<LoginPage />} />
              <Route path={ROUTES.SIGNUP} element={<CreateAccountPage />} />
              <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
            </Route>
          </Route>

          {/* Design System Showcase inside Responsive AppLayout */}
          <Route element={<AppLayout />}>
            <Route path={ROUTES.DESIGN_SYSTEM} element={<DesignSystemPage />} />
          </Route>

          {/* Authenticated Workspace Routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
              <Route path={ROUTES.SCAN} element={<ScanDocumentPage />} />
              <Route path={ROUTES.UPLOAD} element={<UploadDocumentPage />} />
              <Route path={ROUTES.PREVIEW} element={<DocumentPreviewPage />} />
              <Route path={ROUTES.NOTICE_ANALYSIS} element={<NoticeAnalysisPage />} />
              <Route path={ROUTES.REVIEW_ACTIONS} element={<ReviewSuggestedActionsPage />} />
              <Route path={ROUTES.UPCOMING_ACTIONS} element={<UpcomingActionsPage />} />
              <Route path={ROUTES.DOCUMENTS} element={<MyDocumentsPage />} />
              <Route path={ROUTES.MULTI_DOC_HUB} element={<SmartMultiDocPage />} />
              <Route path={ROUTES.DOC_INSIGHTS} element={<DocumentInsightsPage />} />
              <Route path={ROUTES.DOCUMENT_DETAILS} element={<DocumentDetailsPage />} />
              <Route path={ROUTES.SHARE_NOTICE} element={<ShareNoticePage />} />
              <Route path={ROUTES.TASKS} element={<MyTasksPage />} />
              <Route path={ROUTES.TASK_NEW} element={<TaskFormPage />} />
              <Route path={ROUTES.TASK_DETAILS} element={<TaskDetailsPage />} />
              <Route path={ROUTES.TASK_EDIT} element={<TaskFormPage />} />
              <Route path={ROUTES.REMINDERS} element={<RemindersPage />} />
              <Route path={ROUTES.REMINDER_SETTINGS} element={<ReminderSettingsPage />} />
              <Route path={ROUTES.CALENDAR} element={<CalendarPage />} />
              <Route path={ROUTES.AI_ASSISTANT} element={<AiAssistantPage />} />
              <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
              <Route path={ROUTES.SETTINGS} element={<SettingsPrivacyPage />} />
              <Route path={ROUTES.LANGUAGE} element={<LanguageSettingsPage />} />
              <Route path={ROUTES.HELP} element={<HelpSupportPage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
