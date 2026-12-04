import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './login.js';
import { AppShell, homeFor } from './AppShell.js';
import { useSession } from './session.js';
import { ApplicationsPage, COLUMNS, QueuePage } from './pages/ApplicationsPage.js';
import { ApplicationDetailPage } from './pages/ApplicationDetailPage.js';
import { ReferralsPage } from './pages/ReferralsPage.js';
import { ReceiptRegisterPage } from './pages/ReceiptRegisterPage.js';
import { SeatsPage } from './pages/SeatsPage.js';
import { AttendancePage } from './pages/AttendancePage.js';
import { AccountPage, AuditPage, SponsorsPage, StaffPage } from './pages/AdminPages.js';

const Home = () => {
  const { can } = useSession();
  return <Navigate to={homeFor(can)} replace />;
};

/**
 * Intranet route tree. It contains no student route: the public application
 * form does not exist in this bundle at all. The server still decides what each
 * role may see; these routes only decide what is shown.
 */
export const App = () => (
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<AppShell />}>
      <Route path="/" element={<Home />} />
      <Route path="/dashboard" element={<Home />} />
      <Route path="/applications" element={<ApplicationsPage />} />
      <Route path="/applications/:id" element={<ApplicationDetailPage />} />
      <Route
        path="/committee"
        element={
          <QueuePage
            title="Committee reviews"
            description="Applications waiting for your review. Open one to read the full record and documents, then record your score and recommendation."
            statuses={['COMMITTEE_REVIEW']}
            columns={[COLUMNS.number, COLUMNS.candidate, COLUMNS.level, COLUMNS.topic, COLUMNS.cgpa, COLUMNS.directorate, COLUMNS.score]}
            empty="Nothing is waiting for committee review."
          />
        }
      />
      <Route
        path="/decisions"
        element={
          <QueuePage
            title="Director decisions"
            description="Applications the committee has recommended. Open one to approve it with a reporting date, or to reject it."
            statuses={['DIRECTOR_DECISION']}
            columns={[COLUMNS.number, COLUMNS.candidate, COLUMNS.level, COLUMNS.topic, COLUMNS.directorate, COLUMNS.score]}
            empty="Nothing is waiting for a decision."
          />
        }
      />
      <Route
        path="/reporting"
        element={
          <QueuePage
            title="Reporting desk"
            description="Students who have accepted their offer. Check the police clearance, photo ID and countersigned undertaking, then issue the security pass."
            statuses={['ACCEPTED', 'DOCUMENT_VERIFIED']}
            columns={[COLUMNS.number, COLUMNS.candidate, COLUMNS.level, COLUMNS.directorate, COLUMNS.status]}
            empty="No students are due to report."
          />
        }
      />
      <Route
        path="/trainees"
        element={
          <QueuePage
            title="My trainees"
            description="Trainees you guide. Open one to record monthly attendance or give clearance at the end of training."
            statuses={['IN_TRAINING', 'COMPLETED', 'CERTIFICATE_ISSUED']}
            columns={[COLUMNS.number, COLUMNS.candidate, COLUMNS.level, COLUMNS.topic, COLUMNS.status]}
            empty="You have no trainees at the moment."
          />
        }
      />
      <Route path="/referrals" element={<ReferralsPage />} />
      <Route path="/receipts" element={<ReceiptRegisterPage />} />
      <Route path="/seats" element={<SeatsPage />} />
      <Route path="/attendance" element={<AttendancePage />} />
      <Route path="/audit" element={<AuditPage />} />
      <Route path="/staff" element={<StaffPage />} />
      <Route path="/sponsors" element={<SponsorsPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="*" element={<Home />} />
    </Route>
  </Routes>
);
