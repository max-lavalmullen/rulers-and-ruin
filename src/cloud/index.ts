// ============================================================================
// Google Cloud / Firebase / Auth / Cloud Saves / Achievements / Multiplayer API
// ============================================================================

export {
  getFirebaseConfig,
  getFirebaseRuntime,
  isFirebaseConfigured,
  resetFirebaseRuntimeForTests,
} from './firebase';

export {
  getAppEnv,
  getCloudSecurityStatus,
  getDevAllowedEmails,
  getDevRestrictionMessage,
  initCloudServices,
  isUserAllowedInCurrentEnv,
  mapFirebaseError,
  sanitizeDisplayName,
  sanitizeSaveId,
  sanitizeSaveLabel,
  validateEmail,
  validatePassword,
  type AppEnv,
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

export {
  loadUserAchievements,
  syncAchievementsToCloud,
  syncUserAchievements,
  unlockUserAchievement,
} from './achievementsService';

export {
  createMultiplayerRoom,
  enqueueMultiplayerCommand,
  joinMultiplayerRoom,
  leaveMultiplayerRoom,
  listPublicMultiplayerRooms,
  publishMultiplayerSnapshot,
  sendMultiplayerChat,
  startMultiplayerRoom,
  subscribeToMultiplayerChat,
  subscribeToMultiplayerCommands,
  subscribeToMultiplayerRoom,
  updateMultiplayerPlayer,
} from './multiplayerService';
