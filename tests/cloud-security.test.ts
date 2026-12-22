import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isFirebaseConfigured,
  mapFirebaseError,
  resetFirebaseRuntimeForTests,
  sanitizeDisplayName,
  sanitizeSaveId,
  sanitizeSaveLabel,
  validateEmail,
  validatePassword,
} from '../src/cloud/index';
import type { FirebaseEnvConfig } from '../src/cloud/firebase';
import { SimulationEngine } from '../src/sim/core/engine';

const ROOT = path.resolve(__dirname, '..');

function readRootFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('EU5 Cute — Google Cloud, Auth & Cybersecurity Verification', () => {
  beforeEach(() => {
    resetFirebaseRuntimeForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetFirebaseRuntimeForTests();
  });

  it('1. firebase.json enforces hardened CSP, HSTS, COOP, framing, MIME & SPA hosting config', () => {
    const raw = readRootFile('firebase.json');
    const cfg = JSON.parse(raw);

    expect(cfg.hosting.public).toBe('dist');
    expect(cfg.firestore.rules).toBe('firestore.rules');
    expect(cfg.storage.rules).toBe('storage.rules');
    expect(cfg.hosting.rewrites).toContainEqual({
      source: '**',
      destination: '/index.html',
    });

    const globalRule = cfg.hosting.headers.find(
      (h: { source: string }) => h.source === '**',
    );
    expect(globalRule, 'Global ** header rule must exist').toBeDefined();

    const headerMap = new Map<string, string>(
      globalRule.headers.map((h: { key: string; value: string }) => [h.key, h.value]),
    );

    // HSTS with preload & includeSubDomains
    const hsts = headerMap.get('Strict-Transport-Security') ?? '';
    expect(hsts).toContain('max-age=');
    expect(hsts).toContain('includeSubDomains');
    expect(hsts).toContain('preload');

    // Clickjacking, MIME sniffing, Referrer, Permissions & OAuth popup COOP
    expect(headerMap.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headerMap.get('X-Frame-Options')).toBe('DENY');
    expect(headerMap.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(headerMap.get('Cross-Origin-Opener-Policy')).toBe('same-origin-allow-popups');

    const perms = headerMap.get('Permissions-Policy') ?? '';
    expect(perms).toContain('camera=()');
    expect(perms).toContain('microphone=()');
    expect(perms).toContain('geolocation=()');

    // Content-Security-Policy tuned for WebGPU, ES workers, Firebase Auth, Google/Apple OAuth & reCAPTCHA Enterprise
    const csp = headerMap.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain('https://firestore.googleapis.com');
    expect(csp).toContain('https://firebasestorage.googleapis.com');
    expect(csp).toContain('https://identitytoolkit.googleapis.com');
    expect(csp).toContain('https://firebaseappcheck.googleapis.com');
    expect(csp).toContain('https://accounts.google.com');
    expect(csp).toContain('https://appleid.apple.com');
    expect(csp).toContain('https://www.recaptcha.net');
    expect(csp).toContain('upgrade-insecure-requests');
    expect(csp).not.toContain('unsafe-eval');
  });

  it('2. firestore.rules enforces strict owner-only isolation, schema validation & deny-all default', () => {
    const rules = readRootFile('firestore.rules');

    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('service cloud.firestore');
    expect(rules).toContain('request.auth != null');
    expect(rules).toContain('request.auth.uid == userId');

    // User profile, saves metadata, and fallback blobs all gated by isOwner(userId)
    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain('match /saves/{saveId}');
    expect(rules).toContain('match /saveBlobs/{saveId}');
    expect(rules).toContain('isValidUserProfile(request.resource.data, userId)');
    expect(rules).toContain('isValidSaveMeta(request.resource.data, saveId)');
    expect(rules).toContain('isValidSaveBlob(request.resource.data, saveId)');
    expect(rules).toContain('request.resource.data.uid == resource.data.uid');
    expect(rules).toContain("data.storageBackend in ['gcs', 'firestore']");
    expect(rules).toContain('15728640'); // 15 MB cap

    // Must not contain permissive allow true rules
    expect(rules).not.toMatch(/allow\s+read\s*,\s*write\s*:\s*if\s+true/);
    // Must end with deny-all default
    expect(rules).toMatch(/match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read\s*,\s*write\s*:\s*if\s+false;\s*\}/);
  });

  it('3. storage.rules enforces strict owner-only JSON/gzip saves <= 15 MB & deny-all default', () => {
    const rules = readRootFile('storage.rules');

    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('service firebase.storage');
    expect(rules).toContain('request.auth != null && request.auth.uid == userId');
    expect(rules).toContain('match /saves/{userId}/{saveFile}');
    expect(rules).toContain('15 * 1024 * 1024');
    expect(rules).toContain("request.resource.contentType == 'application/json'");
    expect(rules).toContain("request.resource.contentType == 'application/gzip'");
    expect(rules).toContain('\\\\.json(\\\\.gz)?$');
    expect(rules).not.toMatch(/allow\s+read\s*,\s*write\s*:\s*if\s+true/);
    expect(rules).toMatch(/match\s+\/\{allPaths=\*\*\}\s*\{\s*allow\s+read\s*,\s*write\s*:\s*if\s+false;\s*\}/);
  });

  it('4. .gitignore and .env.example protect secrets and document required cloud keys', () => {
    const gitignore = readRootFile('.gitignore');
    expect(gitignore).toContain('.env');
    expect(gitignore).toContain('.env.local');
    expect(gitignore).toContain('*.p8');
    expect(gitignore).toContain('node_modules');
    expect(gitignore).toContain('dist');

    const envExample = readRootFile('.env.example');
    expect(envExample).toContain('VITE_FIREBASE_API_KEY=');
    expect(envExample).toContain('VITE_FIREBASE_PROJECT_ID=');
    expect(envExample).toContain('VITE_FIREBASE_STORAGE_BUCKET=');
    expect(envExample).toContain('VITE_RECAPTCHA_ENTERPRISE_KEY=');
    // Ensure no real Google API key (AIza...) was committed into .env.example
    expect(envExample).not.toMatch(/AIza[0-9A-Za-z_-]{30,}/);
  });

  it('5. Unconfigured / offline cloud auth & save services degrade gracefully with zero crashes', async () => {
    const emptyConfig: FirebaseEnvConfig = {
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
      measurementId: '',
      recaptchaEnterpriseKey: '',
      appCheckDebugToken: '',
      useEmulators: false,
    };
    const placeholderConfig: FirebaseEnvConfig = {
      ...emptyConfig,
      apiKey: 'your_api_key',
      authDomain: 'your_project.firebaseapp.com',
      projectId: 'your_project',
      appId: 'your_app_id',
    };

    expect(isFirebaseConfigured(emptyConfig)).toBe(false);
    expect(isFirebaseConfigured(placeholderConfig)).toBe(false);

    // Hermetically simulate an unconfigured environment even when .env.local exists locally
    vi.resetModules();
    vi.doMock('../src/cloud/firebase', async () => {
      const actual = await vi.importActual<typeof import('../src/cloud/firebase')>(
        '../src/cloud/firebase',
      );
      return {
        ...actual,
        getFirebaseConfig: () => emptyConfig,
        isFirebaseConfigured: (cfg: FirebaseEnvConfig = emptyConfig) =>
          actual.isFirebaseConfigured(cfg),
        getFirebaseRuntime: () => ({
          configured: false,
          config: emptyConfig,
          app: null,
          auth: null,
          db: null,
          storage: null,
        }),
        requireFirebaseAuth: () => {
          throw new Error('Google Cloud / Firebase is not configured yet.');
        },
        requireFirestore: () => {
          throw new Error('Cloud Firestore is not configured yet.');
        },
      };
    });

    try {
      const cloud = await import('../src/cloud/index');

      expect(cloud.isFirebaseConfigured()).toBe(false);

      const status = cloud.initCloudServices();
      expect(status.configured).toBe(false);
      expect(status.securityLevel).toBe('offline');
      expect(status.appCheckActive).toBe(false);
      expect(status.authReady).toBe(false);
      expect(status.firestoreReady).toBe(false);
      expect(status.storageReady).toBe(false);
      expect(cloud.getCloudSecurityStatus()).toEqual(status);

      // subscribeToAuthChanges notifies null immediately and unsubscribes cleanly
      const seen: Array<unknown> = [];
      const unsub = cloud.subscribeToAuthChanges((u) => seen.push(u));
      expect(seen).toEqual([null]);
      expect(() => unsub()).not.toThrow();

      // Sign out resolves cleanly even when offline
      await expect(cloud.signOutCloud()).resolves.toBeUndefined();

      // All online auth actions fail cleanly with clear configuration messages
      await expect(cloud.signUpWithEmail('duke@france.test', 'StrongPass123!')).rejects.toThrow(/not configured/i);
      await expect(cloud.signInWithEmail('duke@france.test', 'StrongPass123!')).rejects.toThrow(/not configured/i);
      await expect(cloud.signInWithGoogle()).rejects.toThrow(/not configured/i);
      await expect(cloud.signInWithApple()).rejects.toThrow(/not configured/i);
      await expect(cloud.attachEmailToAccount('backup@france.test', 'StrongPass123!')).rejects.toThrow(/not configured/i);
      await expect(cloud.linkAuthProvider('google.com')).rejects.toThrow(/not configured/i);
      await expect(cloud.linkAuthProvider('apple.com')).rejects.toThrow(/not configured/i);
      await expect(cloud.unlinkAuthProvider('google.com')).rejects.toThrow(/not configured/i);
      await expect(cloud.sendPasswordReset('duke@france.test')).rejects.toThrow(/not configured/i);
      await expect(cloud.sendVerificationEmail()).rejects.toThrow(/not configured/i);

      // Cloud saves gracefully fail or return empty in offline mode
      const engine = new SimulationEngine(1337, 'france');
      const payload = engine.createSavePayload();
      await expect(cloud.listCloudSaves('uid_test')).resolves.toEqual([]);
      await expect(cloud.saveCampaignToCloud('uid_test', payload, 'Paris 1337')).rejects.toThrow(/not configured/i);
      await expect(cloud.loadCampaignFromCloud('uid_test', 'save_1')).rejects.toThrow(/not configured/i);
      await expect(cloud.deleteCloudSave('uid_test', 'save_1')).rejects.toThrow(/not configured/i);
    } finally {
      vi.doUnmock('../src/cloud/firebase');
      vi.resetModules();
    }
  });

  it('6. Input validators & Firebase error translator reject bad input and sanitize errors', () => {
    expect(validateEmail('  King.Philip@Valois.FR  ')).toBe('king.philip@valois.fr');
    expect(() => validateEmail('not-an-email')).toThrow(/valid email/i);
    expect(() => validateEmail('')).toThrow(/valid email/i);

    expect(() => validatePassword('short')).toThrow(/at least 8/i);
    expect(() => validatePassword('ValidPass123!')).not.toThrow();

    expect(sanitizeDisplayName('  Philip VI \x00\x07  ')).toBe('Philip VI');
    expect(sanitizeDisplayName('   ')).toBeNull();
    expect(sanitizeSaveLabel('', 'Fallback Save')).toBe('Fallback Save');
    expect(sanitizeSaveLabel('  France\x00 1337  ', 'Fallback')).toBe('France 1337');
    expect(sanitizeSaveId('save../bad$id')).toBe('save___bad_id');

    expect(mapFirebaseError({ code: 'auth/wrong-password' }).message).toBe(
      'Incorrect email or password.',
    );
    expect(mapFirebaseError({ code: 'auth/user-not-found' }).message).toBe(
      'Incorrect email or password.',
    );
    expect(mapFirebaseError({ code: 'permission-denied' }).message).toMatch(/Security Rules/i);
    expect(mapFirebaseError({ code: 'auth/operation-not-allowed' }).message).toMatch(/Apple Developer/i);
  });
});
