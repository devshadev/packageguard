import { useEffect, useState } from 'react';
import { api } from './api';
import ScanModal from './ScanModal';
import ScanHistory from './ScanHistory';
import ScanReport from './ScanReport';

export default function Dashboard({ onLogout }) {
  const [me, setMe] = useState(null);
  const [usage, setUsage] = useState(null);
  const [projects, setProjects] = useState([]);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  
  // Modal states
  const [scanModalProjectId, setScanModalProjectId] = useState(null);
  const [historyModalProjectId, setHistoryModalProjectId] = useState(null);
  const [reportModalScanId, setReportModalScanId] = useState(null);

  const loadAll = async () => {
    setError('');
    try {
      const [meData, usageData, projectData] = await Promise.all([
        api('/me'),
        api('/usage'),
        api('/projects'),
      ]);
      setMe(meData);
      setUsage(usageData);
      setProjects(projectData);
    } catch (err) {
      if (err.status === 401) return onLogout();
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const createProject = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setError('');
    try {
      await api('/projects', { method: 'POST', body: { name: newName.trim() } });
      setNewName('');
      setProjects(await api('/projects'));
    } catch (err) {
      if (err.status === 401) return onLogout();
      setError(err.message);
    }
  };

  const handleScanComplete = async () => {
    const usageData = await api('/usage');
    setUsage(usageData);
  };

  if (loading) {
    return <div className="p-8 text-gray-600">Loading dashboard...</div>;
  }

  const pct = usage ? Math.min(100, (usage.used / usage.limit) * 100) : 0;
  const exhausted = usage && usage.remaining === 0;
  const historyProject = projects.find(p => p.id === historyModalProjectId);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-800">PackageGuard</h1>
            <p className="text-xs text-gray-500">Dependency threat scanner</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium text-gray-800">
                {me?.organization?.name}
              </p>
              <p className="text-xs text-gray-500">
                Tenant #{me?.organization?.id} ·{' '}
                <span className="font-semibold">{me?.organization?.plan}</span>
              </p>
            </div>
            <button
              onClick={onLogout}
              className="bg-gray-200 text-gray-700 px-3 py-2 rounded-md text-sm hover:bg-gray-300"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
            {error}
          </div>
        )}

        {/* Usage card */}
        <section className="bg-white rounded-lg shadow p-6">
          <div className="flex justify-between items-baseline mb-2">
            <h2 className="text-lg font-semibold text-gray-800">
              Monthly scan usage
            </h2>
            <span className="text-sm text-gray-500">{usage?.month}</span>
          </div>

          <p className="text-3xl font-bold text-gray-800">
            {usage?.used}
            <span className="text-lg font-normal text-gray-500">
              {' '}/ {usage?.limit} scans
            </span>
          </p>

          <div className="w-full bg-gray-200 rounded-full h-3 mt-3">
            <div
              className={`h-3 rounded-full ${exhausted ? 'bg-red-500' : 'bg-blue-600'}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <p className={`mt-2 text-sm ${exhausted ? 'text-red-600' : 'text-gray-600'}`}>
            {exhausted
              ? 'Allowance exhausted — further scans are rejected with HTTP 429.'
              : `${usage?.remaining} scans remaining this month.`}
          </p>
        </section>

        {/* Projects card */}
        <section className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">
            Your projects
          </h2>

          <form onSubmit={createProject} className="flex gap-2 mb-4">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New project name"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
            >
              Add project
            </button>
          </form>

          {projects.length === 0 ? (
            <p className="text-gray-500 text-sm">
              No projects yet. Create one above.
            </p>
          ) : (
            <ul className="divide-y divide-gray-200">
              {projects.map((p) => (
                <li key={p.id} className="py-3 flex justify-between items-center">
                  <div>
                    <p className="font-medium text-gray-800">{p.name}</p>
                    <p className="text-xs text-gray-500">
                      Project #{p.id} · org_id {p.org_id}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">
                      {new Date(p.created_at).toLocaleDateString()}
                    </span>
                    <button
                      onClick={() => setHistoryModalProjectId(p.id)}
                      className="bg-gray-600 text-white px-3 py-1 rounded-md text-sm hover:bg-gray-700"
                    >
                      History
                    </button>
                    <button
                      onClick={() => setScanModalProjectId(p.id)}
                      className="bg-green-600 text-white px-3 py-1 rounded-md text-sm hover:bg-green-700"
                    >
                      Scan
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-xs text-gray-400">
            Only projects belonging to your organisation are returned — the
            server filters by the org_id inside your signed token.
          </p>
        </section>
      </main>

      {/* Modals */}
      {scanModalProjectId && (
        <ScanModal
          projectId={scanModalProjectId}
          onClose={() => setScanModalProjectId(null)}
          onScanComplete={handleScanComplete}
        />
      )}

      {historyModalProjectId && historyProject && (
        <ScanHistory
          projectId={historyModalProjectId}
          projectName={historyProject.name}
          onClose={() => setHistoryModalProjectId(null)}
          onViewReport={(scanId) => {
            setHistoryModalProjectId(null);
            setReportModalScanId(scanId);
          }}
        />
      )}

      {reportModalScanId && (
        <ScanReport
          scanId={reportModalScanId}
          onClose={() => setReportModalScanId(null)}
        />
      )}
    </div>
  );
}