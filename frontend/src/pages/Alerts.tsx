import { SnapshotPayload } from '../ws/types';
import { AlertTriangle, Info } from 'lucide-react';

export const Alerts = ({ data }: { data: SnapshotPayload }) => {
  return (
    <div className="space-y-4">
      {data.alerts.length === 0 ? (
        <div className="text-center text-gray-500 py-12">No alerts triggered yet</div>
      ) : (
        data.alerts.map((alert, i) => (
          <div key={i} className="bg-gray-800 border border-gray-700 rounded-lg p-4 flex items-start gap-4">
            <div className={`mt-1 ${alert.severity === 'warning' ? 'text-yellow-500' : 'text-blue-500'}`}>
              {alert.severity === 'warning' ? <AlertTriangle size={20} /> : <Info size={20} />}
            </div>
            <div className="flex-1">
              <div className="flex justify-between items-start">
                <h4 className="font-medium text-gray-200">{alert.message}</h4>
                <span className="text-xs text-gray-500">{new Date(alert.timestamp).toLocaleTimeString()}</span>
              </div>
              <p className="text-sm text-gray-400 mt-1">Rule: {alert.rule_name}</p>
              <div className="mt-2 text-xs bg-gray-900 p-2 rounded font-mono text-gray-300">
                {JSON.stringify(alert.details, null, 2)}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
};
