import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
  getDocFromServer,
  onSnapshot,
  runTransaction,
  Unsubscribe,
} from 'firebase/firestore';
import {
  WebsiteSettings,
  Category,
  HeroBannerSlide,
  CourierConfig,
  Product,
  PaymentSettings,
  DeliverySettings,
  Order,
  OrderAuditLogEntry,
  CartItem,
  BundleOffer,
  ReturnPolicySettings,
  SeoSettings,
  Coupon,
  LiveChatSettings,
  HomepageSectionConfig,
  OrderSettings,
  StaffAccount,
  RegisteredCustomer,
  UnifiedConversation,
  HelpCenterSettings,
  TrustSectionSettings,
} from '../types';
import { getAvailableStock } from '../utils/inventory';
import {
  calculateDeliveryFee,
  getEffectiveFreeDeliveryThreshold,
  inferDeliveryZone,
  CouponValidationItem,
  expandOrderItemsForStock,
  isBundleCartItem,
  normalizeBangladeshiPhone,
  normalizeCouponCode,
  resolveCartItemPricing,
  resolveConfiguredDeliveryFees,
  validateCoupon,
} from '../utils/cart';
import {
  buildPublicOrderTrackingDoc,
  computeOrderTrackingHash,
} from '../utils/tracking';
import firebaseConfigJson from '../../firebase-applet-config.json';

// Project Configuration matching existing Firebase Project
export const FIREBASE_PROJECT_INFO = {
  projectName: 'JotPotShop',
  projectId: firebaseConfigJson.projectId || 'jotpotshop',
  projectNumber: '212800812582',
  databaseId:
    firebaseConfigJson.firestoreDatabaseId ||
    'ai-studio-jotpotshop-389ae0a3-7bb3-43e0-a886-7d4d77268b7f',
  storageBucket: 'jotpotshop (Cloudflare R2)',
  authDomain: firebaseConfigJson.authDomain || 'jotpotshop.firebaseapp.com',
};

const firebaseConfig = {
  apiKey:
    firebaseConfigJson.apiKey ||
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyBUJe07PaPGB0GpJIrjz_DKO2tMVtI4Bqg',
  authDomain:
    firebaseConfigJson.authDomain ||
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'jotpotshop.firebaseapp.com',
  projectId:
    firebaseConfigJson.projectId ||
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    'jotpotshop',
  storageBucket:
    firebaseConfigJson.storageBucket ||
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'jotpotshop.firebasestorage.app',
  messagingSenderId:
    firebaseConfigJson.messagingSenderId ||
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    '212800812582',
  appId:
    firebaseConfigJson.appId ||
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:212800812582:web:36b6825ec775fa025f58e7',
};

// Initialize Firebase App singleton safely
export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Authentication
export const auth: Auth = getAuth(app);

// Initialize Cloud Firestore with specified database ID
export const db: Firestore = getFirestore(
  app,
  firebaseConfigJson.firestoreDatabaseId ||
    import.meta.env.VITE_FIREBASE_DATABASE_ID ||
    'ai-studio-jotpotshop-389ae0a3-7bb3-43e0-a886-7d4d77268b7f'
);

// Structured Firestore Error & Telemetry Definitions
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface FirestoreWriteResult {
  success: boolean;
  error?: string;
  code?: string;
}

