import { createBrowserRouter, createRoutesFromElements, Navigate, Route, RouterProvider } from 'react-router';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { HomeRedirect, RequireRole, RequireStaff } from './app/guards';
import { CONTENT, FINANCE, OWNER, SUPPORT } from './layout/nav';
import { Shell } from './layout/Shell';
import { AccountingPage } from './pages/AccountingPage';
import { AuditPage } from './pages/AuditPage';
import { ErrorsPage } from './pages/ErrorsPage';
import { TeamPage } from './pages/TeamPage';
import { AuthProvider, useAuth } from './lib/auth';
import { I18nProvider } from './lib/i18n';
import { AllCustomersPage } from './pages/AllCustomersPage';
import { AppContentPage } from './pages/AppContentPage';
import { BookingsPage } from './pages/BookingsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { CustomersPage } from './pages/CustomersPage';
import { DeskPage } from './pages/DeskPage';
import { OverviewPage } from './pages/OverviewPage';
import { PricesPage } from './pages/PricesPage';
import { ReportsPage } from './pages/ReportsPage';
import { LeadsPage } from './pages/LeadsPage';
import { LegalPage } from './pages/LegalPage';
import { RulesPage } from './pages/RulesPage';
import { SignInPage } from './pages/SignInPage';
import { SchedulePage } from './pages/schedule/SchedulePage';
import { StaffPage } from './pages/StaffPage';
import { TodayPage } from './pages/TodayPage';
import { TournamentPage } from './pages/TournamentPage';
import { TournamentsPage } from './pages/TournamentsPage';
import { VenuePage } from './pages/venue/VenuePage';
import { VenuesPage } from './pages/VenuesPage';
import { VenueDetailPage } from './pages/VenueDetailPage';
import { WebsitePage } from './pages/WebsitePage';
import { Styleguide } from './Styleguide';

function VenueRoute() {
  const { staff } = useAuth();
  return <VenuePage canEdit={staff?.role === 'VenueManager'} />;
}

function PricesRoute() {
  const { staff } = useAuth();
  return <PricesPage canEdit={staff?.role === 'VenueManager'} />;
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </I18nProvider>
  );
}

// A data router, so pages can block navigation while they hold unsaved edits (useBlocker).
const router = createBrowserRouter(
  createRoutesFromElements(
          <>
            {import.meta.env.DEV && <Route path="/styleguide" element={<Styleguide />} />}
            <Route path="/sign-in" element={<SignInPage />} />
            <Route element={<RequireStaff />}>
              <Route element={<Shell />}>
                <Route index element={<HomeRedirect />} />
                <Route path="account/password" element={<ChangePasswordPage inShell />} />
                <Route
                  path="overview"
                  element={
                    <RequireRole roles={['PlatformOperator']}>
                      <OverviewPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="accounting"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={FINANCE}>
                      <AccountingPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="team"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={OWNER}>
                      <TeamPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="audit"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={OWNER}>
                      <AuditPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="errors"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={OWNER}>
                      <ErrorsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="categories"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={SUPPORT}>
                      <CategoriesPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="venues"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={SUPPORT}>
                      <VenuesPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="venues/:id"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={SUPPORT}>
                      <VenueDetailPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="all-customers"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={SUPPORT}>
                      <AllCustomersPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="all-customers/:id"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={SUPPORT}>
                      <CustomerDetailPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="app-content"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={CONTENT}>
                      <AppContentPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="website"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={CONTENT}>
                      <WebsitePage />
                    </RequireRole>
                  }
                />
                <Route
                  path="rules"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={FINANCE}>
                      <RulesPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="leads"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={SUPPORT}>
                      <LeadsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="legal"
                  element={
                    <RequireRole roles={['PlatformOperator']} ops={CONTENT}>
                      <LegalPage />
                    </RequireRole>
                  }
                />
                {(
                  [
                    ['today', <TodayPage key="today" />],
                    ['desk', <DeskPage key="desk" />],
                    ['schedule', <SchedulePage key="schedule" />],
                    ['bookings', <BookingsPage key="bookings" />],
                    ['customers', <CustomersPage key="customers" />],
                    ['tournaments', <TournamentsPage key="tournaments" />],
                    ['tournaments/:id', <TournamentPage key="tournament" />],
                  ] as const
                ).map(([path, page]) => (
                  <Route
                    key={path}
                    path={path}
                    element={<RequireRole roles={['VenueManager', 'DeskStaff']}>{page}</RequireRole>}
                  />
                ))}
                <Route
                  path="venue"
                  element={
                    <RequireRole roles={['VenueManager', 'DeskStaff']}>
                      <VenueRoute />
                    </RequireRole>
                  }
                />
                <Route
                  path="prices"
                  element={
                    <RequireRole roles={['VenueManager', 'DeskStaff']}>
                      <PricesRoute />
                    </RequireRole>
                  }
                />
                <Route
                  path="reports"
                  element={
                    <RequireRole roles={['VenueManager']}>
                      <ReportsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="staff"
                  element={
                    <RequireRole roles={['VenueManager']}>
                      <StaffPage />
                    </RequireRole>
                  }
                />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </>,
  ),
);
