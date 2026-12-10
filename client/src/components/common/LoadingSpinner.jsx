export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--muted)' }}>
      <div
        style={{
          width: 30,
          height: 30,
          border: '3px solid var(--border)',
          borderTopColor: 'var(--primary)',
          borderRadius: '50%',
          margin: '0 auto 12px',
          animation: 'spin 0.8s linear infinite',
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <div style={{ fontSize: '0.92rem', fontWeight: 500 }}>{label}</div>
    </div>
  );
}
