import { getStoredUser } from '../api';
import Navbar from '../components/Navbar';

function Dashboard() {
  const user = getStoredUser();

  return (
    <>
      <Navbar />
      <main className="page-container">
        <div className="dashboard-card">
          <h1>Welcome, {user?.name}</h1>
          <p>You are logged in as {user?.email}</p>
        </div>
      </main>
    </>
  );
}

export default Dashboard;