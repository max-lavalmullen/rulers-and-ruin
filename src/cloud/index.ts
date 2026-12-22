// ============================================================================
// Google Cloud / Firebase / Auth / Cloud Saves / Cybersecurity Public API
// ============================================================================

export {
  getFirebaseConfig,
  getFirebaseRuntime,
  isFirebaseConfigured,
  resetFirebaseRuntimeForTests,
} from './firebase';

export {
  getCloudSecurityStatus,
  initCloudServices,
  mapFirebaseError,
  sanitizeDisplayName,
  sanitizeSaveId,
  sanitizeSaveLabel,
  validateEmail,
  validatePassword,
} from './security';

export {
  attachEmailToAccount,
  linkAuthProvider,
  sendPasswordReset,
  sendVerificationEmail,
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signOutCloud,
  signUpWithEmail,
  subscribeToAuthChanges,
  unlinkAuthProvider,
} from './authService';

export {
  deleteCloudSave,
  listCloudSaves,
  loadCampaignFromCloud,
  saveCampaignToCloud,
} from './cloudSaveService';
