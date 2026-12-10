import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/http';
import { ErrorAlert } from '../components/common/ErrorAlert';

export function PreferencesPage() {
  const { user, updatePreferences } = useAuth();
  const [prefs, setPrefs] = useState({
    cabinClass: 'ECONOMY',
    preferDirect: false,
    maxStops: 2,
    preferredTimeOfDay: 'ANY',
    priceSensitivity: 3,
    comfortPriority: 3,
    baggagePriority: 3,
    flexibilityPriority: 3,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (user?.preferences) {
      setPrefs((prev) => ({ ...prev, ...user.preferences }));
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      await updatePreferences(prefs);
      setSavedMsg('Travel preferences saved! Future AI recommendations will use these weights.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const renderSlider = (key, label) => (
    <div className="field">
      <label htmlFor={`pref-${key}`}>
        {label}: <strong>{prefs[key]}/5</strong>
      </label>
      <input
        id={`pref-${key}`}
        type="range"
        min={1}
        max={5}
        value={prefs[key]}
        onChange={(e) => setPrefs((p) => ({ ...p, [key]: Number(e.target.value) }))}
      />
    </div>
  );

  return (
    <div className="container" style={{ maxWidth: 720, paddingTop: 28, paddingBottom: 48 }}>
      <div className="card">
        <h1 style={{ margin: '0 0 6px', fontSize: '1.4rem' }}>Personalized AI Travel Preferences</h1>
        <p style={{ margin: '0 0 18px', color: 'var(--muted)', fontSize: '0.9rem' }}>
          Tune how the deterministic scoring engine weights cost, comfort, baggage, and flexibility
          for your flights.
        </p>

        <ErrorAlert message={error} />
        {savedMsg && <div className="alert alert-success">{savedMsg}</div>}

        <form onSubmit={handleSave} style={{ display: 'grid', gap: 16 }}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pref-cabin">Default Cabin</label>
              <select
                id="pref-cabin"
                className="select"
                value={prefs.cabinClass}
                onChange={(e) => setPrefs((p) => ({ ...p, cabinClass: e.target.value }))}
              >
                <option value="ECONOMY">Economy</option>
                <option value="PREMIUM_ECONOMY">Premium Economy</option>
                <option value="BUSINESS">Business</option>
                <option value="FIRST">First Class</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="pref-time">Preferred Departure Time</label>
              <select
                id="pref-time"
                className="select"
                value={prefs.preferredTimeOfDay}
                onChange={(e) => setPrefs((p) => ({ ...p, preferredTimeOfDay: e.target.value }))}
              >
                <option value="ANY">Any Daytime</option>
                <option value="MORNING">Morning (06:00–12:00)</option>
                <option value="AFTERNOON">Afternoon (12:00–17:00)</option>
                <option value="EVENING">Evening (17:00–22:00)</option>
                <option value="RED_EYE">Overnight / Red-Eye</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="pref-stops">Max Stops</label>
              <select
                id="pref-stops"
                className="select"
                value={prefs.maxStops}
                onChange={(e) => setPrefs((p) => ({ ...p, maxStops: Number(e.target.value) }))}
              >
                <option value={0}>0 (Non-stop only)</option>
                <option value={1}>Up to 1 stop</option>
                <option value={2}>Up to 2 stops</option>
              </select>
            </div>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.92rem' }}>
            <input
              type="checkbox"
              checked={prefs.preferDirect}
              onChange={(e) => setPrefs((p) => ({ ...p, preferDirect: e.target.checked }))}
            />
            Strongly prefer non-stop flights
          </label>

          <div className="form-grid">
            {renderSlider('priceSensitivity', 'Price Sensitivity')}
            {renderSlider('comfortPriority', 'Comfort & Speed Priority')}
            {renderSlider('baggagePriority', 'Checked Baggage Priority')}
            {renderSlider('flexibilityPriority', 'Refund/Change Flexibility')}
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
