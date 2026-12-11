import React, { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';
import { apiRequest } from './api';

const WASTE_FIELDS = [
  {
    name: 'plasticbottles',
    label: 'Plastic bottles',
    options: ['Above 5 Bottles', 'Above 10 Bottles', 'Above 20 Bottles', 'Above 30 Bottles', 'Above 50 Bottles'],
  },
  {
    name: 'plasticwrapper',
    label: 'Plastic wrappers / single-use bags',
    options: ['Above 10 Plastic Wrapper/Bag', 'Above 25 Plastic Wrapper/Bag', 'Above 50 Plastic Wrapper/Bag', 'Above 100 Plastic Wrapper/Bag'],
  },
  {
    name: 'glassbottles',
    label: 'Glass bottles / glass waste',
    options: ['Above 5 Bottles', 'Above 10 Bottles', 'Above 20 Bottles', 'Above 30 Bottles', 'Above 50 Bottles'],
  },
  {
    name: 'metalcans',
    label: 'Metal cans / metal waste',
    options: ['Above 5 cans', 'Above 10 cans', 'Above 20 cans', 'Above 30 cans'],
  },
  {
    name: 'paperbox',
    label: 'Paper / paper boxes',
    options: ['Above 2 Kilogram', 'Above 5 Kilogram', 'Above 10 Kilogram', 'Above 15 Kilogram'],
  },
  {
    name: 'otherthermocolplasticwaste',
    label: 'Other dry waste (thermocol / plastic)',
    options: ['Less', 'Medium', 'More'],
  },
];

const emptyWaste = () =>
  WASTE_FIELDS.reduce((values, field) => ({ ...values, [field.name]: '0' }), {});

const mapPickupToForm = pickup => ({
  plasticbottles: pickup.PLASTIC_BOTTLE || '0',
  plasticwrapper: pickup.PLASTIC_WRAPPER || '0',
  glassbottles: pickup.GLASS_BOTTLE || '0',
  metalcans: pickup.METAL_CANS || '0',
  paperbox: pickup.PAPER_WASTE || '0',
  otherthermocolplasticwaste: pickup.OTHER_WASTE || '0',
  address: pickup.DONOR_ADDRESS || '',
  ziporpin: pickup.DONOR_PIN_OR_ZIP || '',
  phone: pickup.DONOR_PHONE_NO || '',
});

const displayName = session => session?.user?.FULLNAME || 'there';
const formatAccountNumber = account =>
  account == null ? '' : String(account).padStart(6, '0');

function Button({ children, variant = 'primary', className = '', ...props }) {
  return (
    <button className={`button button-${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}

function Field({ label, error, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
      {error && <span className="field-error" role="alert">{error}</span>}
    </label>
  );
}

function LocationPicker({
  token,
  initialCountry = '',
  initialState = '',
  initialCity = '',
  onChange,
}) {
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const [countryCode, setCountryCode] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [cityId, setCityId] = useState('');
  const [error, setError] = useState('');
  const initialLocationRef = useRef({
    country: initialCountry,
    state: initialState,
    city: initialCity,
  });

  const notify = useCallback(
    (country, state, city) => onChange({ country, state, city }),
    [onChange],
  );

  useEffect(() => {
    let active = true;
    const loadLocations = async () => {
      try {
        const countryList = await apiRequest('/locations/countries', { token });
        if (!active) return;
        setCountries(countryList);
        const { country: preferredCountry, state: preferredState, city: preferredCity } =
          initialLocationRef.current;
        const country = countryList.find(
          item => item.name.toLowerCase() === preferredCountry?.toLowerCase(),
        );
        if (!country) return;
        setCountryCode(country.iso2);

        const stateList = await apiRequest(
          `/locations/countries/${encodeURIComponent(country.iso2)}/states`,
          { token },
        );
        if (!active) return;
        setStates(stateList);
        const state = stateList.find(
          item => item.name.toLowerCase() === preferredState?.toLowerCase(),
        );
        if (!state) return;
        setStateCode(state.iso2);

        const cityList = await apiRequest(
          `/locations/countries/${encodeURIComponent(country.iso2)}/states/${encodeURIComponent(state.iso2)}/cities`,
          { token },
        );
        if (!active) return;
        setCities(cityList);
        const city = cityList.find(
          item => item.name.toLowerCase() === preferredCity?.toLowerCase(),
        );
        if (city) {
          setCityId(String(city.id));
          notify(country.name, state.name, city.name);
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      }
    };
    loadLocations();
    return () => {
      active = false;
    };
  }, [token, notify]);

  const selectCountry = async event => {
    const selected = countries.find(item => item.iso2 === event.target.value);
    setCountryCode(selected?.iso2 || '');
    setStateCode('');
    setCityId('');
    setStates([]);
    setCities([]);
    notify(selected?.name || '', '', '');
    if (!selected) return;
    try {
      const stateList = await apiRequest(
        `/locations/countries/${encodeURIComponent(selected.iso2)}/states`,
        { token },
      );
      setStates(stateList);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const selectState = async event => {
    const selected = states.find(item => item.iso2 === event.target.value);
    setStateCode(selected?.iso2 || '');
    setCityId('');
    setCities([]);
    const country = countries.find(item => item.iso2 === countryCode);
    notify(country?.name || '', selected?.name || '', '');
    if (!selected || !country) return;
    try {
      const cityList = await apiRequest(
        `/locations/countries/${encodeURIComponent(country.iso2)}/states/${encodeURIComponent(selected.iso2)}/cities`,
        { token },
      );
      setCities(cityList);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const selectCity = event => {
    const selected = cities.find(item => String(item.id) === event.target.value);
    setCityId(selected ? String(selected.id) : '');
    const country = countries.find(item => item.iso2 === countryCode);
    const state = states.find(item => item.iso2 === stateCode);
    notify(country?.name || '', state?.name || '', selected?.name || '');
  };

  return (
    <div className="location-grid">
      <label className="field">
        <span>Country</span>
        <select value={countryCode} onChange={selectCountry}>
          <option value="">Select country</option>
          {countries.map(item => (
            <option key={item.iso2} value={item.iso2}>{item.name}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>State / province</span>
        <select value={stateCode} onChange={selectState} disabled={!countryCode}>
          <option value="">Select state</option>
          {states.map(item => (
            <option key={item.iso2} value={item.iso2}>{item.name}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>City</span>
        <select value={cityId} onChange={selectCity} disabled={!stateCode}>
          <option value="">Select city</option>
          {cities.map(item => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      </label>
      {error && <p className="field-error location-error" role="alert">{error}</p>}
    </div>
  );
}

function PickupForm({
  token,
  initialPickup,
  defaultPickup,
  defaultPhone,
  onSubmit,
  busy,
  onCancel,
}) {
  const [values, setValues] = useState(
    initialPickup
      ? mapPickupToForm(initialPickup)
      : {
          ...emptyWaste(),
          address: defaultPickup?.DONOR_ADDRESS || '',
          ziporpin: defaultPickup?.DONOR_PIN_OR_ZIP || '',
          phone: defaultPickup?.DONOR_PHONE_NO || defaultPhone || '',
        },
  );
  const pickupLocation = initialPickup || defaultPickup;
  const [location, setLocation] = useState({
    country: pickupLocation?.DONOR_COUNTRY || '',
    state: pickupLocation?.DONOR_STATE || '',
    city: pickupLocation?.DONOR_CITY || '',
  });
  const [error, setError] = useState('');

  const change = event =>
    setValues(current => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async event => {
    event.preventDefault();
    if (!location.country || !location.state || !location.city) {
      setError('Select a country, state, and city.');
      return;
    }
    if (!values.address.trim() || !values.ziporpin.trim()) {
      setError('Enter the pickup address and postal code.');
      return;
    }
    if (!/^\d{10}$/.test(values.phone)) {
      setError('Enter a valid 10-digit phone number.');
      return;
    }
    setError('');
    try {
      await onSubmit({ ...values, ...location });
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <section className="panel form-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{initialPickup ? 'UPDATE REQUEST' : 'NEW REQUEST'}</p>
          <h1>{initialPickup ? 'Edit pickup details' : 'Create a pickup'}</h1>
        </div>
      </div>
      <form onSubmit={submit}>
        <h2 className="form-section-title">Dry waste</h2>
        <p className="muted">Choose an estimate for each material. Choose None if you have none.</p>
        <div className="waste-grid">
          {WASTE_FIELDS.map(field => (
            <label className="field" key={field.name}>
              <span>{field.label}</span>
              <select name={field.name} value={values[field.name]} onChange={change}>
                <option value="0">None</option>
                {field.options.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          ))}
        </div>

        <h2 className="form-section-title">Pickup location</h2>
        <p className="muted">Your latest pickup details and account phone are prefilled when available. You can edit them for this request.</p>
        <LocationPicker
          token={token}
          initialCountry={pickupLocation?.DONOR_COUNTRY}
          initialState={pickupLocation?.DONOR_STATE}
          initialCity={pickupLocation?.DONOR_CITY}
          onChange={setLocation}
        />
        <div className="waste-grid address-grid">
          <label className="field field-wide">
            <span>Street address</span>
            <input name="address" value={values.address} onChange={change} maxLength={100} required />
          </label>
          <label className="field">
            <span>Postal / ZIP code</span>
            <input name="ziporpin" value={values.ziporpin} onChange={change} maxLength={10} required />
          </label>
          <label className="field">
            <span>Contact phone (10 digits)</span>
            <input
              name="phone"
              type="tel"
              inputMode="numeric"
              value={values.phone}
              onChange={change}
              maxLength={10}
              pattern="[0-9]{10}"
              required
            />
          </label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : initialPickup ? 'Update request' : 'Submit pickup request'}</Button>
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </section>
  );
}

function AuthForm({ mode, onModeChange, onLogin, onRegister, busy, notice }) {
  const [values, setValues] = useState({
    fullname: '',
    phone: '',
    password: '',
    confirmpassword: '',
    usertype: 'D',
  });
  const [error, setError] = useState('');
  const change = event =>
    setValues(current => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async event => {
    event.preventDefault();
    setError('');
    if (!/^\d{10}$/.test(values.phone)) {
      setError('Enter your 10-digit phone number.');
      return;
    }
    if (mode === 'register') {
      if (values.fullname.trim().length < 2 || values.fullname.trim().length > 30) {
        setError('Enter a name between 2 and 30 characters.');
        return;
      }
      if (values.password.length < 8 || values.password.length > 72) {
        setError('Password must be 8–72 characters.');
        return;
      }
      if (values.password !== values.confirmpassword) {
        setError('Your passwords do not match.');
        return;
      }
      try {
        await onRegister({ ...values, fullname: values.fullname.trim() });
      } catch (requestError) {
        setError(requestError.message);
      }
      return;
    }
    if (values.password.length < 4) {
      setError('Enter your password.');
      return;
    }
    try {
      await onLogin(values);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <section className="auth-card">
      <p className="eyebrow">RECYCLE NOW</p>
      <h1>{mode === 'register' ? 'Create your account' : 'Sign in to RecycleNow'}</h1>
      <p className="muted">
        {mode === 'register'
          ? 'Join your local recycling community as a donor or receiver.'
          : 'Sign in to manage pickups and connect with your community.'}
      </p>
      {(notice || error) && <p className="form-error" role="alert">{error || notice}</p>}
      <form onSubmit={submit}>
        {mode === 'register' && (
          <>
            <Field label="Full name" name="fullname" value={values.fullname} onChange={change} maxLength={30} autoComplete="name" required />
            <label className="field">
              <span>Account type</span>
              <select name="usertype" value={values.usertype} onChange={change}>
                <option value="D">Donor — I have recyclable waste</option>
                <option value="R">Receiver — I collect recyclable waste</option>
              </select>
            </label>
          </>
        )}
        <Field label="Phone number (10 digits)" name="phone" type="tel" inputMode="numeric" value={values.phone} onChange={change} maxLength={10} autoComplete="tel" required />
        <Field label="Password" name="password" type="password" value={values.password} onChange={change} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required />
        {mode === 'register' && (
          <Field label="Confirm password" name="confirmpassword" type="password" value={values.confirmpassword} onChange={change} autoComplete="new-password" required />
        )}
        <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}</Button>
      </form>
      <p className="auth-switch">
        {mode === 'register' ? 'Already registered?' : "Don't have an account?"}{' '}
        <button type="button" className="text-button" onClick={() => { setError(''); onModeChange(mode === 'register' ? 'login' : 'register'); }}>
          {mode === 'register' ? 'Sign in' : 'Register'}
        </button>
      </p>
    </section>
  );
}

function PickupSummary({ pickup, onOpen }) {
  const status = pickup.PICKUP_STATUS || 'OPEN';
  return (
    <button type="button" className="pickup-row" onClick={onOpen}>
      <span className={`status-dot status-${status.toLowerCase()}`} />
      <span className="pickup-row-main">
        <strong>Request #{pickup.PICKUP_REQUEST_NO}</strong>
        <small>Submitted {String(pickup.ADD_TS || '').slice(0, 10) || 'date unavailable'}</small>
      </span>
      <span className={`status-pill status-${status.toLowerCase()}`}>{status}</span>
      <span className="row-arrow" aria-hidden="true">›</span>
    </button>
  );
}

function App() {
  const [session, setSession] = useState(() => {
    try {
      const stored = localStorage.getItem('recyclenow.session');
      return stored ? JSON.parse(stored) : null;
    } catch {
      localStorage.removeItem('recyclenow.session');
      return null;
    }
  });
  const [view, setView] = useState(() => {
    if (localStorage.getItem('recyclenow.session')) {
      return 'dashboard';
    }
    if (localStorage.getItem('recyclenow.introSeen') !== 'true') {
      return 'intro';
    }
    return 'login';
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [selectedPickup, setSelectedPickup] = useState(null);
  const [contactRequests, setContactRequests] = useState([]);
  const [receiverRequests, setReceiverRequests] = useState(null);
  const [receiverLocation, setReceiverLocation] = useState({ country: '', state: '', city: '' });
  const [activeAction, setActiveAction] = useState(null);

  const request = useCallback(async (path, options = {}) => {
    try {
      return await apiRequest(path, { ...options, token: options.token || session?.token });
    } catch (error) {
      if (error.status === 401) {
        localStorage.removeItem('recyclenow.session');
        setSession(null);
        setView('login');
        setNotice('Your session expired. Please sign in again.');
      }
      throw error;
    }
  }, [session]);

  const login = async values => {
    setBusy(true);
    setNotice('');
    try {
      const result = await apiRequest('/login', { method: 'POST', body: values });
      localStorage.setItem('recyclenow.session', JSON.stringify(result));
      localStorage.setItem('recyclenow.introSeen', 'true');
      setSession(result);
      setView('dashboard');
    } finally {
      setBusy(false);
    }
  };

  const register = async values => {
    setBusy(true);
    setNotice('');
    try {
      await apiRequest('/register', { method: 'POST', body: values });
      setNotice('Account created successfully. Sign in to continue.');
      setAuthMode('login');
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('recyclenow.session');
    setSession(null);
    setSelectedPickup(null);
    setView('login');
    setAuthMode('login');
    setNotice('');
  };

  const refreshPickups = async () => {
    const result = await request('/donor/pickups');
    const updated = { ...session, pickupdata: result.pickupdata };
    localStorage.setItem('recyclenow.session', JSON.stringify(updated));
    setSession(updated);
    return result.pickupdata;
  };

  const openHistory = async () => {
    setNotice('');
    setView('history');
    try {
      await refreshPickups();
    } catch (error) {
      setNotice(error.message);
    }
  };

  const createPickup = async values => {
    setBusy(true);
    try {
      const result = await request('/newpickup', { method: 'POST', body: values });
      const updated = { ...session, pickupdata: result.pickupdata };
      localStorage.setItem('recyclenow.session', JSON.stringify(updated));
      setSession(updated);
      setView('created');
    } finally {
      setBusy(false);
    }
  };

  const updatePickup = async values => {
    setBusy(true);
    try {
      const result = await request('/updatepickup', {
        method: 'POST',
        body: { ...values, pickuprequestno: selectedPickup.PICKUP_REQUEST_NO },
      });
      const updated = { ...session, pickupdata: result.pickupdata };
      localStorage.setItem('recyclenow.session', JSON.stringify(updated));
      setSession(updated);
      setSelectedPickup(result.pickupdata.find(
        item => item.PICKUP_REQUEST_NO === selectedPickup.PICKUP_REQUEST_NO,
      ) || selectedPickup);
      setView('details');
    } finally {
      setBusy(false);
    }
  };

  const openDetails = async pickup => {
    setSelectedPickup(pickup);
    setContactRequests([]);
    setView('details');
    setNotice('');
    if (session.usertype === 'D' && ['OPEN', 'CLAIMED', 'COMPLETED'].includes(pickup.PICKUP_STATUS || 'OPEN')) {
      try {
        const result = await request(`/donor/pickups/${pickup.PICKUP_REQUEST_NO}/contact-requests`);
        setContactRequests(result.requests);
      } catch (error) {
        setNotice(error.message);
      }
    }
  };

  const refreshDetails = async () => {
    const pickups = await refreshPickups();
    const current = pickups.find(
      item => item.PICKUP_REQUEST_NO === selectedPickup.PICKUP_REQUEST_NO,
    );
    if (current) setSelectedPickup(current);
    const result = await request(
      `/donor/pickups/${selectedPickup.PICKUP_REQUEST_NO}/contact-requests`,
    );
    setContactRequests(result.requests);
  };

  const contactDecision = async (receiverAccount, decision) => {
    setActiveAction(`${receiverAccount}-${decision}`);
    setNotice('');
    try {
      await request(
        `/donor/pickups/${selectedPickup.PICKUP_REQUEST_NO}/contact-requests/${receiverAccount}`,
        { method: 'POST', body: { decision } },
      );
      await refreshDetails();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setActiveAction(null);
    }
  };

  const cancelPickup = async () => {
    if (!window.confirm('Cancel this pickup request? It will no longer be available to receivers.')) return;
    setActiveAction('cancel');
    setNotice('');
    try {
      await request(`/donor/pickups/${selectedPickup.PICKUP_REQUEST_NO}/cancel`, { method: 'POST' });
      await refreshDetails();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setActiveAction(null);
    }
  };

  const searchReceiverPickups = async event => {
    event.preventDefault();
    if (!receiverLocation.country || !receiverLocation.state || !receiverLocation.city) {
      setNotice('Select a country, state, and city.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const params = new URLSearchParams(receiverLocation);
      const result = await request(`/receiver/pickups?${params.toString()}`);
      setReceiverRequests(result.pickupdata);
      await request('/receiver/location-preference', {
        method: 'PUT',
        body: receiverLocation,
      });
      const updated = {
        ...session,
        user: {
          ...session.user,
          PREFERRED_COUNTRY: receiverLocation.country,
          PREFERRED_STATE: receiverLocation.state,
          PREFERRED_CITY: receiverLocation.city,
        },
      };
      localStorage.setItem('recyclenow.session', JSON.stringify(updated));
      setSession(updated);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  const requestContact = async pickupRequestNo => {
    setActiveAction(pickupRequestNo);
    setNotice('');
    try {
      await request(`/receiver/pickups/${pickupRequestNo}/contact-requests`, { method: 'POST' });
      setReceiverRequests(current => current?.map(item =>
        item.PICKUP_REQUEST_NO === pickupRequestNo
          ? { ...item, CONTACT_REQUEST_STATUS: 'PENDING' }
          : item,
      ));
    } catch (error) {
      setNotice(error.message);
    } finally {
      setActiveAction(null);
    }
  };

  const completePickup = async pickupRequestNo => {
    setActiveAction(pickupRequestNo);
    setNotice('');
    try {
      await request(`/receiver/pickups/${pickupRequestNo}/complete`, { method: 'POST' });
      setReceiverRequests(current => current?.map(item =>
        item.PICKUP_REQUEST_NO === pickupRequestNo
          ? { ...item, PICKUP_STATUS: 'COMPLETED' }
          : item,
      ));
    } catch (error) {
      setNotice(error.message);
    } finally {
      setActiveAction(null);
    }
  };

  const finishIntro = () => {
    localStorage.setItem('recyclenow.introSeen', 'true');
    setView('login');
  };

  if (!session) {
    return (
      <div className="auth-layout">
        <aside className="auth-aside">
          <div className="brand-lockup"><span className="brand-mark">↻</span><span>RecycleNow</span></div>
          <div className="auth-aside-copy">
            <p className="eyebrow">BETTER WASTE. BETTER TOMORROW.</p>
            <h2>Make recycling part of your everyday.</h2>
            <p>Connect households with local recyclers and keep useful dry waste out of landfills.</p>
            <div className="impact-stat"><strong>♻</strong><span>Simple, local, community-powered recycling</span></div>
          </div>
          <span className="aside-decoration" aria-hidden="true">♻</span>
        </aside>
        <main className="auth-main">
          {view === 'intro' ? (
            <section className="intro-card">
              <p className="eyebrow">WELCOME TO RECYCLE NOW</p>
              <h1>Small actions make a cleaner community.</h1>
              <p>Separate dry waste, create a pickup request, and let a local recycler give it a second life. RecycleNow is a free service — no monetary transactions are made through the app.</p>
              <div className="intro-steps">
                <span><b>01</b> Sort dry waste</span>
                <span><b>02</b> Request a pickup</span>
                <span><b>03</b> Connect with a recycler</span>
              </div>
              <Button onClick={finishIntro}>Get started</Button>
              <button type="button" className="text-button intro-skip" onClick={finishIntro}>Skip introduction</button>
            </section>
          ) : (
            <AuthForm
              mode={authMode}
              onModeChange={mode => { setAuthMode(mode); setNotice(''); }}
              onLogin={login}
              onRegister={register}
              busy={busy}
              notice={notice}
            />
          )}
          <p className="auth-footer">RecycleNow · A free community recycling service</p>
        </main>
      </div>
    );
  }

  const pickups = session.pickupdata || [];
  const isDonor = session.usertype === 'D';
  const goDashboard = () => { setNotice(''); setView('dashboard'); };

  return (
    <div className="app-shell">
      <header className="topbar">
        <button type="button" className="brand-lockup brand-button" onClick={goDashboard}>
          <span className="brand-mark">↻</span><span>RecycleNow</span>
        </button>
        <nav className="top-nav" aria-label="Main navigation">
          <button type="button" className={view === 'dashboard' ? 'nav-item active' : 'nav-item'} onClick={goDashboard}>Dashboard</button>
          {isDonor && <button type="button" className={view === 'history' ? 'nav-item active' : 'nav-item'} onClick={openHistory}>Pickup history</button>}
          {!isDonor && <button type="button" className={view === 'receiver' ? 'nav-item active' : 'nav-item'} onClick={() => { setView('receiver'); setNotice(''); }}>Find pickups</button>}
          <button type="button" className={view === 'profile' ? 'nav-item active' : 'nav-item'} onClick={() => { setView('profile'); setNotice(''); }}>Profile</button>
        </nav>
        <div className="top-user"><span className="user-avatar">{displayName(session).charAt(0).toUpperCase()}</span><span className="top-user-name">{displayName(session)}</span><button type="button" className="logout-button" onClick={logout}>Sign out</button></div>
      </header>

      <main className="content">
        {notice && <div className="notice" role="alert">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}>×</button></div>}

        {view === 'dashboard' && (
          <>
            <section className="welcome-banner">
              <div>
                <p className="eyebrow">{isDonor ? 'DONOR DASHBOARD' : 'RECEIVER DASHBOARD'}</p>
                <h1>Welcome, {displayName(session)}.</h1>
                <p>{isDonor ? 'Ready to give your dry waste a new life?' : 'Find nearby requests and help recyclable materials reach the right place.'}</p>
              </div>
              <span className="banner-art" aria-hidden="true">♻</span>
            </section>
            {isDonor ? (
              <div className="dashboard-grid">
                <section className="action-card green-card">
                  <span className="card-icon">＋</span>
                  <p className="eyebrow">HAVE DRY WASTE READY?</p>
                  <h2>Create a pickup request</h2>
                  <p>Tell local recyclers what you have and where to collect it.</p>
                  <Button onClick={() => { setNotice(''); setView('newPickup'); }}>Create a new pickup <span aria-hidden="true">→</span></Button>
                </section>
                <section className="action-card">
                  <span className="card-icon card-icon-blue">▤</span>
                  <p className="eyebrow">YOUR ACTIVITY</p>
                  <h2>Pickup history</h2>
                  <p>{pickups.length ? `${pickups.length} recent request${pickups.length === 1 ? '' : 's'} on your account.` : 'Your submitted requests will appear here.'}</p>
                  <Button variant="secondary" onClick={openHistory}>View pickup history <span aria-hidden="true">→</span></Button>
                </section>
              </div>
            ) : (
              <section className="action-card receiver-card">
                <span className="card-icon card-icon-blue">⌕</span>
                <p className="eyebrow">COLLECT RECYCLABLES</p>
                <h2>Pickup requests in your area</h2>
                <p>Search by country, state, and city. Request contact with a donor before visiting an address.</p>
                <Button onClick={() => { setView('receiver'); setNotice(''); }}>Find local pickups <span aria-hidden="true">→</span></Button>
              </section>
            )}
          </>
        )}

        {view === 'newPickup' && (
          <PickupForm
            token={session.token}
            defaultPickup={pickups[0]}
            defaultPhone={session.user?.PHONE_NO}
            busy={busy}
            onCancel={goDashboard}
            onSubmit={createPickup}
          />
        )}

        {view === 'editPickup' && selectedPickup && (
          <PickupForm
            key={selectedPickup.PICKUP_REQUEST_NO}
            token={session.token}
            initialPickup={selectedPickup}
            busy={busy}
            onCancel={() => setView('details')}
            onSubmit={updatePickup}
          />
        )}

        {view === 'created' && (
          <section className="panel success-panel">
            <span className="success-icon">✓</span>
            <p className="eyebrow">REQUEST SUBMITTED</p>
            <h1>Your pickup request is ready.</h1>
            <p>View your pickup history to check its status and manage contact requests from recyclers.</p>
            <div className="form-actions">
              <Button onClick={openHistory}>View pickup history</Button>
              <Button variant="secondary" onClick={goDashboard}>Back to dashboard</Button>
            </div>
          </section>
        )}

        {view === 'history' && (
          <section className="panel">
            <div className="panel-heading">
              <div><p className="eyebrow">YOUR REQUESTS</p><h1>Pickup history</h1></div>
              <Button variant="secondary" onClick={openHistory}>Refresh</Button>
            </div>
            {pickups.length ? (
              <div className="pickup-list">
                {pickups.map(pickup => (
                  <PickupSummary key={pickup.PICKUP_REQUEST_NO} pickup={pickup} onOpen={() => openDetails(pickup)} />
                ))}
              </div>
            ) : (
              <div className="empty-state"><span>▤</span><h2>No pickup requests yet</h2><p>Create a request when you have dry waste ready for collection.</p><Button onClick={() => setView('newPickup')}>Create a pickup</Button></div>
            )}
          </section>
        )}

        {view === 'details' && selectedPickup && (
          <section className="panel">
            <div className="panel-heading">
              <div><p className="eyebrow">PICKUP REQUEST</p><h1>Request #{selectedPickup.PICKUP_REQUEST_NO}</h1></div>
              <span className={`status-pill status-${(selectedPickup.PICKUP_STATUS || 'OPEN').toLowerCase()}`}>{selectedPickup.PICKUP_STATUS || 'OPEN'}</span>
            </div>
            <div className="details-grid">
              <div className="detail-block"><h2>Request status</h2><p>{selectedPickup.PICKUP_STATUS || 'OPEN'}</p><p>Submitted: {String(selectedPickup.ADD_TS || '').replace('T', ' ').slice(0, 19) || 'Unavailable'}</p></div>
              <div className="detail-block"><h2>Pickup location</h2><p>{selectedPickup.DONOR_ADDRESS}</p><p>{selectedPickup.DONOR_CITY}, {selectedPickup.DONOR_STATE}, {selectedPickup.DONOR_COUNTRY}</p><p>{selectedPickup.DONOR_PIN_OR_ZIP}</p><p>Contact: {selectedPickup.DONOR_PHONE_NO}</p></div>
              <div className="detail-block"><h2>Dry waste</h2>
                <p>Plastic bottles: {selectedPickup.PLASTIC_BOTTLE || '0'}</p>
                <p>Plastic wrappers: {selectedPickup.PLASTIC_WRAPPER || '0'}</p>
                <p>Glass: {selectedPickup.GLASS_BOTTLE || '0'}</p>
                <p>Metal: {selectedPickup.METAL_CANS || '0'}</p>
                <p>Paper: {selectedPickup.PAPER_WASTE || '0'}</p>
                <p>Other: {selectedPickup.OTHER_WASTE || '0'}</p>
              </div>
            </div>
            {isDonor && ['OPEN', 'CLAIMED', 'COMPLETED'].includes(selectedPickup.PICKUP_STATUS || 'OPEN') && (
              <div className="contact-section">
                <h2>Recycler contact requests</h2>
                {contactRequests.length ? contactRequests.map(item => (
                  <div className="contact-request" key={item.RECEIVER_ACCOUNT}>
                    <div><strong>{item.FULLNAME}</strong><p>{item.REQUEST_STATUS === 'ACCEPTED' ? 'Assigned receiver' : `${item.REQUEST_STATUS.toLowerCase()} contact request`} · {item.PHONE_NO}</p></div>
                    {item.REQUEST_STATUS === 'PENDING' && (selectedPickup.PICKUP_STATUS || 'OPEN') === 'OPEN' && (
                      <div className="contact-actions">
                        <Button disabled={activeAction !== null} onClick={() => contactDecision(item.RECEIVER_ACCOUNT, 'ACCEPT')}>Accept</Button>
                        <Button variant="danger" disabled={activeAction !== null} onClick={() => contactDecision(item.RECEIVER_ACCOUNT, 'DECLINE')}>Decline</Button>
                      </div>
                    )}
                  </div>
                )) : <p className="muted">No contact requests yet.</p>}
              </div>
            )}
            <div className="form-actions detail-actions">
              <Button variant="secondary" onClick={openHistory}>Back to history</Button>
              {isDonor && (selectedPickup.PICKUP_STATUS || 'OPEN') === 'OPEN' && <Button variant="secondary" onClick={() => setView('editPickup')}>Edit details</Button>}
              {isDonor && ['OPEN', 'CLAIMED'].includes(selectedPickup.PICKUP_STATUS || 'OPEN') && <Button variant="danger" disabled={activeAction !== null} onClick={cancelPickup}>{activeAction === 'cancel' ? 'Cancelling…' : 'Cancel request'}</Button>}
            </div>
          </section>
        )}

        {view === 'receiver' && (
          <section className="panel">
            <div className="panel-heading"><div><p className="eyebrow">LOCAL RECYCLING</p><h1>Find pickup requests</h1><p className="muted">Your last successful search is preselected. Change the location anytime; each successful search updates your default.</p></div></div>
            <form onSubmit={searchReceiverPickups}>
              <LocationPicker
                token={session.token}
                initialCountry={session.user?.PREFERRED_COUNTRY}
                initialState={session.user?.PREFERRED_STATE}
                initialCity={session.user?.PREFERRED_CITY}
                onChange={setReceiverLocation}
              />
              <Button type="submit" disabled={busy || !receiverLocation.city}>{busy ? 'Searching…' : 'Search pickups'}</Button>
            </form>
            {receiverRequests && (
              <div className="receiver-results">
                <h2>{receiverRequests.length ? `${receiverRequests.length} matching request${receiverRequests.length === 1 ? '' : 's'}` : 'No pickup requests found for this location'}</h2>
                {receiverRequests.map(item => (
                  <article className="request-card" key={item.PICKUP_REQUEST_NO}>
                    <div className="request-card-heading"><h3>Request #{item.PICKUP_REQUEST_NO}</h3><span className={`status-pill status-${(item.PICKUP_STATUS || 'OPEN').toLowerCase()}`}>{item.PICKUP_STATUS || 'OPEN'}</span></div>
                    <p>{item.DONOR_CITY}, {item.DONOR_STATE}, {item.DONOR_COUNTRY}</p>
                    <p>Submitted: {String(item.ADD_TS || '').slice(0, 10) || 'Unavailable'}</p>
                    <p className="waste-summary">Waste: bottles {item.PLASTIC_BOTTLE}, wrappers {item.PLASTIC_WRAPPER}, glass {item.GLASS_BOTTLE}, metal {item.METAL_CANS}, paper {item.PAPER_WASTE}, other {item.OTHER_WASTE}</p>
                    {item.DONOR_ADDRESS && <p>Address: {item.DONOR_ADDRESS}</p>}
                    {item.DONOR_PIN_OR_ZIP && <p>Postal code: {item.DONOR_PIN_OR_ZIP}</p>}
                    {item.DONOR_PHONE_NO && <p>Contact: {item.DONOR_PHONE_NO}</p>}
                    {(item.PICKUP_STATUS || 'OPEN') === 'OPEN' && !item.CONTACT_REQUEST_STATUS && (
                      <Button disabled={activeAction !== null} onClick={() => requestContact(item.PICKUP_REQUEST_NO)}>Request donor contact</Button>
                    )}
                    {item.CONTACT_REQUEST_STATUS === 'PENDING' && <p className="inline-status">Your contact request is waiting for donor approval.</p>}
                    {item.CONTACT_REQUEST_STATUS === 'DECLINED' && <p className="inline-status">The donor declined this contact request.</p>}
                    {item.CONTACT_REQUEST_STATUS === 'ACCEPTED' && <p className="inline-status">The donor accepted your request. Please contact them to arrange pickup.</p>}
                    {(item.PICKUP_STATUS === 'CLAIMED' && item.CONTACT_REQUEST_STATUS === 'ACCEPTED') && (
                      <Button disabled={activeAction !== null} onClick={() => completePickup(item.PICKUP_REQUEST_NO)}>Mark pickup complete</Button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {view === 'profile' && (
          <section className="panel profile-panel">
            <p className="eyebrow">YOUR ACCOUNT</p>
            <h1>Profile</h1>
            <div className="profile-card">
              <span className="profile-avatar">{displayName(session).charAt(0).toUpperCase()}</span>
              <div><h2>{displayName(session)}</h2><p>Account number: {formatAccountNumber(session.user?.ACCOUNT)}</p><p>Account type: {isDonor ? 'Donor' : 'Receiver'}</p></div>
            </div>
            <Button variant="secondary" onClick={logout}>Sign out</Button>
          </section>
        )}
      </main>
      <footer className="app-footer">RecycleNow <span>·</span> Helping dry waste find a new life</footer>
    </div>
  );
}

export default App;
