import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAppEnv,
  getDevAllowedEmails,
  getDevRestrictionMessage,
  isFirebaseConfigured,
  isUserAllowedInCurrentEnv,
  mapFirebaseError,
  resetFirebaseRuntimeForTests,
  sanitizeDisplayName,
  sanitizeSaveId,
  sanitizeSaveLabel,
  validateEmail,
  validatePassword,
} from '../src/cloud/index';
import type { FirebaseEnvConfig } from '../src/cloud/firebase';
import type { CloudUserProfile } from '../src/shared/types';
import { SimulationEngine } from '../src/sim/core/engine';

const ROOT = path.resolve(__dirname, '..');

function readRootFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

interface HostingHeaderEntry {
  key: string;
  value: string;
}

interface HostingHeaderRule {
  source: string;
  headers: HostingHeaderEntry[];
}

interface HostingTargetConfig {
  target: string;
  public: string;
  cleanUrls?: boolean;
  headers: HostingHeaderRule[];
  rewrites: Array<{ source: string; destination: string }>;
}

function makeUser(overrides: Partial<CloudUserProfile> = {}): CloudUserProfile {
  return {
    uid: 'uid_test_1',
    email: 'maxgl2002@gmail.com',
    attachedEmail: 'maxgl2002@gmail.com',
    displayName: 'Max',
    photoURL: null,
    emailVerified: true,
    providers: ['google.com'],
    createdAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Rulers & Ruin — Google Cloud, Auth, Multi-Site Hosting & Cybersecurity Verification', () => {
  beforeEach(() => {
    resetFirebaseRuntimeForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetFirebaseRuntimeForTests();
  });

  it('1. firebase.json enforces hardened 7-header security posture on BOTH prod & dev targets + X-Robots-Tag on dev', () => {
    const raw = readRootFile('firebase.json');
    const cfg = JSON.parse(raw) as {
      hosting: HostingTargetConfig[];
      firestore: { rules: string; indexes: string };
      storage: { rules: string };
    };

    expect(cfg.firestore.rules).toBe('firestore.rules');
    expect(cfg.firestore.indexes).toBe('firestore.indexes.json');
    expect(cfg.storage.rules).toBe('storage.rules');

    expect(Array.isArray(cfg.hosting), 'firebase.json hosting must be a multi-site array').toBe(true);
    const prodSite = cfg.hosting.find((h) => h.target === 'prod');
    const devSite = cfg.hosting.find((h) => h.target === 'dev');
    expect(prodSite, 'hosting target "prod" must exist').toBeDefined();
    expect(devSite, 'hosting target "dev" must exist').toBeDefined();

    // Verify .firebaserc maps both prod and dev hosting targets cleanly
    const firebaserc = JSON.parse(readRootFile('.firebaserc')) as {
      projects: { default: string };
      targets: Record<string, { hosting: Record<string, string[]> }>;
    };
    const defaultProj = firebaserc.projects.default;
    expect(firebaserc.targets[defaultProj]?.hosting?.prod).toContain('rulers-and-ruin');
    expect(firebaserc.targets[defaultProj]?.hosting?.dev).toContain('rulers-and-ruin-dev');

    for (const [label, site] of [
      ['prod', prodSite!],
      ['dev', devSite!],
    ] as const) {
      expect(site.public, `${label}: public dir`).toBe('dist');
      expect(site.cleanUrls, `${label}: cleanUrls`).toBe(true);
      expect(site.rewrites, `${label}: SPA rewrite`).toContainEqual({
        source: '**',
        destination: '/index.html',
      });

      const globalRule = site.headers.find((h) => h.source === '**');
      expect(globalRule, `${label}: Global ** header rule must exist`).toBeDefined();

      const headerMap = new Map<string, string>(
        globalRule!.headers.map((h) => [h.key, h.value]),
      );

      // 1. HSTS with preload & includeSubDomains
      const hsts = headerMap.get('Strict-Transport-Security') ?? '';
      expect(hsts, `${label}: HSTS max-age`).toContain('max-age=');
      expect(hsts, `${label}: HSTS includeSubDomains`).toContain('includeSubDomains');
      expect(hsts, `${label}: HSTS preload`).toContain('preload');

      // 2-6. MIME sniffing, Clickjacking, Referrer, Permissions & OAuth popup COOP
      expect(headerMap.get('X-Content-Type-Options'), `${label}: nosniff`).toBe('nosniff');
      expect(headerMap.get('X-Frame-Options'), `${label}: X-Frame-Options`).toBe('DENY');
      expect(headerMap.get('Referrer-Policy'), `${label}: Referrer-Policy`).toBe(
        'strict-origin-when-cross-origin',
      );
      expect(headerMap.get('Cross-Origin-Opener-Policy'), `${label}: COOP`).toBe(
        'same-origin-allow-popups',
      );

      const perms = headerMap.get('Permissions-Policy') ?? '';
      expect(perms, `${label}: Permissions-Policy camera`).toContain('camera=()');
      expect(perms, `${label}: Permissions-Policy microphone`).toContain('microphone=()');
      expect(perms, `${label}: Permissions-Policy geolocation`).toContain('geolocation=()');

      // 7. Content-Security-Policy tuned for WebGPU, ES workers, Firebase Auth, Google/Apple OAuth & reCAPTCHA Enterprise
      const csp = headerMap.get('Content-Security-Policy') ?? '';
      expect(csp, `${label}: CSP default-src`).toContain("default-src 'self'");
      expect(csp, `${label}: CSP object-src`).toContain("object-src 'none'");
      expect(csp, `${label}: CSP frame-ancestors`).toContain("frame-ancestors 'none'");
      expect(csp, `${label}: CSP worker-src`).toContain("worker-src 'self' blob:");
      expect(csp, `${label}: CSP firestore`).toContain('https://firestore.googleapis.com');
      expect(csp, `${label}: CSP storage`).toContain('https://firebasestorage.googleapis.com');
      expect(csp, `${label}: CSP identitytoolkit`).toContain('https://identitytoolkit.googleapis.com');
      expect(csp, `${label}: CSP appcheck`).toContain('https://firebaseappcheck.googleapis.com');
      expect(csp, `${label}: CSP google oauth`).toContain('https://accounts.google.com');
      expect(csp, `${label}: CSP apple oauth`).toContain('https://appleid.apple.com');
      expect(csp, `${label}: CSP recaptcha`).toContain('https://www.recaptcha.net');
      expect(csp, `${label}: CSP upgrade-insecure-requests`).toContain('upgrade-insecure-requests');
      expect(csp, `${label}: CSP forbids unsafe-eval`).not.toContain('unsafe-eval');

      // X-Robots-Tag strictly on dev, NOT blocking prod indexing
      if (label === 'dev') {
        expect(headerMap.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');
      } else {
        expect(headerMap.get('X-Robots-Tag')).toBeUndefined();
      }

      // Immutable assets & no-cache index.html
      const assetsRule = site.headers.find((h) => h.source === '/assets/**');
      const indexRule = site.headers.find((h) => h.source === '/index.html');
      expect(assetsRule?.headers[0]?.value).toContain('immutable');
      expect(indexRule?.headers[0]?.value).toContain('no-cache');
    }
  });

  it('2. firestore.rules enforces strict owner-only profiles/saves/achievements, authenticated MP rooms/commands/chat & deny-all default', () => {
    const rules = readRootFile('firestore.rules');

    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('service cloud.firestore');
    expect(rules).toContain('request.auth != null');
    expect(rules).toContain('request.auth.uid == userId');

    // Per-user documents: profile, saves, fallback blobs, and achievements all gated by isOwner(userId)
    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain('match /saves/{saveId}');
    expect(rules).toContain('match /saveBlobs/{saveId}');
    expect(rules).toContain('match /achievements/{achievementId}');
    expect(rules).toContain('isValidUserProfile(request.resource.data, userId)');
    expect(rules).toContain('isValidSaveMeta(request.resource.data, saveId)');
    expect(rules).toContain('isValidSaveBlob(request.resource.data, saveId)');
    expect(rules).toContain('isValidAchievement(request.resource.data, achievementId)');
    expect(rules).toContain("achievementId.matches('^[a-zA-Z0-9_-]{1,64}$')");
    expect(rules).toContain('request.resource.data.uid == resource.data.uid');
    expect(rules).toContain("data.storageBackend in ['gcs', 'firestore']");
    expect(rules).toContain('15728640'); // 15 MB cap

    // Achievements block enforces strict owner-only read/create/update/delete
    const achMatch = rules.match(/match\s+\/achievements\/\{achievementId\}\s*\{[\s\S]*?\n\s*\}/);
    expect(achMatch, 'achievements/{achievementId} match block must exist').not.toBeNull();
    expect(achMatch![0]).toContain('allow read: if isOwner(userId);');
    expect(achMatch![0]).toContain('allow create, update: if isOwner(userId)');
    expect(achMatch![0]).toContain('allow delete: if isOwner(userId);');

    // Multiplayer rooms: strict signed-in member/host rules & room code format
    expect(rules).toContain('match /rooms/{roomCode}');
    expect(rules).toContain('function isRoomMember(roomCode)');
    expect(rules).toContain('function isRoomHost(roomCode)');
    expect(rules).toContain('function isValidRoomCreate(data, roomCode)');
    expect(rules).toContain('function isValidRoomUpdate(next, prev, roomCode)');
    expect(rules).toContain("roomCode.matches('^[A-Z0-9]{4,12}$')");
    expect(rules).toContain('resource.data.isPublic == true');
    expect(rules).toContain('resource.data.hostUid == request.auth.uid');

    // Multiplayer commands subcollection: member read/create, append-only (no update), host-only delete
    const cmdMatch = rules.match(/match\s+\/commands\/\{cmdId\}\s*\{[\s\S]*?\n\s*\}/);
    expect(cmdMatch, 'rooms/{roomCode}/commands/{cmdId} block must exist').not.toBeNull();
    expect(cmdMatch![0]).toContain('allow read: if isRoomMember(roomCode);');
    expect(cmdMatch![0]).toContain(
      'allow create: if isRoomMember(roomCode) && isValidRoomCommand(request.resource.data);',
    );
    expect(cmdMatch![0]).toContain('allow update: if false;');
    expect(cmdMatch![0]).toContain('allow delete: if isRoomHost(roomCode);');

    // Multiplayer chat subcollection: member read/create, append-only (no update), author or host delete
    const chatMatch = rules.match(/match\s+\/chat\/\{msgId\}\s*\{[\s\S]*?\n\s*\}/);
    expect(chatMatch, 'rooms/{roomCode}/chat/{msgId} block must exist').not.toBeNull();
    expect(chatMatch![0]).toContain('allow read: if isRoomMember(roomCode);');
    expect(chatMatch![0]).toContain(
      'allow create: if isRoomMember(roomCode) && isValidRoomChat(request.resource.data);',
    );
    expect(chatMatch![0]).toContain('allow update: if false;');
    expect(chatMatch![0]).toContain('resource.data.uid == request.auth.uid || isRoomHost(roomCode)');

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

  it('4. .gitignore and .env.example protect secrets and document required cloud & dev-gate keys', () => {
    const gitignore = readRootFile('.gitignore');
    expect(gitignore).toContain('.env');
    expect(gitignore).toContain('.env.local');
    expect(gitignore).toContain('*.p8');
    expect(gitignore).toContain('*service-account*.json');
    expect(gitignore).toContain('node_modules');
    expect(gitignore).toContain('dist');

    const envExample = readRootFile('.env.example');
    expect(envExample).toContain('VITE_FIREBASE_API_KEY=');
    expect(envExample).toContain('VITE_FIREBASE_PROJECT_ID=');
    expect(envExample).toContain('VITE_FIREBASE_STORAGE_BUCKET=');
    expect(envExample).toContain('VITE_RECAPTCHA_ENTERPRISE_KEY=');
    expect(envExample).toContain('VITE_APP_ENV=');
    expect(envExample).toContain('VITE_DEV_ALLOWED_EMAILS=');
    // Ensure no real Google API key (AIza...) was committed into .env.example
    expect(envExample).not.toMatch(/AIza[0-9A-Za-z_-]{30,}/);
  });

  it('5. Environment & Private Dev Gate (getAppEnv, isUserAllowedInCurrentEnv, getDevRestrictionMessage)', () => {
    // Default / prod environment (production hostname)
    vi.stubGlobal('window', { location: { hostname: 'rulers-and-ruin.web.app' } });
    expect(getAppEnv()).toBe('prod');
    expect(isUserAllowedInCurrentEnv(null)).toBe(false);
    expect(
      isUserAllowedInCurrentEnv(
        makeUser({ email: 'stranger@gmail.com', emailVerified: false, providers: ['password'] }),
      ),
    ).toBe(true);

    // Private dev environment: defense-in-depth hostname detection (.web.app & .firebaseapp.com)
    vi.stubGlobal('window', { location: { hostname: 'rulers-and-ruin-dev.firebaseapp.com' } });
    expect(getAppEnv()).toBe('dev');

    vi.stubGlobal('window', { location: { hostname: 'rulers-and-ruin-dev.web.app' } });
    expect(getAppEnv()).toBe('dev');
    expect(getDevAllowedEmails()).toContain('maxgl2002@gmail.com');

    // Allowed: owner with Google OAuth (case-insensitive) or verified email/password
    expect(
      isUserAllowedInCurrentEnv(
        makeUser({ email: 'maxgl2002@gmail.com', emailVerified: true, providers: ['google.com'] }),
      ),
    ).toBe(true);
    expect(
      isUserAllowedInCurrentEnv(
        makeUser({ email: 'MAXGL2002@GMAIL.COM', emailVerified: false, providers: ['google.com'] }),
      ),
    ).toBe(true);
    expect(
      isUserAllowedInCurrentEnv(
        makeUser({ email: 'maxgl2002@gmail.com', emailVerified: true, providers: ['password'] }),
      ),
    ).toBe(true);

    // BLOCKED: unverified password account even with owner email
    expect(
      isUserAllowedInCurrentEnv(
        makeUser({ email: 'maxgl2002@gmail.com', emailVerified: false, providers: ['password'] }),
      ),
    ).toBe(false);

    // BLOCKED: stranger email even with verified Google OAuth
    expect(
      isUserAllowedInCurrentEnv(
        makeUser({ email: 'stranger@gmail.com', emailVerified: true, providers: ['google.com'] }),
      ),
    ).toBe(false);

    // BLOCKED: null user or missing email
    expect(isUserAllowedInCurrentEnv(null)).toBe(false);
    expect(
      isUserAllowedInCurrentEnv(
        makeUser({ email: null, emailVerified: true, providers: ['google.com'] }),
      ),
    ).toBe(false);

    // Restriction message includes clear dev warning + production URL
    const msgNoEmail = getDevRestrictionMessage();
    expect(msgNoEmail).toMatch(/Private Dev Environment/i);
    expect(msgNoEmail).toContain('https://rulers-and-ruin.web.app');

    const msgWithEmail = getDevRestrictionMessage('stranger@gmail.com');
    expect(msgWithEmail).toContain('stranger@gmail.com');
    expect(msgWithEmail).toContain('https://rulers-and-ruin.web.app');
  });

  it('6. Unconfigured / offline cloud auth & save services degrade gracefully with zero crashes', async () => {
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

      // Cloud saves & achievements gracefully degrade in offline mode
      const engine = new SimulationEngine(1337, 'france');
      const payload = engine.createSavePayload();
      await expect(cloud.listCloudSaves('uid_test')).resolves.toEqual([]);
      await expect(cloud.loadUserAchievements('uid_test')).resolves.toEqual({});
      await expect(cloud.listPublicMultiplayerRooms()).resolves.toEqual([]);
      await expect(cloud.saveCampaignToCloud('uid_test', payload, 'Paris 1337')).rejects.toThrow(/not configured/i);
      await expect(cloud.loadCampaignFromCloud('uid_test', 'save_1')).rejects.toThrow(/not configured/i);
      await expect(cloud.deleteCloudSave('uid_test', 'save_1')).rejects.toThrow(/not configured/i);
    } finally {
      vi.doUnmock('../src/cloud/firebase');
      vi.resetModules();
    }
  });

  it('7. Input validators & Firebase error translator reject bad input and sanitize errors', () => {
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
