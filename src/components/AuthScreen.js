// src/components/AuthScreen.js
// Connexion et inscription : logo MyChord en carré arrondi, sous-titre, champs en pilule, bouton principal,
// connexion Google, liens et « Compte démo ». La choriste est assise sur le premier champ, le pied battant la mesure.
// En fond, des bulles translucides aux couleurs de l'application vont d'un coin à l'autre de l'écran.
// Le premier compte devient responsable ; les suivants consultent l'application en attendant leur validation.

import React, { Suspense, lazy, useEffect, useState } from 'react';
import '../AuthActions.css';
import { login, register, startGoogleAuth, forgotPassword, resetPassword } from '../data/store';
import { enterDemo, isServerConfigured } from '../data/config';
import { BrandLogo } from '../views/ShellIcons';

// Le dessin (une centaine de tracés) arrive dans un fichier à part, pour ne pas alourdir le démarrage.
const Sitter = lazy(() => import('./Sitter'));

const PUPITRES = ['Soprano', 'Alto', 'Ténor', 'Basse', 'Instrumentistes', 'Maître de chœur'];
const SECTIONS = ['Bobo-Dioulasso', 'Ouagadougou'];

const Icon = ({ children }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const ICONS = {
  user: <Icon><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.8 7-5.8s6.2 2.2 7 5.8" /></Icon>,
  mail: <Icon><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4.5 7.5 12 13l7.5-5.5" /></Icon>,
  lock: <Icon><rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></Icon>,
  music: <Icon><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></Icon>,
  place: <Icon><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></Icon>,
  eye: <Icon><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></Icon>,
  eyeOff: <Icon><path d="M3 3l18 18" /><path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3.1 3.8M6.2 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1" /><path d="M9.9 10a2.8 2.8 0 0 0 4 4" /></Icon>,
  offline: <Icon><path d="M3 3l18 18" /><path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4.2-2.4M19 13a10 10 0 0 0-3-2M2 9.5a15 15 0 0 1 4.5-2.8M22 9.5A15 15 0 0 0 11 5.6" /><circle cx="12" cy="20" r="0.6" fill="currentColor" /></Icon>,
  play: <Icon><circle cx="12" cy="12" r="8.5" /><path d="M10.2 8.8v6.4l5.2-3.2z" fill="currentColor" stroke="none" /></Icon>,
  plug: <Icon><path d="M9 3.5v4M15 3.5v4" /><path d="M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0z" /><path d="M12 16v4.5" /></Icon>,
  key: <Icon><circle cx="8" cy="15" r="3.5" /><path d="M10.6 12.4 19 4m-3 3 2.5 2.5" /></Icon>,
};

const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

const Field = ({ icon, children, className = '' }) => (
  <label className={`mc-login-field ${className}`.trim()}><span className="mc-login-field-icon">{ICONS[icon]}</span>{children}</label>
);

// Bulles de l'arrière-plan, aux couleurs des modules : elles se tiennent dans les coins,
// passent de l'un à l'autre et ne frôlent le centre qu'un instant, chacune à son rythme.
const BUBBLES = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];

const AUTH_ERRORS = {
  google_cancelled: 'Connexion Google annulée.',
  google_failed: 'La connexion avec Google a échoué.',
  google_conflict: 'Ce compte Google est déjà associé à un autre utilisateur.',
  account_disabled: 'Ce compte est désactivé.',
  oauth_state_invalid: 'La session Google a expiré. Réessayez.',
};

