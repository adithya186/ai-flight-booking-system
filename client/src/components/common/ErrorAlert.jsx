import { AlertCircle } from 'lucide-react';

export function ErrorAlert({ message }) {
  if (!message) return null;

  return (
    <div className="alert alert-error" role="alert">
      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div>{message}</div>
    </div>
  );
}
