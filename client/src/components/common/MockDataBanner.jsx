import { AlertTriangle } from 'lucide-react';

export function MockDataBanner({ meta }) {
  if (!meta?.isMock) return null;

  return (
    <div className="alert alert-warning" role="status">
      <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <strong>Development Mock Flight Data Active:</strong> Results below are clearly labeled
        development fixtures (<code>USE_MOCK_FLIGHTS=true</code>) because live Amadeus API
        credentials are not configured.
      </div>
    </div>
  );
}