export interface FetchDocResult<T> {
  data: T | null;
  exists: boolean;
  error?: string;
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  recordDatabaseError(error);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function logFirestoreOperationError(
  error: any,
  operationType: OperationType,
  path: string | null
): FirestoreWriteResult {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  recordDatabaseError(error);
  console.error('Firestore Operation Failed:', JSON.stringify(errInfo));
  const rawMsg = error?.message || String(error);
  const code = error?.code ? String(error.code) : undefined;
  return {
    success: false,
    error: rawMsg,
    code,
  };
}

export interface FirebaseConnectionDiagnostic {
  connected: boolean;
  timestamp: string;
  projectId: string;
  databaseId: string;
  storageBucket: string;
  authDomain: string;
  appInitialized: boolean;
  authStatus: string;
  authEmail?: string;
  firestoreStatus: string;
  storageStatus: string;
  lastReadTime: string;
  lastWriteTime: string;
  lastErrorMessage?: string;
  latencyMs?: number;
  message: string;
  error?: string;
}

let lastSuccessfulReadTime = new Date().toISOString();
let lastSuccessfulWriteTime = '';
let lastFirebaseErrorMsg = '';

export function recordDatabaseRead() {
  lastSuccessfulReadTime = new Date().toISOString();
}

export function recordDatabaseWrite() {
  lastSuccessfulWriteTime = new Date().toISOString();
}

export function recordDatabaseError(err: any) {
  lastFirebaseErrorMsg = err instanceof Error ? err.message : String(err);
}

/**
 * Startup connectivity check against /test/connection
 */
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    recordDatabaseRead();
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

/**
 * Validates connection to Firestore backend, Auth, and Storage status.
 * Never exposes passwords or private API secrets.
 */
export async function testFirebaseConnection(): Promise<FirebaseConnectionDiagnostic> {
  const startTime = Date.now();
  const isAppInit = Boolean(app && app.name);
  const currentAuthUser = auth.currentUser;
  const authStatus = currentAuthUser
    ? `Authenticated (${currentAuthUser.email || currentAuthUser.uid})`
    : 'Not signed in';

  let firestoreConnected = false;
  let firestoreStatus = 'Connecting...';
  let latency = 0;
  let errorMsg: string | undefined = undefined;

  try {
    const testDocRef = doc(db, 'test', 'connection');
    await getDocFromServer(testDocRef);
    latency = Date.now() - startTime;
    firestoreConnected = true;
    firestoreStatus = `Connected (Latency: ${latency}ms)`;
    recordDatabaseRead();
  } catch (error: any) {
    latency = Date.now() - startTime;
    const msg = error instanceof Error ? error.message : String(error);
    recordDatabaseError(error);

    if (!msg.includes('offline') && !msg.includes('permission-denied')) {
      firestoreConnected = true;
      firestoreStatus = `Connected (${latency}ms)`;
      recordDatabaseRead();
    } else {
      firestoreConnected = false;
      firestoreStatus = msg.includes('permission-denied')
        ? 'Permission Denied'
        : 'Offline / Unreachable';
      errorMsg = msg;
    }
  }

  let r2StorageStatus = 'Cloudflare R2 (Checking...)';
  try {
    const r2Res = await fetch('/api/storage/status', { method: 'GET' });
    if (r2Res.ok) {
      const r2Data = (await r2Res.json()) as {
        ok?: boolean;
        bucketName?: string;
        bindingType?: string;
      };
      r2StorageStatus = r2Data.ok
        ? `Cloudflare R2 (${r2Data.bucketName || 'jotpotshop'})`
        : 'Cloudflare R2 (Worker Unreachable)';
    } else {
      r2StorageStatus = `Cloudflare R2 (HTTP ${r2Res.status})`;
    }
  } catch {
    r2StorageStatus = 'Cloudflare R2 (Worker Endpoint Pending)';
  }

  return {
    connected: isAppInit && firestoreConnected,
    timestamp: new Date().toISOString(),
    projectId: FIREBASE_PROJECT_INFO.projectId,
    databaseId: FIREBASE_PROJECT_INFO.databaseId,
    storageBucket: FIREBASE_PROJECT_INFO.storageBucket,
    authDomain: FIREBASE_PROJECT_INFO.authDomain,
    appInitialized: isAppInit,
    authStatus,
    authEmail: currentAuthUser?.email || undefined,
    firestoreStatus,
    storageStatus: r2StorageStatus,
    lastReadTime: lastSuccessfulReadTime,
    lastWriteTime: lastSuccessfulWriteTime || 'N/A (Pending write)',
    lastErrorMessage: lastFirebaseErrorMsg || undefined,
    latencyMs: latency,
    message: firestoreConnected
      ? `Firebase active on project "${FIREBASE_PROJECT_INFO.projectId}" (${latency}ms) · Storage: Cloudflare R2`
      : `Firebase connection issue: ${errorMsg || 'Could not reach server'}`,
    error: errorMsg,
  };
}

export const STAFF_ALLOWLIST_EMAILS = [
  'mdmahmudulhashan0@gmail.com',
  'jotpotshop.official@gmail.com',
  'admin.nusrat@jotpotshop.com',
  'manager.mahmud@jotpotshop.com',
  'staff.sultana@jotpotshop.com',
];

export const MASTER_SUPER_ADMIN_EMAIL = 'mdmahmudulhashan0@gmail.com';

export function isCurrentUserStaffEmail(): boolean {
  const email = auth.currentUser?.email?.toLowerCase().trim() || '';
  if (!email) return false;
  if (STAFF_ALLOWLIST_EMAILS.includes(email)) return true;
  return false;
}

export async function isCurrentUserVerifiedStaff(): Promise<boolean> {
  if (!auth.currentUser) return false;
  if (isCurrentUserStaffEmail()) return true;
  try {
    const staffSnap = await getDoc(doc(db, 'staff', auth.currentUser.uid));
    if (staffSnap.exists()) {
      const data = staffSnap.data();
      return (
        data?.isActive !== false &&
        ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF'].includes(data?.role)
      );
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Ensures /staff/{uid} document exists (without password) for RBAC Firestore rule checks.
 */
export async function syncStaffUidDocToFirestore(
  uid: string,
  staff: Partial<StaffAccount> & { email: string; role: StaffAccount['role'] }
): Promise<void> {
  if (!uid || !staff?.email) return;
  try {
    const cleanStaff = stripPasswords({
      id: staff.id || uid,
      uid,
      name: staff.name || staff.email.split('@')[0],
      email: staff.email.toLowerCase().trim(),
      phone: staff.phone || '',
      role: staff.role,
      isActive: staff.isActive !== false,
      lastLogin: staff.lastLogin || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, 'staff', uid), cleanFirestorePayload(cleanStaff), { merge: true });
    recordDatabaseWrite();
  } catch (err) {
    console.warn('Could not sync /staff/{uid} record:', err);
  }
}

/**
 * Provisions a new Firebase Auth account for a staff user using an isolated secondary app
 * so the currently signed-in Super Admin is not signed out.
 */
export async function provisionStaffFirebaseAccount(
  staff: Omit<StaffAccount, 'id' | 'lastLogin'>
): Promise<{ uid?: string; error?: string }> {
  const email = staff.email.trim().toLowerCase();
  const password = (staff.password || '').trim();
  if (!email || !password || password.length < 6) {
    return { error: 'বৈধ ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড প্রয়োজন।' };
  }

  let secondaryApp: FirebaseApp | null = null;
  try {
    const appName = 'jps-staff-provisioner';
    secondaryApp =
      getApps().find(a => a.name === appName) || initializeApp(firebaseConfig, appName);
    const secondaryAuth = getAuth(secondaryApp);
    let uid = '';
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
      uid = cred.user.uid;
    } catch (createErr: any) {
      if (createErr?.code === 'auth/email-already-in-use') {
        try {
          const signCred = await signInWithEmailAndPassword(secondaryAuth, email, password);
          uid = signCred.user.uid;
        } catch {
          // Account exists with another password; staff can sign in with existing password
        }
      } else {
        return { error: createErr?.message || 'Failed to provision staff Firebase account' };
      }
    } finally {
      await signOut(secondaryAuth).catch(() => {});
    }

    if (uid) {
      await syncStaffUidDocToFirestore(uid, {
        ...staff,
        id: uid,
        email,
        lastLogin: 'Never',
      });
    }
    return { uid };
  } catch (err: any) {
    return { error: err?.message || String(err) };
  }
}

/**
 * Interactive Admin/Staff Firebase Auth sign-in (used by Admin Login Portal).
 * Authenticates via Firebase Auth directly and verifies staff role.
 */
export async function signInStaffWithFirebaseAuth(
  email: string,
  password: string
): Promise<{ success: boolean; user?: User; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPass = password.trim();
  if (!cleanEmail || !cleanPass) {
    return { success: false, error: 'অনুগ্রহ করে ইমেইল এবং পাসওয়ার্ড দিন।' };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, cleanPass);
    return { success: true, user: cred.user };
  } catch (err: any) {
    return { success: false, error: err?.message || 'ভুল ইমেইল অথবা পাসওয়ার্ড!' };
  }
}

/**
 * Ensures a valid authenticated Firebase Auth session with staff/admin privileges.
 * Used before admin/staff Firestore writes so rules succeed cleanly.
 */
export async function ensureAdminFirebaseAuthSession(
  targetEmail?: string,
  providedPassword?: string
): Promise<User | null> {
  try {
    const current = auth.currentUser;
    const cleanTargetEmail = (targetEmail || MASTER_SUPER_ADMIN_EMAIL).toLowerCase().trim();

    if (current && current.email) {
      const currentEmail = current.email.toLowerCase();
      if (currentEmail === cleanTargetEmail) {
        return current;
      }
      if (STAFF_ALLOWLIST_EMAILS.includes(currentEmail)) {
        return current;
      }
      // Check if current UID has an active /staff/{uid} doc
      try {
        const staffDoc = await getDoc(doc(db, 'staff', current.uid));
        if (
          staffDoc.exists() &&
          staffDoc.data()?.isActive !== false &&
          ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF'].includes(staffDoc.data()?.role)
        ) {
          return current;
        }
      } catch {
        // Ignore lookup errors and continue fallback checks
      }
    }

    if (!providedPassword) {
      return auth.currentUser;
    }

    const cred = await signInWithEmailAndPassword(auth, cleanTargetEmail, providedPassword);
    return cred.user;
  } catch (err) {
    console.warn('ensureAdminFirebaseAuthSession notice:', err);
    return auth.currentUser;
  }
}

export function subscribeToFirebaseAuthState(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export function getCurrentFirebaseUid(): string {
  return auth.currentUser?.uid || '';
}

/**
 * Validates SVG content to avoid malicious script tags or unsafe payloads
 */
export function isSafeSvg(svgContent: string): boolean {
  const lower = svgContent.toLowerCase();
  const dangerousPatterns = [
    '<script',
    'javascript:',
    'onload=',
    'onerror=',
    'onclick=',
    'eval(',
    '<foreignobject',
  ];
  return !dangerousPatterns.some(p => lower.includes(p));
}

/**
 * Converts File to Base64 data URL for fallback resilience
 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Resizes and compresses image to lightweight data URL (well under Firestore's 1MB doc limit)
 */
export function compressImage(file: File, maxDim = 400, quality = 0.75): Promise<string> {
  return new Promise(resolve => {
    if (file.type.includes('svg') || file.name.toLowerCase().endsWith('.svg')) {
      fileToDataUrl(file)
        .then(dataUrl => {
          if (dataUrl.length > 150000) {
            resizeDataUrl(dataUrl, maxDim, quality).then(resolve).catch(() => resolve(dataUrl));
          } else {
            resolve(dataUrl);
          }
        })
        .catch(() => resolve(''));
      return;
    }

    const img = new Image();
    const reader = new FileReader();
    reader.onload = e => {
      img.src = e.target?.result as string;
    };
    reader.onerror = () => {
      fileToDataUrl(file).then(resolve).catch(() => resolve(''));
    };

    img.onload = () => {
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(width, 1);
      canvas.height = Math.max(height, 1);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        try {
          let dataUrl =
            canvas.toDataURL('image/webp', quality) || canvas.toDataURL('image/jpeg', quality);
          if (!dataUrl || dataUrl.length > 120000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.65);
          }
          resolve(dataUrl);
        } catch {
          resolve(img.src);
        }
      } else {
        resolve(img.src);
      }
    };
    img.onerror = () => {
      fileToDataUrl(file).then(resolve).catch(() => resolve(''));
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Resizes an existing base64 data URL to ensure it never exceeds Firestore document limits
 */
export function resizeDataUrl(dataUrl: string, maxDim = 320, quality = 0.7): Promise<string> {
  return new Promise(resolve => {
    if (!dataUrl || !dataUrl.startsWith('data:')) {
      resolve(dataUrl || '');
      return;
    }

    if (dataUrl.length < 60000) {
      resolve(dataUrl);
      return;
    }

    const img = new Image();
    img.onload = () => {
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(width, 1);
      canvas.height = Math.max(height, 1);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        try {
          let compressed =
            canvas.toDataURL('image/webp', quality) || canvas.toDataURL('image/jpeg', quality);
          if (!compressed || compressed.length > 80000) {
            compressed = canvas.toDataURL('image/jpeg', 0.6);
          }
          resolve(compressed);
        } catch {
          resolve(dataUrl);
        }
      } else {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}



/**
 * Recursively removes `password` keys so plaintext passwords NEVER persist in Firestore.
 */
export function stripPasswords<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map(item => stripPasswords(item)) as unknown as T;
  }
  if (typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, any> = {};
    for (const [key, val] of Object.entries(value)) {
      if (key === 'password' || key === 'plainPassword') continue;
      out[key] = stripPasswords(val);
    }
    return out as T;
  }
  return value;
}

/**
 * Recursively cleans any object or array before committing to Cloud Firestore.
 */
export function cleanFirestorePayload<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter(item => item !== undefined)
      .map(item => cleanFirestorePayload(item)) as unknown as T;
  }
  if (typeof value === 'object' && !(value instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [key, val] of Object.entries(value)) {
      if (val !== undefined) {
        const cleanedVal = cleanFirestorePayload(val);
        if (cleanedVal !== undefined) {
          cleaned[key] = cleanedVal;
        }
      }
    }
    return cleaned as T;
  }
  return value;
}

export function findUndefinedPathsInPayload(data: any, currentPath = ''): string[] {
  if (data === undefined) return [currentPath || 'ROOT'];
  if (data === null || typeof data !== 'object') return [];
  const found: string[] = [];
  if (Array.isArray(data)) {
    data.forEach((item, idx) => {
      found.push(...findUndefinedPathsInPayload(item, `${currentPath}[${idx}]`));
    });
  } else {
    for (const [key, val] of Object.entries(data)) {
      const p = currentPath ? `${currentPath}.${key}` : key;
      if (val === undefined) {
        found.push(p);
      } else if (typeof val === 'object' && val !== null) {
        found.push(...findUndefinedPathsInPayload(val, p));
      }
    }
  }
  return found;
}

/**
 * Safe existence-aware fetch for settings documents so callers can distinguish
 * a genuinely missing document from a permission or offline error.
 */
export async function fetchSettingDocSafe<T>(settingId: string): Promise<FetchDocResult<T>> {
  try {
    const docRef = doc(db, 'settings', settingId);
    const docSnap = await getDoc(docRef);
    recordDatabaseRead();
    if (docSnap.exists()) {
      return { data: docSnap.data() as T, exists: true };
    }
    return { data: null, exists: false };
  } catch (err: any) {
    recordDatabaseError(err);
    return {
      data: null,
      exists: false,
      error: err?.message || String(err),
    };
  }
}

/**
 * Saves Branding Settings to Cloud Firestore: collection "settings", doc "branding"
 */
export async function saveBrandingToFirestore(
  branding: Partial<WebsiteSettings>,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/branding';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'branding');

    let safeLogoUrl = branding.logoUrl;
    let safeMobileLogoUrl = branding.mobileLogoUrl;
    let safeFaviconUrl = branding.faviconUrl;

    if (safeLogoUrl && safeLogoUrl.startsWith('data:') && safeLogoUrl.length > 30000) {
      safeLogoUrl = await resizeDataUrl(safeLogoUrl, 260, 0.65);
      if (safeLogoUrl.length > 80000) {
        safeLogoUrl = await resizeDataUrl(safeLogoUrl, 180, 0.5);
      }
    }
    if (safeMobileLogoUrl && safeMobileLogoUrl.startsWith('data:') && safeMobileLogoUrl.length > 20000) {
      safeMobileLogoUrl = await resizeDataUrl(safeMobileLogoUrl, 160, 0.6);
      if (safeMobileLogoUrl.length > 50000) {
        safeMobileLogoUrl = await resizeDataUrl(safeMobileLogoUrl, 120, 0.45);
      }
    }
    if (safeFaviconUrl && safeFaviconUrl.startsWith('data:') && safeFaviconUrl.length > 10000) {
      safeFaviconUrl = await resizeDataUrl(safeFaviconUrl, 48, 0.6);
      if (safeFaviconUrl.length > 30000) {
        safeFaviconUrl = await resizeDataUrl(safeFaviconUrl, 32, 0.4);
      }
    }

    const payload: Record<string, any> = cleanFirestorePayload({
      ...branding,
      ...(safeLogoUrl !== undefined ? { logoUrl: safeLogoUrl } : {}),
      ...(safeMobileLogoUrl !== undefined ? { mobileLogoUrl: safeMobileLogoUrl } : {}),
      ...(safeFaviconUrl !== undefined ? { faviconUrl: safeFaviconUrl } : {}),
      updatedAt: new Date().toISOString(),
      updatedBy: adminUserEmail,
      projectId: FIREBASE_PROJECT_INFO.projectId,
    });

    const payloadBytes = new Blob([JSON.stringify(payload)]).size;
    if (payloadBytes > 400000) {
      ['logoUrl', 'mobileLogoUrl', 'faviconUrl'].forEach(key => {
        if (typeof payload[key] === 'string' && payload[key].startsWith('data:')) {
          if (payload[key].length > 100000) {
            payload[key] = '';
          }
        }
      });
    }

    await setDoc(docRef, payload, { merge: true });
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchBrandingFromFirestore(): Promise<Partial<WebsiteSettings> | null> {
  const res = await fetchSettingDocSafe<Partial<WebsiteSettings>>('branding');
  return res.exists ? res.data : null;
}

export function subscribeToBranding(
  onUpdate: (branding: Partial<WebsiteSettings>) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'branding');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as Partial<WebsiteSettings>);
      }
    },
    error => {
      console.warn('Branding live subscription error:', error);
    }
  );
}

