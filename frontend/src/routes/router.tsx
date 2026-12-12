import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '../layouts/AppLayout'
import LoginPage from '../pages/auth/LoginPage'
import RegisterPage from '../pages/auth/RegisterPage'
import VerifyEmailPage from '../pages/auth/VerifyEmailPage'
import ConsoleAccountsPage from '../pages/console/ConsoleAccountsPage'
import ConsoleCategoriesPage from '../pages/console/ConsoleCategoriesPage'
import ConsoleResidenceDetailPage from '../pages/console/ConsoleResidenceDetailPage'
import ConsoleResidencesPage from '../pages/console/ConsoleResidencesPage'
import ExploreReportsPage from '../pages/ExploreReportsPage'
import HomePage from '../pages/HomePage'
import MyReportsPage from '../pages/MyReportsPage'
import NotFoundPage from '../pages/NotFoundPage'
import ReportDetailsPage from '../pages/ReportDetailsPage'
import ReportFormPage from '../pages/ReportFormPage'
import CreateResidencePage from '../pages/residence/CreateResidencePage'
import JoinInvitePage from '../pages/residence/JoinInvitePage'
import JoinResidencePage from '../pages/residence/JoinResidencePage'
import ResidenceSettingsPage from '../pages/residence/ResidenceSettingsPage'
import ResidenceStartPage from '../pages/residence/ResidenceStartPage'
import ReviewDashboardPage from '../pages/review/ReviewDashboardPage'
import ReviewReportPage from '../pages/review/ReviewReportPage'
import WelcomePage from '../pages/welcome/WelcomePage'
import {
  GuestRoute,
  NotForPlatform,
  ProtectedRoute,
  RequireResidence,
  RequireResidenceAdmin,
  RequireSuperuser,
} from './ProtectedRoute'
import { paths } from './paths'

// tabs={false} = no bottom tab bar
export const router = createBrowserRouter([
  { path: paths.welcome, element: <WelcomePage /> },
  // works logged in or out
  { path: paths.joinInvite(), element: <JoinInvitePage /> },
  {
    element: <GuestRoute />,
    children: [
      { path: paths.login, element: <LoginPage /> },
      { path: paths.register, element: <RegisterPage /> },
      { path: paths.verifyEmail, element: <VerifyEmailPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      // signed in, with or without a residence (not the platform account)
      {
        element: <NotForPlatform />,
        children: [
          {
            element: <AppLayout tabs={false} />,
            children: [
              { path: paths.residenceStart, element: <ResidenceStartPage /> },
              { path: paths.residenceCreate, element: <CreateResidencePage /> },
              { path: paths.residenceJoin, element: <JoinResidencePage /> },
            ],
          },
        ],
      },
      { element: <AppLayout />, children: [{ path: paths.account, element: <MyReportsPage /> }] },

      // residence members
      {
        element: <RequireResidence />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: paths.home, element: <HomePage /> },
              { path: paths.explore, element: <ExploreReportsPage /> },
            ],
          },
          {
            element: <AppLayout tabs={false} />,
            children: [
              { path: paths.newReport, element: <ReportFormPage /> },
              { path: paths.report(), element: <ReportDetailsPage /> },
              { path: paths.editReport(), element: <ReportFormPage /> },
            ],
          },
        ],
      },

      // owner / admin
      {
        element: <RequireResidenceAdmin />,
        children: [
          { element: <AppLayout />, children: [{ path: paths.review, element: <ReviewDashboardPage /> }] },
          {
            element: <AppLayout tabs={false} />,
            children: [
              { path: paths.reviewReport(), element: <ReviewReportPage /> },
              { path: paths.residenceSettings, element: <ResidenceSettingsPage /> },
            ],
          },
        ],
      },

      // platform account
      {
        element: <RequireSuperuser />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: paths.console, element: <ConsoleResidencesPage /> },
              { path: paths.consoleCategories, element: <ConsoleCategoriesPage /> },
              { path: paths.consoleAccounts, element: <ConsoleAccountsPage /> },
            ],
          },
          {
            element: <AppLayout tabs={false} />,
            children: [{ path: paths.consoleResidence(), element: <ConsoleResidenceDetailPage /> }],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