const AuthScreen = ({ onAuthSuccess, isOnline }) => {
  const [mode, setModeState] = useState('login'); // login | register | forgot | reset
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [name, setName] = useState('');
  const [section, setSection] = useState(SECTIONS[0]);
  const [pupitre, setPupitre] = useState('Soprano');
  const [notice, setNotice] = useState('');
  const offline = isServerConfigured && !isOnline;
  const isLogin = mode === 'login';
  const isRegister = mode === 'register';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const resetParam = params.get('reset');
    const emailParam = params.get('email');
    const authError = params.get('auth_error');
    if (resetParam) {
      setModeState('reset');
      setResetCode(resetParam);
      if (emailParam) setEmail(emailParam);
      params.delete('reset');
      params.delete('email');
    }
    if (authError) {
      setError(AUTH_ERRORS[authError] || 'La connexion Google a échoué.');
      params.delete('auth_error');
    }
    if (resetParam || authError) {
      const next = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${next ? `?${next}` : ''}${window.location.hash}`);
    }
  }, []);

  const resetForm = ({ keepEmail = false } = {}) => {
    if (!keepEmail) setEmail('');
    setPassword(''); setConfirmPassword(''); setResetCode(''); setName('');
    setSection(SECTIONS[0]); setPupitre('Soprano'); setError(''); setNotice('');
  };

  const runAuth = async (action, onDone) => {
    setError(''); setNotice('');
    setLoading(true);
    try {
      const res = await action();
      if (onDone) onDone(res);
      else onAuthSuccess?.();
    } catch (err) {
      setError(err.message || 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (offline) return;
    if (mode === 'forgot') {
      runAuth(
        () => forgotPassword(email.trim()),
        () => {
          setModeState('reset');
          setNotice('Si un compte existe avec cette adresse, un code vient d’être envoyé par e-mail.');
        },
      );
      return;
    }
    if (mode === 'reset') {
      if (password !== confirmPassword) {
        setError('Les mots de passe ne correspondent pas.');
        return;
      }
      runAuth(
        () => resetPassword({ email: email.trim(), code: resetCode.trim(), newPassword: password }),
        () => {
          setModeState('login');
          resetForm({ keepEmail: true });
          setNotice('Mot de passe mis à jour. Vous pouvez maintenant vous connecter.');
        },
      );
      return;
    }
    if (isRegister && password !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    runAuth(() => (isLogin
      ? login(email.trim(), password)
      : register({ email: email.trim(), password, name: name.trim(), pupitre, section })));
  };

  const handleForgotPassword = () => {
    setModeState('forgot');
    resetForm({ keepEmail: true });
  };

  const handleGoogle = () => {
    if (offline) return;
    runAuth(
      () => startGoogleAuth(isRegister ? { pupitre, section } : {}),
      () => {},
    );
  };

  const switchMode = (nextMode, opts) => { setModeState(nextMode); resetForm(opts); };

  const subtitle = isLogin ? 'connexion' : isRegister ? 'inscription' : 'mot de passe';

  // La choriste s'assoit sur le premier champ : le nom à l'inscription, l'adresse e-mail sinon.
  const perch = (field) => (
    <div className="mc-login-perch">
      <p className="mc-login-subtitle">{subtitle}</p>
      <Suspense fallback={null}><Sitter className="mc-login-sitter" /></Suspense>
      {field}
    </div>
  );
  const emailField = (
    <Field icon="mail" className={!isRegister ? 'is-perch' : ''}><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Adresse e-mail" aria-label="Adresse e-mail" autoComplete="email" required /></Field>
  );

  return (
    <main className="auth-screen mc-login">
      <div className="mc-login-bubbles" aria-hidden="true">
        {BUBBLES.map(b => <span key={b} className={`mc-login-bubble ${b}`} />)}
      </div>

      <section className="mc-login-card">
        <header className="mc-login-brand">
          <h1 className="mc-login-logo"><BrandLogo variant="dark" height={88} /></h1>
        </header>

        <form onSubmit={handleSubmit} className="mc-login-form">
          {isRegister && <>
            {perch(<Field icon="user" className="is-perch"><input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom complet" aria-label="Nom complet" minLength="2" autoComplete="name" required /></Field>)}
            <div className="mc-login-row">
              <Field icon="music"><select value={pupitre} onChange={(e) => setPupitre(e.target.value)} aria-label="Pupitre" required>{PUPITRES.map((part) => <option key={part} value={part}>{part}</option>)}</select></Field>
              <Field icon="place"><select value={section} onChange={(e) => setSection(e.target.value)} aria-label="Section" required>{SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
            </div>
          </>}
          {!isRegister ? perch(emailField) : emailField}

          {(isLogin || isRegister) && (
            <Field icon="lock">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mot de passe" aria-label="Mot de passe" autoComplete={isLogin ? 'current-password' : 'new-password'} minLength="8" required />
              <button className="mc-login-eye" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword ? ICONS.eyeOff : ICONS.eye}</button>
            </Field>
          )}
          {isRegister && <Field icon="lock"><input type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirmer le mot de passe" aria-label="Confirmer le mot de passe" autoComplete="new-password" minLength="8" required /></Field>}

          {mode === 'reset' && <>
            <Field icon="key"><input type="text" value={resetCode} onChange={(e) => setResetCode(e.target.value)} placeholder="Code de réinitialisation" aria-label="Code de réinitialisation" autoComplete="one-time-code" required /></Field>
            <Field icon="lock">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nouveau mot de passe" aria-label="Nouveau mot de passe" autoComplete="new-password" minLength="8" required />
              <button className="mc-login-eye" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword ? ICONS.eyeOff : ICONS.eye}</button>
            </Field>
            <Field icon="lock"><input type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirmer le nouveau mot de passe" aria-label="Confirmer le nouveau mot de passe" autoComplete="new-password" minLength="8" required /></Field>
          </>}

          {error && <div className="mc-login-error" role="status">{error}</div>}
          {notice && <div className="mc-login-note" role="status">{ICONS.plug}<span>{notice}</span></div>}

          <button type="submit" className="mc-login-submit" disabled={loading || offline}>
            {loading
              ? (isLogin ? 'Connexion…' : isRegister ? 'Création…' : 'Envoi…')
              : (isLogin ? 'Se connecter' : isRegister ? 'Créer mon compte' : mode === 'forgot' ? 'Recevoir un code par e-mail' : 'Valider le nouveau mot de passe')}
          </button>

          {(isLogin || isRegister) && <>
            <div className="mc-login-or" aria-hidden="true"><span>ou</span></div>
            <button type="button" className="mc-login-google" onClick={handleGoogle} disabled={loading || offline}>
              <GoogleMark /><span>Continuer avec Google</span>
            </button>
          </>}

          <div className="mc-login-links">
            {isLogin && <>
              <button type="button" onClick={() => switchMode('register')}>Créer un compte</button>
              <button type="button" onClick={handleForgotPassword} disabled={loading}>Mot de passe oublié ?</button>
            </>}
            {isRegister && (
              <button type="button" onClick={() => switchMode('login')}>J’ai déjà un compte</button>
            )}
            {mode === 'forgot' && <>
              <button type="button" onClick={() => switchMode('reset', { keepEmail: true })}>J’ai déjà un code</button>
              <button type="button" onClick={() => switchMode('login', { keepEmail: true })}>Retour</button>
            </>}
            {mode === 'reset' && (
              <button type="button" onClick={() => switchMode('login', { keepEmail: true })}>Retour à la connexion</button>
            )}
          </div>
          {isLogin && (
            <button type="button" className="mc-login-demo-link" onClick={enterDemo} disabled={loading}
              title="Données fictives, sur cet appareil seulement">Compte démo</button>
          )}
        </form>

        {offline && <div className="mc-login-note warn" role="status">{ICONS.offline}<span>Vous êtes hors ligne. La connexion et l’inscription demandent Internet.</span></div>}
        {!isServerConfigured && (
          <div className="mc-login-note subtle" role="note">{ICONS.plug}<span>Cette version n’est pas encore reliée au serveur du chœur. En attendant, découvrez l’application avec le « Compte démo ».</span></div>
        )}
      </section>
    </main>
  );
};

export default AuthScreen;
