import { useEffect, useState } from 'react';
import { api } from './api';

export default function ScanReport({ scanId, onClose }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadReport = async () => {
      try {
        const data = await api(`/scans/${scanId}`);
        setReport(data);
      } catch (err) {
        if (err.status === 401) return onClose();
        if (err.status === 404) setError('Scan not found or access denied.');
        else setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadReport();
  }, [scanId]);

  const severityColor = (severity) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low': return 'bg-blue-100 text-blue-800 border-blue-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg shadow-xl p-8">
          <p className="text-gray-600">Loading report...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-md">
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm mb-4">
            {error}
          </div>
          <button
            onClick={onClose}
            className="w-full bg-gray-200 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-300"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const { scan, findings } = report;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-xl font-bold text-gray-800">Scan Report</h2>
              <p className="text-sm text-gray-600">Scan #{scan.id}</p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-2xl"
            >
              ×
            </button>
          </div>

          {/* Scan summary */}
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-gray-500">Status</p>
                <p className="font-semibold text-gray-800">{scan.status}</p>
              </div>
              <div>
                <p className="text-gray-500">Packages scanned</p>
                <p className="font-semibold text-gray-800">{scan.package_count}</p>
              </div>
              <div>
                <p className="text-gray-500">Findings</p>
                <p className="font-semibold text-gray-800">{findings.length}</p>
              </div>
              <div>
                <p className="text-gray-500">Completed</p>
                <p className="font-semibold text-gray-800">
                  {scan.completed_at ? new Date(scan.completed_at).toLocaleString() : 'N/A'}
                </p>
              </div>
            </div>
          </div>

          {/* Findings */}
          <h3 className="text-lg font-semibold text-gray-800 mb-3">
            Vulnerable Packages
          </h3>

          {findings.length === 0 ? (
            <div className="bg-green-50 border border-green-200 rounded-md p-4">
              <p className="text-green-800 font-semibold">
                ✓ No vulnerabilities found
              </p>
              <p className="text-sm text-green-700 mt-1">
                All scanned packages are clean.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-gray-700">Package</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-700">Version</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-700">Severity</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-700">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {findings.map((f, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="px-3 py-2 font-mono text-xs">{f.package_name}</td>
                      <td className="px-3 py-2 font-mono text-xs">{f.version}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-block px-2 py-1 rounded text-xs font-semibold border ${severityColor(f.severity)}`}>
                          {f.severity}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-gray-600 text-xs">{f.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <button
              onClick={onClose}
              className="bg-gray-200 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-300"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}