/**
 * Categories CRUD persistence
 */
export async function saveCategoriesToFirestore(
  categories: Category[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/categories';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'categories');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: categories,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchCategoriesFromFirestore(): Promise<Category[] | null> {
  const res = await fetchSettingDocSafe<{ items?: Category[] }>('categories');
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

/**
 * Hero Banners CRUD persistence
 */
export async function saveHeroBannersToFirestore(
  banners: HeroBannerSlide[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/hero_banners';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'hero_banners');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: banners,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchHeroBannersFromFirestore(): Promise<HeroBannerSlide[] | null> {
  const res = await fetchSettingDocSafe<{ items?: HeroBannerSlide[] }>('hero_banners');
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

export function subscribeToHeroBanners(
  onUpdate: (banners: HeroBannerSlide[]) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'hero_banners');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists()) {
        const data = snapshot.data() as { items?: HeroBannerSlide[] };
        if (Array.isArray(data?.items)) {
          onUpdate(data.items);
        }
      }
    },
    error => {
      console.warn('Hero banners live subscription error:', error);
    }
  );
}

/**
 * Couriers persistence (staff/admin restricted)
 */
export async function saveCouriersToFirestore(
  couriers: CourierConfig[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/couriers';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'couriers');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: couriers,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchCouriersFromFirestore(): Promise<CourierConfig[] | null> {
  const res = await fetchSettingDocSafe<{ items?: CourierConfig[] }>('couriers');
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

export function subscribeToCouriers(
  onUpdate: (couriers: CourierConfig[]) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'couriers');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists() && Array.isArray(snapshot.data()?.items)) {
        onUpdate(snapshot.data().items as CourierConfig[]);
      }
    },
    error => {
      console.warn('Couriers live subscription error:', error);
    }
  );
}

/**
 * Payment Settings persistence
 */
export async function savePaymentSettingsToFirestore(
  settings: PaymentSettings,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/payment';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'payment');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchPaymentSettingsFromFirestore(): Promise<PaymentSettings | null> {
  const res = await fetchSettingDocSafe<PaymentSettings>('payment');
  return res.exists ? res.data : null;
}

export function subscribeToPaymentSettings(
  onUpdate: (settings: PaymentSettings) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'payment');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as PaymentSettings);
      }
    },
    error => {
      console.warn('Payment settings live subscription error:', error);
    }
  );
}

/**
 * Delivery Settings persistence
 */
export async function saveDeliverySettingsToFirestore(
  settings: DeliverySettings,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/delivery';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'delivery');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchDeliverySettingsFromFirestore(): Promise<DeliverySettings | null> {
  const res = await fetchSettingDocSafe<DeliverySettings>('delivery');
  return res.exists ? res.data : null;
}

export function subscribeToDeliverySettings(
  onUpdate: (settings: DeliverySettings) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'delivery');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as DeliverySettings);
      }
    },
    error => {
      console.warn('Delivery settings live subscription error:', error);
    }
  );
}

/**
 * Sanitizes raw product items from Firestore
 */
export function sanitizeProductRecords(rawItems: any[]): Product[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map(item => {
    let sanitizedVariantStocks: Record<string, number> | undefined = undefined;
    if (item.variantStocks && typeof item.variantStocks === 'object') {
      const vStocks: Record<string, number> = {};
      for (const [key, val] of Object.entries(item.variantStocks)) {
        if (typeof val === 'number' && !isNaN(val)) {
          vStocks[key] = Math.max(0, Math.floor(val));
        } else {
          vStocks[key] = 0;
        }
      }
      if (Object.keys(vStocks).length > 0) {
        sanitizedVariantStocks = vStocks;
      }
    }

    const rawImagesList: string[] = Array.isArray(item.images)
      ? Array.from(
          new Set(
            item.images
              .filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
              .map((u: string) => u.trim())
          )
        )
      : [];

    let sanitizedProductImages: any[] | undefined = undefined;
    if (Array.isArray(item.productImages) && item.productImages.length > 0) {
      const seenUrls = new Set<string>();
      const cleanedMetas = item.productImages
        .filter((m: any) => m && typeof m === 'object' && typeof m.imageUrl === 'string' && m.imageUrl.trim().length > 0)
        .map((m: any, idx: number) => ({
          productId: String(m.productId || item.id || ''),
          imageId: String(m.imageId || `img_${idx}`),
          objectKey: String(m.objectKey || ''),
          imageUrl: String(m.imageUrl).trim(),
          ...(typeof m.thumbnailUrl === 'string' && m.thumbnailUrl.trim() ? { thumbnailUrl: m.thumbnailUrl.trim() } : {}),
          ...(typeof m.thumbnailKey === 'string' && m.thumbnailKey.trim() ? { thumbnailKey: m.thumbnailKey.trim() } : {}),
          displayOrder: typeof m.displayOrder === 'number' && Number.isFinite(m.displayOrder) ? m.displayOrder : idx,
          isPrimary: Boolean(m.isPrimary),
          uploadedAt: typeof m.uploadedAt === 'string' ? m.uploadedAt : new Date().toISOString(),
          ...(typeof m.contentType === 'string' ? { contentType: m.contentType } : {}),
          ...(typeof m.fileSize === 'number' ? { fileSize: m.fileSize } : {}),
          ...(typeof m.width === 'number' ? { width: m.width } : {}),
          ...(typeof m.height === 'number' ? { height: m.height } : {}),
          ...(typeof m.sourceHash === 'string' ? { sourceHash: m.sourceHash } : {}),
        }))
        .sort((a: any, b: any) => a.displayOrder - b.displayOrder)
        .filter((m: any) => {
          if (seenUrls.has(m.imageUrl)) return false;
          seenUrls.add(m.imageUrl);
          return true;
        })
        .slice(0, 10);

      if (cleanedMetas.length > 0) {
        const hasPrimary = cleanedMetas.some((m: any) => m.isPrimary);
        sanitizedProductImages = cleanedMetas.map((m: any, idx: number) => ({
          ...m,
          displayOrder: idx,
          isPrimary: hasPrimary ? m.isPrimary && cleanedMetas.findIndex((x: any) => x.isPrimary) === idx : idx === 0,
        }));
      }
    }

    const finalImages =
      sanitizedProductImages && sanitizedProductImages.length > 0
        ? [
            ...sanitizedProductImages.filter((m: any) => m.isPrimary).map((m: any) => m.imageUrl),
            ...sanitizedProductImages.filter((m: any) => !m.isPrimary).map((m: any) => m.imageUrl),
          ]
        : rawImagesList.slice(0, 10);

    const sanitized: any = {
      ...cleanFirestorePayload(item),
      images: finalImages,
      isPublished: item.isPublished !== false,
      stock:
        typeof item.stock === 'number' && !isNaN(item.stock)
          ? Math.max(0, Math.floor(item.stock))
          : 0,
      lowStockThreshold:
        typeof item.lowStockThreshold === 'number' && !isNaN(item.lowStockThreshold)
          ? item.lowStockThreshold
          : 5,
    };

    if (sanitizedProductImages) {
      sanitized.productImages = sanitizedProductImages;
    } else {
      delete sanitized.productImages;
    }

    if (sanitizedVariantStocks) {
      sanitized.variantStocks = sanitizedVariantStocks;
    } else {
      delete sanitized.variantStocks;
    }

    return cleanFirestorePayload(sanitized) as Product;
  });
}

/**
 * Products Catalog persistence
 */
export async function saveProductsToFirestore(
  products: Product[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/products_catalog';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'products_catalog');
    const sanitizedProducts = cleanFirestorePayload(sanitizeProductRecords(products));
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: sanitizedProducts,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function saveSingleProductToFirestore(
  product: Product,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = `products/${product.id}`;
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'products', product.id);
    const sanitized = cleanFirestorePayload(sanitizeProductRecords([product])[0]);
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...sanitized,
        deleted: false,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function deleteSingleProductFromFirestore(
  productId: string,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = `products/${productId}`;
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'products', productId);
    await deleteDoc(docRef);
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.DELETE, path);
  }
}

export async function fetchProductsFromFirestore(): Promise<Product[] | null> {
  const res = await fetchSettingDocSafe<{ items?: any[] }>('products_catalog');
  if (res.exists && Array.isArray(res.data?.items)) {
    return sanitizeProductRecords(res.data!.items);
  }
  return null;
}

/**
 * Fetches a single product directly from Firestore for reliable /product/:id deep links & page refresh.
 * Checks /products/{productId} first, then falls back to /settings/products_catalog.
 */
export async function fetchSingleProductFromFirestore(
  productId: string
): Promise<{ status: 'found'; product: Product } | { status: 'not_found' } | { status: 'error'; error: string }> {
  const cleanId = (productId || '').trim();
  if (!cleanId || cleanId.length > 128 || cleanId.includes('/') || cleanId.includes('..')) {
    return { status: 'not_found' };
  }

  let readError: string | null = null;

  try {
    const snap = await getDoc(doc(db, 'products', cleanId));
    recordDatabaseRead();
    if (snap.exists()) {
      const data = snap.data();
      if (data && data.deleted !== true) {
        const sanitized = sanitizeProductRecords([{ ...data, id: data.id || snap.id }]);
        if (sanitized.length > 0) {
          return { status: 'found', product: sanitized[0] };
        }
      } else {
        return { status: 'not_found' };
      }
    }
  } catch (err: any) {
    readError = err?.message || 'Firestore product read error';
    recordDatabaseError(err);
  }

  // Fallback to catalog document (also matches slug if used)
  try {
    const catalog = await fetchProductsFromFirestore();
    if (catalog) {
      const matched = catalog.find(
        p => p.id === cleanId || (p.slug && p.slug.toLowerCase() === cleanId.toLowerCase())
      );
      if (matched) {
        return { status: 'found', product: matched };
      }
      return { status: 'not_found' };
    }
  } catch (err: any) {
    readError = err?.message || readError || 'Firestore catalog read error';
    recordDatabaseError(err);
  }

  if (readError) {
    return { status: 'error', error: readError };
  }
  return { status: 'not_found' };
}

