import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { IS_NATIVE_APP, cleanServerUrl, getSavedServerUrl, saveServerUrl } from '../config';
import { testServerConnection } from '../api';

function ServerSettings() {
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [savedUrl, setSavedUrl] = useState(getSavedServerUrl());
  const [address, setAddress] = useState(getSavedServerUrl());
  const [status, setStatus] = useState({ type: '', text: '' });
  const [testing, setTesting] = useState(false);

  // Only shown in the Android app.
  // In the browser it stays hidden. For testing, open /login?settings=1
  // (the browser ignores the saved address, so localhost login can never break).
  const showForTesting = new URLSearchParams(location.search).get('settings') === '1';
  if (!IS_NATIVE_APP && !showForTesting) {
    return null;
  }

  const invalidMessage = 'Please enter a valid address, for example http://192.168.43.7:5000';

  const handleSave = () => {
    const url = cleanServerUrl(address);
    if (!url) {
      setStatus({ type: 'error', text: invalidMessage });
      return;
    }
    saveServerUrl(url);
    setSavedUrl(url);
    setAddress(url);
    setStatus({ type: 'ok', text: 'Address saved' });
  };

  const handleTest = async () => {
    const url = cleanServerUrl(address);
    if (!url) {
      setStatus({ type: 'error', text: invalidMessage });
      return;
    }

    setTesting(true);
    setStatus({ type: '', text: '' });

    const result = await testServerConnection(url);
    setTesting(false);

    if (result.ok) {
      // A working address is saved automatically
      saveServerUrl(url);
      setSavedUrl(url);
      setAddress(url);
      setStatus({ type: 'ok', text: 'Connected' });
    } else if (result.reason === 'server') {
      setStatus({ type: 'error', text: 'Server found, but its database is not connected' });
    } else {
      setStatus({ type: 'error', text: 'Cannot reach server' });
    }
  };

  return (
    <div className="server-settings">
      {IS_NATIVE_APP && !savedUrl && (
        <p className="server-hint">
          First time? Open Server Settings and enter your server address.
        </p>
      )}

      <button type="button" className="server-link" onClick={() => setOpen((prev) => !prev)}>
        Server Settings
      </button>

      {open && (
        <div className="server-box">
          <label htmlFor="serverAddress">Server address</label>

          <div className="server-row">
            <input
              id="serverAddress"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="http://192.168.43.7:5000"
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                setStatus({ type: '', text: '' });
              }}
            />
            <button
              type="button"
              className="btn btn-inline btn-compact btn-secondary"
              onClick={handleTest}
              disabled={testing}
            >
              {testing ? 'Testing...' : 'Test Connection'}
            </button>
          </div>

          <div className="server-actions">
            <button type="button" className="btn btn-inline btn-compact" onClick={handleSave}>
              Save
            </button>
            {status.text && (
              <span
                className={
                  status.type === 'ok'
                    ? 'server-status server-status-ok'
                    : 'server-status server-status-error'
                }
              >
                {status.text}
              </span>
            )}
          </div>

          <p className="server-hint">
            Use your laptop&apos;s address on the hotspot network and keep port 5000. The address
            is saved on this device.
          </p>
        </div>
      )}
    </div>
  );
}

export default ServerSettings;