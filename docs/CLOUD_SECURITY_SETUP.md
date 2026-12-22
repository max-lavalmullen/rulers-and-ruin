# Rulers & Ruin — Google Cloud, Firebase, Auth & Cybersecurity Setup Guide

**Rulers & Ruin** ships with a complete Google Cloud + Firebase architecture:
- **Firebase Hosting** (`firebase.json`) with hardened CSP, HSTS, COOP (`same-origin-allow-popups`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **Firebase Authentication / Identity Platform** (`src/cloud/authService.ts`):
  - Email + Password sign up, sign in, password reset, email verification.
  - **Attach / Link Email** to an existing Google/Apple account (`linkWithCredential` + Firestore `attachedEmail` sync).
  - **Sign in with Google (Gmail)** (`GoogleAuthProvider` + `linkWithPopup`).
  - **Sign in with Apple** (`OAuthProvider('apple.com')` with `email` & `name` scopes + `linkWithPopup`).
  - Safe provider unlinking (prevents locking yourself out of your last remaining sign-in method).
- **Cloud Firestore + Google Cloud Storage** (`src/cloud/cloudSaveService.ts`, `firestore.rules`, `storage.rules`):
  - `users/{uid}`: owner-only user profile, linked providers, and attached email.
  - `users/{uid}/saves/{saveId}`: owner-only campaign save metadata.
  - `saves/{uid}/{saveId}.json` in Google Cloud Storage / Firebase Storage (≤ 15 MB, owner-only, JSON/gzip MIME enforced), with automatic gzip-compressed Firestore fallback (`users/{uid}/saveBlobs/{saveId}`) if Cloud Storage isn't enabled yet.
- **Google Cybersecurity Stack** (`src/cloud/security.ts`, `firestore.rules`, `storage.rules`, `firebase.json`):
  - **Firebase App Check** with **reCAPTCHA Enterprise** (`ReCaptchaEnterpriseProvider`) when `VITE_RECAPTCHA_ENTERPRISE_KEY` is configured.
  - Zero-trust, schema-validated, owner-isolated Firestore & Storage Rules with explicit default deny.
  - Strict HTTP security headers and secret-safe `.gitignore`.

---

## 1. Authenticate Local CLIs

```bash
gcloud auth login
npx firebase login
```

Check available billing accounts (needed if upgrading to Blaze for Cloud Storage, reCAPTCHA Enterprise, Identity Platform, or Cloud Armor):

```bash
gcloud beta billing accounts list
```

---

## 2. Provision & Deploy to Google Cloud / Firebase

Run the idempotent provisioning script:

```bash
chmod +x ./scripts/provision-gcp.sh
./scripts/provision-gcp.sh rulers-and-ruin nam5 [optional-billing-account-id]
```

This creates/selects the GCP project, enables Google Cloud APIs, adds Firebase, creates the Firestore database, writes a gitignored `.env.local`, builds `dist/`, and deploys rules + Hosting to `https://<your-project-id>.web.app`.

---

## 3. Configure Auth Providers (Firebase Console)

Open **Firebase Console → Authentication → Sign-in method**:

1. **Email/Password**: Toggle **Enable** (leave Email link optional).
2. **Google (Gmail)**: Toggle **Enable**, set the public-facing name and support email, and save.
3. **Apple (`apple.com`)**:
   - Requires an **Apple Developer Program** account.
   - In Apple Developer Portal → **Certificates, Identifiers & Profiles**:
     1. Register an **App ID** with *Sign in with Apple* enabled.
     2. Register a **Services ID** (e.g. `com.yourorg.rulersandruin.web`), enable *Sign in with Apple*, and add:
        - **Domains**: `<your-project-id>.firebaseapp.com` and `<your-project-id>.web.app`
        - **Return URL**: `https://<your-project-id>.firebaseapp.com/__/auth/handler`
     3. Create a **Sign in with Apple Key** and download the `.p8` file (keep it out of git!).
   - In Firebase Console → Authentication → Apple → paste your **Services ID**, **Apple Team ID**, **Key ID**, and `.p8` private key.
4. **Authorized Domains**: Ensure `localhost`, `<your-project-id>.web.app`, and `<your-project-id>.firebaseapp.com` are listed under **Authentication → Settings → Authorized domains**.

---

## 4. Enable Google Cybersecurity Stack (App Check + reCAPTCHA Enterprise)

1. In **Google Cloud Console → Security → reCAPTCHA Enterprise**, create a **Website** score-based key for `<your-project-id>.web.app` (and `localhost` for dev).
2. Copy the Site Key into `.env.local`:
   ```env
   VITE_RECAPTCHA_ENTERPRISE_KEY=6L...
   ```
3. In **Firebase Console → App Check → Apps**, register your Web App with **reCAPTCHA Enterprise** using the same key, then enforce App Check for **Cloud Firestore**, **Cloud Storage**, and **Authentication** (once verified in Monitoring mode).
4. Rebuild and redeploy Hosting:
   ```bash
   npm run build && npx firebase deploy --only hosting
   ```
5. *(Optional Enterprise / Blaze hardening)*:
   - Upgrade Firebase Auth to **Identity Platform** for MFA, blocking functions, and audit logs.
   - Front custom domains with **Cloud Load Balancing + Google Cloud Armor** WAF policies for DDoS/rate-limiting protection.
   - Follow **IAM least privilege**: restrict project Owner role and deploy from CI using Workload Identity Federation rather than long-lived service account JSON keys.