export function subscribeToProducts(onUpdate: (products: Product[]) => void): Unsubscribe {
  const docRef = doc(db, 'settings', 'products_catalog');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists() && Array.isArray(snapshot.data()?.items)) {
        onUpdate(sanitizeProductRecords(snapshot.data().items));
      }
    },
    error => {
      console.warn('Products live subscription error:', error);
    }
  );
}

/**
 * Order Checkout:
 * - When executed by authenticated Staff/Admin: performs atomic runTransaction across
 *   orders/{id}, settings/orders_data, settings/products_catalog, and products/{id}.
 * - When executed by a regular Customer or Guest: verifies real-time stock against public
 *   settings/products_catalog and writes the order to /orders/{order.id} without touching
 *   admin-restricted collections (no Missing or insufficient permissions error!).
 */
export async function executeAtomicOrderCheckout(
  order: Order,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL,
  deliveryOption?: 'inside' | 'outside' | 'chattogram'
): Promise<{ success: boolean; order?: Order; error?: string }> {
  if (!order || typeof order !== 'object') {
    return { success: false, error: 'অর্ডারের তথ্য পাওয়া যায়নি।' };
  }
  if (!order.id || typeof order.id !== 'string') {
    return { success: false, error: 'অর্ডার আইডি অনুপস্থিত বা অবৈধ।' };
  }
  if (!order.customerName || !order.customerName.trim()) {
    return { success: false, error: 'গ্রাহকের নাম প্রদান করা আবশ্যক।' };
  }
  if (!order.phone || !order.phone.trim()) {
    return { success: false, error: 'গ্রাহকের মোবাইল নম্বর প্রদান করা আবশ্যক।' };
  }
  if (!order.address || !order.address.fullAddress || !order.address.district) {
    return { success: false, error: 'সম্পূর্ণ ডেলিভারি ঠিকানা এবং জেলা প্রদান করা আবশ্যক।' };
  }
  if (!Array.isArray(order.items) || order.items.length === 0) {
    return { success: false, error: 'শপিং ব্যাগে কোনো পণ্য নেই।' };
  }
  for (const ci of order.items) {
    if (!ci.product || !ci.product.id) {
      return { success: false, error: 'অর্ডারে অন্তর্ভুক্ত পণ্যের তথ্য অসম্পূর্ণ।' };
    }
    if (
      typeof ci.quantity !== 'number' ||
      !Number.isInteger(ci.quantity) ||
      ci.quantity <= 0 ||
      isNaN(ci.quantity)
    ) {
      return {
        success: false,
        error: `"${ci.product.nameBn || ci.product.name}": পণ্যের পরিমাণ সঠিক নয়।`,
      };
    }
  }

  // Helper to verify live catalog prices, bundle offers, stock, unpublished flags, coupons, and delivery fee
  const buildAuthoritativeOrder = (
    baseOrder: Order,
    dbProducts: Product[],
    dbCoupons: Coupon[],
    dbDelivery: DeliverySettings | null,
    dbBundles: BundleOffer[] = []
  ): { ok: true; order: Order } | { ok: false; error: string } => {
    const errors: string[] = [];
    const verifiedItems: CartItem[] = [];
    const couponMetaByIndex: Array<{ bundleProductIds?: string[]; bundleCategories?: string[] }> = [];
    const aggregatedProductDemand = new Map<string, number>();

    for (const cartItem of baseOrder.items) {
      if (isBundleCartItem(cartItem)) {
        const pricing = resolveCartItemPricing(cartItem, dbProducts, dbBundles, true);
        if (!pricing.existsInCatalog || !pricing.bundle) {
          errors.push(
            `"${pricing.displayNameBn || pricing.displayName}" (বান্ডেলটি আর উপলব্ধ নেই)`
          );
          continue;
        }
        if (pricing.isUnpublished) {
          errors.push(
            `"${pricing.displayNameBn || pricing.displayName}" (বর্তমানে বিক্রয়ের জন্য উপলব্ধ নয়)`
          );
          continue;
        }
        if (pricing.unitPrice <= 0) {
          errors.push(
            `"${pricing.displayNameBn || pricing.displayName}" (বান্ডেলের সঠিক মূল্য পাওয়া যায়নি)`
          );
          continue;
        }
        if (pricing.availableStock < cartItem.quantity) {
          const outText =
            pricing.outOfStockNames.length > 0
              ? ` (${pricing.outOfStockNames.join(', ')})`
              : '';
          errors.push(
            `"${pricing.displayNameBn || pricing.displayName}"${outText}: বর্তমানে মাত্র ${pricing.availableStock}টি বান্ডেল স্টকে আছে, কিন্তু ${cartItem.quantity}টি চাওয়া হয়েছে`
          );
          continue;
        }
        const liveBundle = pricing.bundle;
        for (const pid of liveBundle.productIds) {
          aggregatedProductDemand.set(pid, (aggregatedProductDemand.get(pid) || 0) + cartItem.quantity);
        }
        const primaryProd = pricing.bundleProducts[0] || pricing.product;
        verifiedItems.push({
          ...cartItem,
          product: cleanFirestorePayload({
            ...primaryProd,
            price: pricing.unitPrice,
          }) as Product,
          unitPrice: pricing.unitPrice,
          isBundle: true,
          bundleId: liveBundle.id,
          bundleTitle: liveBundle.title || pricing.displayName,
          bundleTitleBn: liveBundle.titleBn || pricing.displayNameBn,
          bundleProductIds: [...liveBundle.productIds],
          bundleRegularPrice: pricing.regularPrice,
          selectedColor: undefined,
          selectedSize: undefined,
        });
        couponMetaByIndex.push({
          bundleProductIds: [...liveBundle.productIds],
          bundleCategories: pricing.bundleProducts.map(p => p.category),
        });
        continue;
      }

      const liveProduct = dbProducts.find(p => p.id === cartItem.product.id);
      if (!liveProduct) {
        errors.push(`"${cartItem.product.nameBn || cartItem.product.name}" (পণ্যটি আর তালিকায় নেই)`);
        continue;
      }
      if (liveProduct.isPublished === false) {
        errors.push(`"${liveProduct.nameBn || liveProduct.name}" (বর্তমানে বিক্রয়ের জন্য উপলব্ধ নয়)`);
        continue;
      }
      const available = getAvailableStock(
        liveProduct,
        cartItem.selectedColor,
        cartItem.selectedSize
      );
      if (available < cartItem.quantity) {
        const variantDesc = [cartItem.selectedColor, cartItem.selectedSize]
          .filter(Boolean)
          .join(' / ');
        const variantText = variantDesc ? ` (${variantDesc})` : '';
        errors.push(
          `"${liveProduct.nameBn || liveProduct.name}"${variantText}: বর্তমানে মাত্র ${available}টি অবশিষ্ট আছে, কিন্তু ${cartItem.quantity}টি চাওয়া হয়েছে`
        );
        continue;
      }
      aggregatedProductDemand.set(
        liveProduct.id,
        (aggregatedProductDemand.get(liveProduct.id) || 0) + cartItem.quantity
      );
      const authoritativePrice = Math.max(0, Number(liveProduct.price) || 0);
      verifiedItems.push({
        ...cartItem,
        product: cleanFirestorePayload({ ...liveProduct, price: authoritativePrice }) as Product,
        unitPrice: authoritativePrice,
        isBundle: undefined,
        bundleId: undefined,
        bundleTitle: undefined,
        bundleTitleBn: undefined,
        bundleProductIds: undefined,
        bundleRegularPrice: undefined,
      });
      couponMetaByIndex.push({});
    }

    // Verify combined total stock across standalone items + bundle components sharing the same product ID
    if (errors.length === 0) {
      for (const [pid, totalRequired] of aggregatedProductDemand.entries()) {
        const liveProduct = dbProducts.find(p => p.id === pid);
        if (!liveProduct) continue;
        const totalAvailable = Math.max(0, Number(liveProduct.stock) || 0);
        if (totalAvailable < totalRequired) {
          errors.push(
            `"${liveProduct.nameBn || liveProduct.name}": বান্ডেল ও একক পণ্য মিলে মোট ${totalRequired}টি প্রয়োজন, কিন্তু স্টকে আছে ${totalAvailable}টি`
          );
        }
      }
    }

    if (errors.length > 0) {
      return { ok: false, error: errors.join(' • ') };
    }

    const subtotal = verifiedItems.reduce(
      (sum, item) =>
        sum +
        (typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
          ? item.unitPrice
          : Number(item.product.price) || 0) *
          item.quantity,
      0
    );

    let appliedCouponCode: string | undefined = undefined;
    let discount = 0;
    if (baseOrder.couponCode && baseOrder.couponCode.trim()) {
      const normalizedCode = normalizeCouponCode(baseOrder.couponCode);
      const matchedCoupon = dbCoupons.find(
        c => c.code && normalizeCouponCode(c.code) === normalizedCode
      );
      if (matchedCoupon) {
        const validationItems: CouponValidationItem[] = verifiedItems.map((vi, idx) => ({
          productId: vi.product.id,
          category: vi.product.category,
          bundleProductIds: couponMetaByIndex[idx]?.bundleProductIds,
          bundleCategories: couponMetaByIndex[idx]?.bundleCategories,
          price:
            typeof vi.unitPrice === 'number' && Number.isFinite(vi.unitPrice)
              ? vi.unitPrice
              : Number(vi.product.price) || 0,
          quantity: vi.quantity,
        }));
        const customerKey = (
          baseOrder.customerUid || normalizeBangladeshiPhone(baseOrder.phone) || ''
        ).trim();
        const couponCheck = validateCoupon(matchedCoupon, subtotal, {
          items: validationItems,
          customerKey,
        });
        if (couponCheck.valid && couponCheck.discount > 0) {
          discount = couponCheck.discount;
          appliedCouponCode = matchedCoupon.code;
        } else {
          return { ok: false, error: couponCheck.message };
        }
      } else {
        return { ok: false, error: 'দুঃখিত, এই কুপন কোডটি সঠিক নয় বা বর্তমানে কার্যকর নেই।' };
      }
    }

    const configuredFees = resolveConfiguredDeliveryFees(dbDelivery);
    if (!configuredFees.isConfigured) {
      return {
        ok: false,
        error:
          'ডেলিভারি চার্জ এখনো অ্যাডমিন প্যানেলে নির্ধারণ করা হয়নি। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
      };
    }

    // Delivery charge is derived strictly from the authoritative district & Firestore delivery settings
    const deliveryZone = inferDeliveryZone(baseOrder.address.district);
    const effectiveThreshold = getEffectiveFreeDeliveryThreshold(dbDelivery);
    const qualifiesByThreshold = effectiveThreshold > 0 && subtotal >= effectiveThreshold;
    const deliveryFee = calculateDeliveryFee(
      subtotal,
      baseOrder.address.district,
      undefined,
      dbDelivery,
      verifiedItems.length
    );

    const deliverySnapshot = {
      zone: deliveryZone,
      appliedFee: deliveryFee,
      chattogramFeeConfigured: configuredFees.chattogramFee ?? 0,
      outsideChattogramFeeConfigured: configuredFees.outsideChattogramFee ?? 0,
      freeDeliveryEnabled: effectiveThreshold > 0,
      freeDeliveryThresholdApplied: effectiveThreshold,
      chattogramFreeDeliveryOfferApplied: Boolean(
        deliveryZone === 'chattogram' && dbDelivery?.chattogramFreeDeliveryOffer
      ),
      qualifiesFreeDeliveryByThreshold: qualifiesByThreshold,
      capturedAt: new Date().toISOString(),
    };

    const totalAmount = Math.max(0, subtotal - discount + deliveryFee);

    // Website checkout strictly supports Cash on Delivery (COD) with initial Pending (Unpaid) status.
    // Historical non-COD orders remain untouched.
    const isWebsiteOrder = !baseOrder.orderSource || baseOrder.orderSource === 'Website';
    const paymentMethod = isWebsiteOrder ? ('cod' as const) : baseOrder.paymentMethod;
    const isManualPersonalPayment =
      paymentMethod !== 'cod' && baseOrder.paymentDetails?.accountType === 'Personal';
    const paymentStatus: 'Pending' | 'Paid' =
      isWebsiteOrder || paymentMethod === 'cod' || isManualPersonalPayment
        ? 'Pending'
        : baseOrder.paymentStatus === 'Paid'
        ? 'Paid'
        : 'Pending';

    return {
      ok: true,
      order: {
        ...baseOrder,
        items: verifiedItems,
        subtotal,
        discount,
        couponCode: appliedCouponCode,
        deliveryFee,
        totalAmount,
        paymentMethod,
        paymentStatus,
        paymentDetails: isWebsiteOrder ? undefined : baseOrder.paymentDetails,
        deliverySnapshot,
      },
    };
  };

  const isStaffSession = await isCurrentUserVerifiedStaff();

  // Customer / Guest direct checkout path (compatible with least-privilege rules)
  if (!isStaffSession) {
    try {
      const [catalogSnap, deliverySnap, bundlesSnap] = await Promise.all([
        getDoc(doc(db, 'settings', 'products_catalog')),
        getDoc(doc(db, 'settings', 'delivery')).catch(() => null),
        getDoc(doc(db, 'settings', 'bundles')).catch(() => null),
      ]);
      recordDatabaseRead();

      const dbProducts: Product[] =
        catalogSnap.exists() && Array.isArray(catalogSnap.data()?.items)
          ? sanitizeProductRecords(catalogSnap.data()!.items)
          : [];

      if (dbProducts.length === 0) {
        return {
          success: false,
          error: 'বর্তমানে স্টোরে কোনো পণ্য ক্যাটালগ পাওয়া যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।',
        };
      }

      const dbBundles: BundleOffer[] =
        bundlesSnap && bundlesSnap.exists() && Array.isArray(bundlesSnap.data()?.items)
          ? (bundlesSnap.data()!.items as BundleOffer[])
          : [];

      // Private exact-code single coupon lookup (never lists all coupons!)
      let dbCoupons: Coupon[] = [];
      if (order.couponCode && order.couponCode.trim()) {
        const exactCode = normalizeCouponCode(order.couponCode);
        if (exactCode) {
          const singleCouponSnap = await getDoc(doc(db, 'coupons', exactCode)).catch(() => null);
          if (singleCouponSnap && singleCouponSnap.exists()) {
            dbCoupons = [singleCouponSnap.data() as Coupon];
          }
        }
      }

      const dbDelivery: DeliverySettings | null =
        deliverySnap && deliverySnap.exists()
          ? (deliverySnap.data() as DeliverySettings)
          : null;

      const verified = buildAuthoritativeOrder(order, dbProducts, dbCoupons, dbDelivery, dbBundles);
      if (!verified.ok) {
        return { success: false, error: verified.error };
      }

      const orderRef = doc(db, 'orders', order.id);
      const authUid = auth.currentUser?.uid || '';
      const cleanOrderDoc = cleanFirestorePayload({
        ...verified.order,
        customerUid: authUid || order.customerUid || '',
        status: 'Pending' as const,
        syncedAt: new Date().toISOString(),
      });

      await setDoc(orderRef, cleanOrderDoc);
      recordDatabaseWrite();
      // Sync privacy-safe guest tracking index (no PII) keyed by SHA-256(orderId:phone)
      syncOrderTrackingDocToFirestore(cleanOrderDoc as Order).catch(trackErr => {
        console.warn('Guest tracking index sync warning:', trackErr);
      });
      return { success: true, order: cleanOrderDoc as Order };
    } catch (err: any) {
      // Handle idempotent duplicate order submission attempt cleanly without creating a second order
      const errCode = err?.code || '';
      if (errCode === 'permission-denied' || errCode === 'already-exists') {
        const existingCheck = await getDoc(doc(db, 'orders', order.id)).catch(() => null);
        if (existingCheck && existingCheck.exists()) {
          return { success: true, order: existingCheck.data() as Order };
        }
      }
      const errRes = logFirestoreOperationError(err, OperationType.CREATE, `orders/${order.id}`);
      return {
        success: false,
        error: `অর্ডার সংরক্ষণে সমস্যা হয়েছে: ${errRes.error || 'Firestore permission/network error'}`,
      };
    }
  }

  // Staff / Admin full atomic ledger + inventory deduction transaction
  try {
    const result = await runTransaction(db, async transaction => {
      const orderDocRef = doc(db, 'orders', order.id);
      const existingOrderSnap = await transaction.get(orderDocRef);

      const catalogRef = doc(db, 'settings', 'products_catalog');
      const catalogSnap = await transaction.get(catalogRef);

      const ordersDataRef = doc(db, 'settings', 'orders_data');
      const ordersDataSnap = await transaction.get(ordersDataRef);

      const couponsRef = doc(db, 'settings', 'coupons');
      const couponsSnap = await transaction.get(couponsRef);

      const deliveryRef = doc(db, 'settings', 'delivery');
      const deliverySnap = await transaction.get(deliveryRef);

      const bundlesRef = doc(db, 'settings', 'bundles');
      const bundlesSnap = await transaction.get(bundlesRef);

      if (existingOrderSnap.exists()) {
        return {
          success: true,
          order: existingOrderSnap.data() as Order,
        };
      }

      const dbProducts: Product[] =
        catalogSnap.exists() && Array.isArray(catalogSnap.data()?.items)
          ? sanitizeProductRecords(catalogSnap.data()!.items)
          : [];

      if (dbProducts.length === 0) {
        throw new Error('DATABASE_CATALOG_EMPTY');
      }

      const dbCoupons: Coupon[] =
        couponsSnap.exists() && Array.isArray(couponsSnap.data()?.items)
          ? (couponsSnap.data()!.items as Coupon[])
          : [];

      const dbDelivery: DeliverySettings | null = deliverySnap.exists()
        ? (deliverySnap.data() as DeliverySettings)
        : null;

      const dbBundles: BundleOffer[] =
        bundlesSnap.exists() && Array.isArray(bundlesSnap.data()?.items)
          ? (bundlesSnap.data()!.items as BundleOffer[])
          : [];

      const verified = buildAuthoritativeOrder(order, dbProducts, dbCoupons, dbDelivery, dbBundles);
      if (!verified.ok) {
        throw new Error(`INSUFFICIENT_STOCK: ${verified.error}`);
      }

      const authoritativeOrder = verified.order;
      const expandedDemands = expandOrderItemsForStock(authoritativeOrder.items);
      const touchedProductIds = new Set(expandedDemands.map(d => d.productId));

      const updatedProducts = dbProducts.map(p => {
        const itemsForProduct = expandedDemands.filter(d => d.productId === p.id);
        if (itemsForProduct.length === 0) {
          return cleanFirestorePayload(p);
        }

        let currentStock = p.stock;
        const updatedVariantStocks = p.variantStocks ? { ...p.variantStocks } : undefined;

        for (const item of itemsForProduct) {
          currentStock = Math.max(0, currentStock - item.quantity);

          if (updatedVariantStocks) {
            const color = item.selectedColor?.trim();
            const size = item.selectedSize?.trim();
            if (color && size && typeof updatedVariantStocks[`${color}-${size}`] === 'number') {
              updatedVariantStocks[`${color}-${size}`] = Math.max(
                0,
                updatedVariantStocks[`${color}-${size}`] - item.quantity
              );
            }
            if (color && typeof updatedVariantStocks[color] === 'number') {
              updatedVariantStocks[color] = Math.max(0, updatedVariantStocks[color] - item.quantity);
            }
            if (size && typeof updatedVariantStocks[size] === 'number') {
              updatedVariantStocks[size] = Math.max(0, updatedVariantStocks[size] - item.quantity);
            }
          }
        }

        const updated: any = { ...p, stock: currentStock };
        if (updatedVariantStocks && Object.keys(updatedVariantStocks).length > 0) {
          updated.variantStocks = updatedVariantStocks;
        } else {
          delete updated.variantStocks;
        }
        return cleanFirestorePayload(updated) as Product;
      });

      const cleanUpdatedProducts = cleanFirestorePayload(updatedProducts);
      transaction.set(
        catalogRef,
        cleanFirestorePayload({
          items: cleanUpdatedProducts,
          updatedAt: new Date().toISOString(),
          updatedBy: `Checkout #${authoritativeOrder.id}`,
          projectId: FIREBASE_PROJECT_INFO.projectId,
        }),
        { merge: true }
      );

      for (const productId of touchedProductIds) {
        const updatedP = cleanUpdatedProducts.find(p => p.id === productId);
        if (updatedP) {
          transaction.set(doc(db, 'products', updatedP.id), cleanFirestorePayload(updatedP), {
            merge: true,
          });
        }
      }

      const cleanOrderDoc = cleanFirestorePayload({
        ...authoritativeOrder,
        syncedAt: new Date().toISOString(),
      });
      transaction.set(orderDocRef, cleanOrderDoc);

      const existingOrders: Order[] =
        ordersDataSnap.exists() && Array.isArray(ordersDataSnap.data()?.items)
          ? ordersDataSnap.data()!.items
          : [];

      // Persist coupon usage increment when an order uses a valid coupon
      if (authoritativeOrder.couponCode && authoritativeOrder.discount > 0 && dbCoupons.length > 0) {
        const usedCode = normalizeCouponCode(authoritativeOrder.couponCode);
        const customerKey = (
          authoritativeOrder.customerUid ||
          normalizeBangladeshiPhone(authoritativeOrder.phone) ||
          ''
        ).trim();
        const updatedCoupons = dbCoupons.map(c => {
          if (normalizeCouponCode(c.code) !== usedCode) return cleanFirestorePayload(c);
          const nextUsageCount = (Number(c.usageCount) || 0) + 1;
          const nextCustomerUsage = { ...(c.customerUsage || {}) };
          if (customerKey) {
            nextCustomerUsage[customerKey] = (Number(nextCustomerUsage[customerKey]) || 0) + 1;
          }
          const updatedCoupon: Coupon = {
            ...c,
            code: usedCode,
            usageCount: nextUsageCount,
            customerUsage: Object.keys(nextCustomerUsage).length > 0 ? nextCustomerUsage : undefined,
            updatedAt: new Date().toISOString(),
          };
          transaction.set(
            doc(db, 'coupons', usedCode),
            cleanFirestorePayload(updatedCoupon),
            { merge: true }
          );
          return cleanFirestorePayload(updatedCoupon);
        });
        transaction.set(
          couponsRef,
          cleanFirestorePayload({
            items: updatedCoupons,
            updatedAt: new Date().toISOString(),
            updatedBy: `Checkout #${authoritativeOrder.id}`,
          }),
          { merge: true }
        );
      }

      transaction.set(
        ordersDataRef,
        cleanFirestorePayload({
          items: [
            cleanOrderDoc,
            ...existingOrders
              .filter(o => o.id !== authoritativeOrder.id)
              .map(o => cleanFirestorePayload(o)),
          ],
          updatedAt: new Date().toISOString(),
          updatedBy: adminUserEmail,
        }),
        { merge: true }
      );

      return { success: true, order: cleanOrderDoc as Order };
    });

    recordDatabaseWrite();
    if (result.success && result.order) {
      syncOrderTrackingDocToFirestore(result.order).catch(trackErr => {
        console.warn('Guest tracking index sync warning:', trackErr);
      });
    }
    return result;
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
    if (errorMsg.includes('INSUFFICIENT_STOCK:')) {
      return { success: false, error: errorMsg.replace('INSUFFICIENT_STOCK:', '').trim() };
    }
    recordDatabaseError(err);
    console.warn('Atomic order checkout transaction exception:', err);
    return {
      success: false,
      error: errorMsg.includes('DATABASE_CATALOG')
        ? 'ডেটাবেস ক্যাটালগ সাময়িকভাবে পাওয়া যায়নি।'
        : `অর্ডার প্রক্রিয়াকরণে সমস্যা হয়েছে: ${errorMsg}`,
    };
  }
}

