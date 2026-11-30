import { useState, useRef } from 'react';
import { api } from './api';

export default function ScanModal({ projectId, onClose, onScanComplete }) {
  const [file, setFile] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      setFile(selected);
      setError('');
      setResult(null);
    }
  };

  const handleScan = async () => {
    if (!file) return;

    setScanning(true);
    setError('');
    setResult(null);

    try {
      // Read the file as JSON
      const text = await file.text();
      const lockData = JSON.parse(text);

      // Call the scan endpoint
      const scanResult = await api(`/projects/${projectId}/scans`, {
        method: 'POST',
        body: lockData,
      });

      setResult(scanResult);
      onScanComplete(); // Refresh usage meter in parent
    } catch (err) {
      if (err.status === 400 && err.data?.error === 'INVALID_LOCK_FILE') {
        setError('Invalid package-lock.json file. Please upload a valid lock file.');
      } else if (err.status === 429) {
        setError(
          `Monthly scan limit reached. You have used ${err.data.used} out of ${err.data.limit} scans. ` +
          `Upgrade to the Pro plan for more scans.`
        );
      } else {
        setError(err.message || 'Scan failed. Please try again.');
      }
    } finally {
      setScanning(false);
    }
  };

  const severityColor = (severity) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low': return 'bg-blue-100 text-blue-800 border-blue-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-800">Scan Project</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-2xl"
            >
              ×
            </button>
          </div>

          {!result ? (
            <>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Upload package-lock.json
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {file && (
                  <p className="mt-2 text-xs text-gray-600">
                    Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm mb-4">
                  {error}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={handleScan}
                  disabled={!file || scanning}
                  className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
                >
                  {scanning ? 'Scanning...' : 'Start Scan'}
                </button>
                <button
                  onClick={onClose}
                  className="bg-gray-200 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Scan summary */}
              <div className="bg-green-50 border border-green-200 rounded-md p-4 mb-4">
                <p className="text-green-800 font-semibold">
                  ✓ Scan completed successfully
                </p>
                <p className="text-sm text-green-700 mt-1">
                  Scanned {result.packages_scanned} packages · Found {result.risky_packages} risky packages
                </p>
              </div>

              {/* Findings table */}
              {result.findings.length > 0 ? (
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
                      {result.findings.map((f, idx) => (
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
              ) : (
                <p className="text-gray-600 text-sm">
                  No risky packages found. Your dependencies look clean!
                </p>
              )}

              <div className="mt-4 flex gap-2">
                <button
                  onClick={onClose}
                  className="flex-1 bg-gray-200 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-300"
                >
                  Close
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}