/**
 * Orders CRUD (Staff ledger + individual /orders/{id} docs)
 */
export async function saveOrdersToFirestore(
  orders: Order[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/orders_data';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'orders_data');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: orders.map(o => cleanFirestorePayload(o)),
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function syncOrderTrackingDocToFirestore(
  order: Order
): Promise<FirestoreWriteResult> {
  if (!order?.id || !order?.phone) {
    return { success: false, error: 'Order ID and phone are required for tracking sync.' };
  }
  const normalizedPhone = normalizeBangladeshiPhone(order.phone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    return { success: false, error: 'Valid phone number is required for tracking sync.' };
  }
  let trackingKey = '';
  try {
    trackingKey = await computeOrderTrackingHash(order.id, normalizedPhone);
    const trackingRef = doc(db, 'order_tracking', trackingKey);
    if (order.isDeleted) {
      await deleteDoc(trackingRef);
      recordDatabaseWrite();
      return { success: true };
    }
    const payload = cleanFirestorePayload(buildPublicOrderTrackingDoc(order));
    await setDoc(trackingRef, payload);
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(
      err,
      OperationType.WRITE,
      `order_tracking/${trackingKey || order.id}`
    );
  }
}

export async function saveSingleOrderToFirestore(order: Order): Promise<FirestoreWriteResult> {
  const path = `orders/${order.id}`;
  try {
    const docRef = doc(db, 'orders', order.id);
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...order,
        syncedAt: new Date().toISOString(),
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    syncOrderTrackingDocToFirestore(order).catch(trackErr => {
      console.warn('Guest tracking index sync warning:', trackErr);
    });
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchOrdersFromFirestore(): Promise<Order[] | null> {
  const res = await fetchSettingDocSafe<{ items?: Order[] }>('orders_data');
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

export async function fetchOrdersCollectionFromFirestore(): Promise<Order[]> {
  try {
    const snap = await getDocs(collection(db, 'orders'));
    recordDatabaseRead();
    return snap.docs.map(d => d.data() as Order);
  } catch (err) {
    recordDatabaseError(err);
    return [];
  }
}

export async function fetchCustomerOrdersFromFirestore(uid: string): Promise<Order[]> {
  if (!uid) return [];
  try {
    const q = query(collection(db, 'orders'), where('customerUid', '==', uid));
    const snap = await getDocs(q);
    recordDatabaseRead();
    return snap.docs.map(d => d.data() as Order);
  } catch (err) {
    recordDatabaseError(err);
    return [];
  }
}

export function subscribeToOrders(onUpdate: (orders: Order[]) => void): Unsubscribe {
  const docRef = doc(db, 'settings', 'orders_data');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists() && Array.isArray(snapshot.data()?.items)) {
        onUpdate(snapshot.data().items as Order[]);
      }
    },
    error => {
      console.warn('Orders live subscription error:', error);
    }
  );
}

export function subscribeToOrdersCollection(onUpdate: (orders: Order[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'orders'),
    snapshot => {
      onUpdate(snapshot.docs.map(d => d.data() as Order));
    },
    error => {
      console.warn('Orders collection subscription error:', error);
    }
  );
}

export function subscribeToCustomerOrders(
  uid: string,
  onUpdate: (orders: Order[]) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), where('customerUid', '==', uid));
  return onSnapshot(
    q,
    snapshot => {
      onUpdate(snapshot.docs.map(d => d.data() as Order));
    },
    error => {
      console.warn('Customer orders subscription error:', error);
    }
  );
}

/**
 * Combo Bundles persistence
 */
export async function saveBundlesToFirestore(
  bundles: BundleOffer[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/bundles';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'bundles');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: bundles,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchBundlesFromFirestore(): Promise<BundleOffer[] | null> {
  const res = await fetchSettingDocSafe<{ items?: BundleOffer[] }>('bundles');
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

/**
 * Coupons persistence (Private: settings/coupons is Staff-only; /coupons/{CODE} allows exact-code get only)
 */
export async function saveCouponsToFirestore(
  coupons: Coupon[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL,
  deletedCodes: string[] = []
): Promise<FirestoreWriteResult> {
  const path = 'settings/coupons';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const normalizedCoupons = coupons
      .map(c =>
        cleanFirestorePayload({
          ...c,
          code: normalizeCouponCode(c.code),
          updatedAt: new Date().toISOString(),
          updatedBy: adminUserEmail,
        })
      )
      .filter(c => Boolean(c.code));

    const docRef = doc(db, 'settings', 'coupons');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: normalizedCoupons,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );

    // Mirror each coupon to /coupons/{UPPERCASE_CODE} for private exact-code lookup
    await Promise.all(
      normalizedCoupons.map(c =>
        setDoc(doc(db, 'coupons', c.code), cleanFirestorePayload(c), { merge: true })
      )
    );

    // Delete removed coupon docs from /coupons/{CODE}
    if (deletedCodes.length > 0) {
      await Promise.all(
        deletedCodes
          .map(code => normalizeCouponCode(code))
          .filter(Boolean)
          .map(code => deleteDoc(doc(db, 'coupons', code)).catch(() => undefined))
      );
    }

    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function validateCouponOnline(
  rawCode: string,
  subtotal: number,
  options?: {
    items?: CouponValidationItem[];
    customerKey?: string;
  }
): Promise<{
  valid: boolean;
  discount: number;
  message: string;
  messageEn: string;
  coupon: Coupon | null;
}> {
  const code = normalizeCouponCode(rawCode);
  if (!code) {
    return {
      valid: false,
      discount: 0,
      message: 'অনুগ্রহ করে একটি সঠিক কুপন কোড লিখুন।',
      messageEn: 'Please enter a valid coupon code.',
      coupon: null,
    };
  }

  // Primary path: trusted server-side validation API (/api/coupons/validate)
  try {
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        subtotal,
        items: options?.items,
        customerKey: options?.customerKey,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        valid?: boolean;
        discount?: number;
        message?: string;
        messageEn?: string;
        coupon?: Coupon | null;
      };
      if (typeof data?.valid === 'boolean') {
        return {
          valid: data.valid,
          discount: Number(data.discount) || 0,
          message: data.message || (data.valid ? 'কুপন প্রযোজ্য হয়েছে।' : 'কুপনটি সঠিক নয়।'),
          messageEn: data.messageEn || (data.valid ? 'Coupon applied.' : 'Invalid coupon.'),
          coupon: data.coupon || null,
        };
      }
    }
  } catch {
    // Fallback strictly to single exact-code Firestore doc lookup (NEVER list!)
  }

  try {
    const singleSnap = await getDoc(doc(db, 'coupons', code));
    recordDatabaseRead();
    if (!singleSnap.exists()) {
      return {
        valid: false,
        discount: 0,
        message: 'দুঃখিত, এই কুপন কোডটি সঠিক নয়।',
        messageEn: 'Sorry, this coupon code is invalid.',
        coupon: null,
      };
    }
    const coupon = singleSnap.data() as Coupon;
    const check = validateCoupon(coupon, subtotal, options);
    return {
      valid: check.valid,
      discount: check.discount,
      message: check.message,
      messageEn: check.messageEn,
      coupon: check.valid
        ? {
            code: coupon.code,
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            minPurchase: coupon.minPurchase,
            maxDiscount: coupon.maxDiscount,
            startDate: coupon.startDate,
            expiryDate: coupon.expiryDate,
            applicableProductIds: coupon.applicableProductIds,
            applicableCategories: coupon.applicableCategories,
            description: coupon.description,
            descriptionBn: coupon.descriptionBn,
            active: coupon.active,
          }
        : null,
    };
  } catch (err) {
    recordDatabaseError(err);
    return {
      valid: false,
      discount: 0,
      message: 'কুপন যাচাই করতে সমস্যা হচ্ছে। একটু পরে আবার চেষ্টা করুন।',
      messageEn: 'Could not verify coupon right now. Please try again.',
      coupon: null,
    };
  }
}

export async function fetchCouponsFromFirestore(): Promise<Coupon[] | null> {
  const res = await fetchSettingDocSafe<{ items?: Coupon[] }>('coupons');
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

/**
 * Immutable Order Audit Logs & Super Admin Soft/Permanent Delete
 */
export async function saveOrderAuditLogToFirestore(
  entry: OrderAuditLogEntry,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = `order_audit_logs/${entry.id}`;
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    await setDoc(doc(db, 'order_audit_logs', entry.id), cleanFirestorePayload(entry));
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.CREATE, path);
  }
}

export async function fetchOrderAuditLogsFromFirestore(): Promise<OrderAuditLogEntry[]> {
  try {
    const snap = await getDocs(collection(db, 'order_audit_logs'));
    recordDatabaseRead();
    return snap.docs
      .map(d => d.data() as OrderAuditLogEntry)
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  } catch (err) {
    recordDatabaseError(err);
    return [];
  }
}

export async function deleteOrderDocPermanentlyFromFirestore(
  orderId: string,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = `orders/${orderId}`;
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    await deleteDoc(doc(db, 'orders', orderId));
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.DELETE, path);
  }
}

export function subscribeToCoupons(onUpdate: (coupons: Coupon[]) => void): Unsubscribe {
  const docRef = doc(db, 'settings', 'coupons');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists() && Array.isArray(snapshot.data()?.items)) {
        onUpdate(snapshot.data().items as Coupon[]);
      }
    },
    error => {
      console.warn('Coupons live subscription error:', error);
    }
  );
}

/**
 * Return Policy Settings persistence
 */
export async function saveReturnPolicyToFirestore(
  settings: ReturnPolicySettings,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/return_policy';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'return_policy');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchReturnPolicyFromFirestore(): Promise<ReturnPolicySettings | null> {
  const res = await fetchSettingDocSafe<ReturnPolicySettings>('return_policy');
  return res.exists ? res.data : null;
}

/**
 * SEO Settings persistence
 */
export async function saveSeoSettingsToFirestore(
  settings: SeoSettings,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/seo';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'seo');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchSeoSettingsFromFirestore(): Promise<SeoSettings | null> {
  const res = await fetchSettingDocSafe<SeoSettings>('seo');
  return res.exists ? res.data : null;
}

/**
 * Live Chat Settings persistence
 */
export async function saveLiveChatSettingsToFirestore(
  settings: LiveChatSettings,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/livechat';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'livechat');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchLiveChatSettingsFromFirestore(): Promise<LiveChatSettings | null> {
  const res = await fetchSettingDocSafe<LiveChatSettings>('livechat');
  return res.exists ? res.data : null;
}

export function subscribeToLiveChatSettings(
  onUpdate: (settings: LiveChatSettings) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'livechat');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as LiveChatSettings);
      }
    },
    error => {
      console.warn('Live Chat settings live subscription error:', error);
    }
  );
}

/**
 * Homepage Section Config persistence
 */
export async function saveHomepageSectionsToFirestore(
  config: HomepageSectionConfig,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/homepage_sections';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'homepage_sections');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...config,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchHomepageSectionsFromFirestore(): Promise<HomepageSectionConfig | null> {
  const res = await fetchSettingDocSafe<HomepageSectionConfig>('homepage_sections');
  return res.exists ? res.data : null;
}

/**
 * Order Rules Settings persistence
 */
export async function saveOrderSettingsToFirestore(
  settings: OrderSettings,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/order_rules';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'order_rules');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchOrderSettingsFromFirestore(): Promise<OrderSettings | null> {
  const res = await fetchSettingDocSafe<OrderSettings>('order_rules');
  return res.exists ? res.data : null;
}

/**
 * Staff Accounts persistence (passwords strictly stripped before Firestore commit!)
 */
export async function saveStaffAccountsToFirestore(
  staff: StaffAccount[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/staff_accounts';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'staff_accounts');
    const safeStaff = cleanFirestorePayload(stripPasswords(staff));
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: safeStaff,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchStaffAccountsFromFirestore(): Promise<StaffAccount[] | null> {
  const res = await fetchSettingDocSafe<{ items?: StaffAccount[] }>('staff_accounts');
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

/**
 * Deterministic email resolution for phone-based customer auth in Firebase Auth.
 */
export function resolveCustomerAuthEmail(phone?: string, email?: string): string {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (cleanEmail && cleanEmail.includes('@')) {
    return cleanEmail;
  }
  const cleanDigits = (phone || '').replace(/\D/g, '');
  const normalizedPhone =
    cleanDigits.startsWith('8801') && cleanDigits.length === 13
      ? cleanDigits.slice(2)
      : cleanDigits;
  return normalizedPhone ? `cust_${normalizedPhone}@customers.jotpotshop.com` : '';
}

/**
 * Real Firebase Auth customer registration (Email/Password -> /customers/{uid})
 */
export async function registerCustomerWithFirebaseAuth(info: {
  name: string;
  phone: string;
  email?: string;
  password: string;
  cart?: any[];
}): Promise<{
  success: boolean;
  uid?: string;
  customer?: RegisteredCustomer;
  message: string;
}> {
  const authEmail = resolveCustomerAuthEmail(info.phone, info.email);
  if (!authEmail) {
    return { success: false, message: 'সঠিক মোবাইল নম্বর অথবা ইমেইল দিন।' };
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, authEmail, info.password);
    const uid = cred.user.uid;
    try {
      await updateProfile(cred.user, { displayName: info.name.trim() });
    } catch {}

    const customerDoc: RegisteredCustomer = {
      id: uid,
      name: info.name.trim(),
      phone: info.phone.trim(),
      email: (info.email || '').trim().toLowerCase() || authEmail,
      isGoogleUser: false,
      status: 'active',
      createdAt: new Date().toISOString(),
      cart: info.cart || [],
    };

    const writeRes = await saveSingleCustomerToFirestore(customerDoc);
    if (!writeRes.success) {
      return {
        success: false,
        message: `অ্যাকাউন্ট ডেটা সংরক্ষণে সমস্যা হয়েছে: ${writeRes.error}`,
      };
    }

    return {
      success: true,
      uid,
      customer: customerDoc,
      message: 'কাস্টমার অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে! স্বাগতম।',
    };
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') {
      return {
        success: false,
        message: 'এই মোবাইল নম্বর বা ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি করা হয়েছে। লগইন করুন।',
      };
    }
    if (code === 'auth/weak-password') {
      return {
        success: false,
        message: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
      };
    }
    return {
      success: false,
      message: err?.message || 'রেজিস্ট্রেশন সম্পন্ন করা যায়নি।',
    };
  }
}

/**
 * Real Firebase Auth customer login (Email or Phone -> signInWithEmailAndPassword -> /customers/{uid})
 */
export async function loginCustomerWithFirebaseAuth(
  identifier: string,
  password: string
): Promise<{
  success: boolean;
  uid?: string;
  customer?: RegisteredCustomer;
  message: string;
}> {
  const rawId = identifier.trim();
  const cleanPass = password.trim();
  if (!rawId || !cleanPass) {
    return { success: false, message: 'অনুগ্রহ করে মোবাইল নম্বর/ইমেইল এবং পাসওয়ার্ড দিন।' };
  }

  const candidateEmails: string[] = [];
  if (rawId.includes('@')) {
    candidateEmails.push(rawId.toLowerCase());
  } else {
    const digits = rawId.replace(/\D/g, '');
    const normalized =
      digits.startsWith('8801') && digits.length === 13 ? digits.slice(2) : digits;
    if (normalized) {
      candidateEmails.push(`cust_${normalized}@customers.jotpotshop.com`);
      if (digits && digits !== normalized) {
        candidateEmails.push(`cust_${digits}@customers.jotpotshop.com`);
      }
    }
  }

  if (candidateEmails.length === 0) {
    return { success: false, message: 'সঠিক মোবাইল নম্বর বা ইমেইল ঠিকানা দিন।' };
  }

  let signedUser: User | null = null;
  let lastAuthErr: any = null;

  for (const emailCandidate of candidateEmails) {
    try {
      const cred = await signInWithEmailAndPassword(auth, emailCandidate, cleanPass);
      signedUser = cred.user;
      break;
    } catch (err: any) {
      lastAuthErr = err;
    }
  }

  if (!signedUser) {
    const code = lastAuthErr?.code || '';
    if (code === 'auth/too-many-requests') {
      return {
        success: false,
        message: 'অনেকবার ভুল চেষ্টার কারণে অ্যাকাউন্টটি সাময়িকভাবে ব্লক আছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
      };
    }
    return {
      success: false,
      message: 'ভুল মোবাইল নম্বর/ইমেইল অথবা পাসওয়ার্ড! অনুগ্রহ করে সঠিক তথ্য দিন।',
    };
  }

  const uid = signedUser.uid;
  let customer = await fetchCustomerDocFromFirestore(uid);
  if (!customer) {
    customer = {
      id: uid,
      name: signedUser.displayName || signedUser.email?.split('@')[0] || 'Customer',
      phone: rawId.includes('@') ? '' : rawId,
      email: signedUser.email || candidateEmails[0],
      isGoogleUser: false,
      status: 'active',
      createdAt: new Date().toISOString(),
      cart: [],
    };
    await saveSingleCustomerToFirestore(customer);
  }

  if (customer.status === 'disabled') {
    await signOut(auth).catch(() => {});
    return {
      success: false,
      message: 'দুঃখিত! আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক নিষ্ক্রিয় (Disabled) করা হয়েছে।',
    };
  }

  return {
    success: true,
    uid,
    customer,
    message: 'লগইন সফল হয়েছে!',
  };
}

/**
 * Password Reset via real Firebase Auth
 */
export async function resetCustomerPasswordFirebase(
  emailOrPhone: string,
  newPass?: string
): Promise<{ success: boolean; message: string }> {
  const trimmed = emailOrPhone.trim();
  const isEmail = trimmed.includes('@');

  // If user is currently signed in with this account and provided a new password, update it directly
  if (auth.currentUser && newPass && newPass.length >= 6) {
    try {
      await updatePassword(auth.currentUser, newPass);
      return { success: true, message: 'পাসওয়ার্ড সফলভাবে আপডেট করা হয়েছে!' };
    } catch {
      // Fallback to password reset email if re-auth required
    }
  }

  if (isEmail) {
    try {
      await sendPasswordResetEmail(auth, trimmed.toLowerCase());
      return {
        success: true,
        message: 'আপনার ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। ইনবক্স বা স্প্যাম ফোল্ডার চেক করুন।',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'পাসওয়ার্ড রিসেট ইমেইল পাঠানো যায়নি।',
      };
    }
  }

  return {
    success: false,
    message:
      'নিরাপত্তার কারণে ফোন নম্বরের সরাসরি পাসওয়ার্ড রিসেট বন্ধ রয়েছে। লগইন করে প্রোফাইল থেকে পরিবর্তন করুন অথবা নিবন্ধিত ইমেইল দিয়ে রিসেট করুন।',
  };
}

/**
 * Saves Single Customer document at /customers/{uid} (NEVER includes plaintext password!)
 */
export async function saveSingleCustomerToFirestore(
  customer: RegisteredCustomer
): Promise<FirestoreWriteResult> {
  if (!customer?.id) return { success: false, error: 'Missing customer ID' };
  const path = `customers/${customer.id}`;
  try {
    const cleanCustomer = cleanFirestorePayload(
      stripPasswords({
        ...customer,
        status: customer.status || 'active',
        updatedAt: new Date().toISOString(),
        projectId: FIREBASE_PROJECT_INFO.projectId,
      })
    );
    await setDoc(doc(db, 'customers', customer.id), cleanCustomer, { merge: true });
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchCustomerDocFromFirestore(
  uid: string
): Promise<RegisteredCustomer | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'customers', uid));
    recordDatabaseRead();
    if (snap.exists()) {
      return snap.data() as RegisteredCustomer;
    }
    return null;
  } catch (err) {
    recordDatabaseError(err);
    return null;
  }
}

export async function fetchCustomersCollectionFromFirestore(): Promise<RegisteredCustomer[]> {
  try {
    const snap = await getDocs(collection(db, 'customers'));
    recordDatabaseRead();
    return snap.docs.map(d => d.data() as RegisteredCustomer);
  } catch (err) {
    recordDatabaseError(err);
    return [];
  }
}

export function subscribeToCustomersCollection(
  onUpdate: (customers: RegisteredCustomer[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'customers'),
    snapshot => {
      onUpdate(snapshot.docs.map(d => d.data() as RegisteredCustomer));
    },
    error => {
      console.warn('Customers collection subscription error:', error);
    }
  );
}

/**
 * Staff Admin Customers ledger (settings/customers) - strictly strips passwords!
 */
export async function saveCustomersToFirestore(
  customers: RegisteredCustomer[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/customers';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'customers');
    const safeCustomers = cleanFirestorePayload(stripPasswords(customers));
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: safeCustomers,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchCustomersFromFirestore(): Promise<RegisteredCustomer[] | null> {
  const res = await fetchSettingDocSafe<{ items?: RegisteredCustomer[] }>('customers');
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

export function subscribeToCustomers(
  onUpdate: (customers: RegisteredCustomer[]) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'customers');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists() && Array.isArray(snapshot.data()?.items)) {
        onUpdate(snapshot.data().items as RegisteredCustomer[]);
      }
    },
    error => {
      console.warn('Customers live subscription error:', error);
    }
  );
}

/**
 * Formats a Bangladesh phone number to standard format
 */
export function formatBDPhoneNumber(phone: string): string {
  const cleaned = phone.trim().replace(/\D/g, '');
  if (cleaned.startsWith('880')) {
    return `+${cleaned}`;
  }
  if (cleaned.startsWith('01') && cleaned.length === 11) {
    return `+88${cleaned}`;
  }
  return cleaned;
}

export async function logoutFirebaseAuth(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Firebase logout error:', err);
  }
}

/**
 * Conversations & Live Chat persistence (/conversations/{convId})
 */
export async function saveSingleConversationToFirestore(
  conversation: UnifiedConversation,
  authorEmail = 'customer@jotpotshop.com'
): Promise<FirestoreWriteResult> {
  if (!conversation || !conversation.id) {
    return { success: false, error: 'Missing conversation ID' };
  }
  const path = `conversations/${conversation.id}`;
  try {
    const docRef = doc(db, 'conversations', conversation.id);
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...conversation,
        updatedAt: new Date().toISOString(),
        updatedBy: authorEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export function subscribeToCustomerConversation(
  convId: string,
  onUpdate: (conversation: UnifiedConversation | null) => void
): Unsubscribe {
  const docRef = doc(db, 'conversations', convId);
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as UnifiedConversation);
      } else {
        onUpdate(null);
      }
    },
    error => {
      console.warn('Customer conversation live subscription error:', error);
    }
  );
}

export async function fetchCustomerConversationsFromFirestore(
  uid: string
): Promise<UnifiedConversation[]> {
  if (!uid) return [];
  try {
    const q = query(collection(db, 'conversations'), where('customerUid', '==', uid), limit(10));
    const snap = await getDocs(q);
    recordDatabaseRead();
    return snap.docs.map(d => d.data() as UnifiedConversation);
  } catch (err) {
    recordDatabaseError(err);
    return [];
  }
}

export function subscribeToCustomerConversations(
  uid: string,
  onUpdate: (conversations: UnifiedConversation[]) => void
): Unsubscribe {
  const q = query(collection(db, 'conversations'), where('customerUid', '==', uid), limit(10));
  return onSnapshot(
    q,
    snapshot => {
      onUpdate(snapshot.docs.map(d => d.data() as UnifiedConversation));
    },
    error => {
      console.warn('Customer conversations live subscription error:', error);
    }
  );
}

export async function fetchConversationsCollectionFromFirestore(): Promise<UnifiedConversation[]> {
  try {
    const q = query(collection(db, 'conversations'), limit(100));
    const snap = await getDocs(q);
    recordDatabaseRead();
    return snap.docs.map(d => d.data() as UnifiedConversation);
  } catch (err) {
    recordDatabaseError(err);
    return [];
  }
}

export function subscribeToConversationsCollection(
  onUpdate: (conversations: UnifiedConversation[]) => void
): Unsubscribe {
  const q = query(collection(db, 'conversations'), limit(100));
  return onSnapshot(
    q,
    snapshot => {
      onUpdate(snapshot.docs.map(d => d.data() as UnifiedConversation));
    },
    error => {
      console.warn('Conversations collection subscription error:', error);
    }
  );
}

export async function saveConversationsToFirestore(
  conversations: UnifiedConversation[],
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/live_chat_conversations';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'live_chat_conversations');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        items: conversations.map(c => cleanFirestorePayload(c)),
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchConversationsFromFirestore(): Promise<UnifiedConversation[] | null> {
  const res = await fetchSettingDocSafe<{ items?: UnifiedConversation[] }>(
    'live_chat_conversations'
  );
  if (res.exists && Array.isArray(res.data?.items)) {
    return res.data!.items;
  }
  return null;
}

export function subscribeToConversations(
  onUpdate: (conversations: UnifiedConversation[]) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'live_chat_conversations');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists() && Array.isArray(snapshot.data()?.items)) {
        onUpdate(snapshot.data().items);
      }
    },
    error => {
      console.warn('Conversations live subscription error:', error);
    }
  );
}

/**
 * Help Center Settings persistence
 */
export async function saveHelpCenterSettingsToFirestore(
  settings: HelpCenterSettings,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/help_center';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'help_center');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchHelpCenterSettingsFromFirestore(): Promise<HelpCenterSettings | null> {
  const res = await fetchSettingDocSafe<HelpCenterSettings>('help_center');
  return res.exists ? res.data : null;
}

export function subscribeToHelpCenterSettings(
  onUpdate: (settings: HelpCenterSettings) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'help_center');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as HelpCenterSettings);
      }
    },
    error => {
      console.warn('Help Center live subscription error:', error);
    }
  );
}

/**
 * Trust Section Settings persistence
 */
export async function saveTrustSectionSettingsToFirestore(
  settings: TrustSectionSettings,
  adminUserEmail = MASTER_SUPER_ADMIN_EMAIL
): Promise<FirestoreWriteResult> {
  const path = 'settings/trust_section';
  try {
    await ensureAdminFirebaseAuthSession(adminUserEmail);
    const docRef = doc(db, 'settings', 'trust_section');
    await setDoc(
      docRef,
      cleanFirestorePayload({
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: adminUserEmail,
        projectId: FIREBASE_PROJECT_INFO.projectId,
      }),
      { merge: true }
    );
    recordDatabaseWrite();
    return { success: true };
  } catch (err: any) {
    return logFirestoreOperationError(err, OperationType.WRITE, path);
  }
}

export async function fetchTrustSectionSettingsFromFirestore(): Promise<TrustSectionSettings | null> {
  const res = await fetchSettingDocSafe<TrustSectionSettings>('trust_section');
  return res.exists ? res.data : null;
}

export function subscribeToTrustSectionSettings(
  onUpdate: (settings: TrustSectionSettings) => void
): Unsubscribe {
  const docRef = doc(db, 'settings', 'trust_section');
  return onSnapshot(
    docRef,
    snapshot => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as TrustSectionSettings);
      }
    },
    error => {
      console.warn('Trust Section live subscription error:', error);
    }
  );
}
