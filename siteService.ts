import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  createDefaultSiteDocument,
  normalizeMainBoxes,
  type AdminSessionRecord,
  type PublishedVersionRecord,
  type SecurityEventRecord,
  type SiteDocument,
  type UploadedMediaRecord,
} from '../types/site.ts';
import { validateSiteForPublish } from './validation.ts';

const PUBLISHED_COLLECTION = 'published_site';
const PUBLISHED_DOC_ID = 'current';
const DRAFT_COLLECTION = 'draft_site';
const DRAFT_DOC_ID = 'current';
const VERSIONS_COLLECTION = 'published_versions';
const MEDIA_COLLECTION = 'uploaded_media';

function mergeWithDefaults(raw: Partial<SiteDocument>): SiteDocument {
  const defaults = createDefaultSiteDocument();
  return {
    ...defaults,
    ...raw,
    siteSettings: {
      ...defaults.siteSettings,
      ...(raw.siteSettings || {}),
      menuServices:
        Array.isArray(raw.siteSettings?.menuServices) && raw.siteSettings.menuServices.length > 0
          ? raw.siteSettings.menuServices
          : defaults.siteSettings.menuServices,
      theme: {
        ...defaults.siteSettings.theme,
        ...(raw.siteSettings?.theme || {}),
      },
    },
    mainBoxes: normalizeMainBoxes(
      Array.isArray(raw.mainBoxes) && raw.mainBoxes.length > 0
        ? raw.mainBoxes
        : defaults.mainBoxes
    ),
    contentPages:
      Array.isArray(raw.contentPages) && raw.contentPages.length > 0
        ? raw.contentPages
        : defaults.contentPages,
    contentSections: Array.isArray(raw.contentSections)
      ? raw.contentSections
      : defaults.contentSections,
  };
}

export function subscribePublishedSite(
  onUpdate: (docData: SiteDocument, existsInCloud: boolean) => void,
  onError?: (err: Error) => void
): () => void {
  const ref = doc(db, PUBLISHED_COLLECTION, PUBLISHED_DOC_ID);
  return onSnapshot(
    ref,
    (snapshot) => {
      if (snapshot.exists()) {
        onUpdate(mergeWithDefaults(snapshot.data() as Partial<SiteDocument>), true);
      } else {
        onUpdate(createDefaultSiteDocument(), false);
      }
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      // Do not crash public visitor view; fall back gracefully after logging
      console.error('Published site listener error:', error);
    }
  );
}

export async function fetchPublishedSiteOnce(): Promise<{
  data: SiteDocument;
  existsInCloud: boolean;
}> {
  const ref = doc(db, PUBLISHED_COLLECTION, PUBLISHED_DOC_ID);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { data: mergeWithDefaults(snap.data() as Partial<SiteDocument>), existsInCloud: true };
    }
    return { data: createDefaultSiteDocument(), existsInCloud: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${PUBLISHED_COLLECTION}/${PUBLISHED_DOC_ID}`);
  }
}

export async function loadAdminDraft(): Promise<{
  draft: SiteDocument;
  hasCloudDraft: boolean;
  publishedVersion: number;
  publishedExists: boolean;
}> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required to load drafts.');
  }

  let publishedData: SiteDocument = createDefaultSiteDocument();
  let publishedExists = false;
  try {
    const pubSnap = await getDoc(doc(db, PUBLISHED_COLLECTION, PUBLISHED_DOC_ID));
    if (pubSnap.exists()) {
      publishedData = mergeWithDefaults(pubSnap.data() as Partial<SiteDocument>);
      publishedExists = true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${PUBLISHED_COLLECTION}/${PUBLISHED_DOC_ID}`);
  }

  try {
    const draftSnap = await getDoc(doc(db, DRAFT_COLLECTION, DRAFT_DOC_ID));
    if (draftSnap.exists()) {
      const d = draftSnap.data() as Partial<SiteDocument> & { baseVersion?: number };
      const merged = mergeWithDefaults(d);
      return {
        draft: {
          ...merged,
          version: typeof d.baseVersion === 'number' ? d.baseVersion : publishedData.version,
        },
        hasCloudDraft: true,
        publishedVersion: publishedData.version,
        publishedExists,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${DRAFT_COLLECTION}/${DRAFT_DOC_ID}`);
  }

  return {
    draft: publishedData,
    hasCloudDraft: false,
    publishedVersion: publishedData.version,
    publishedExists,
  };
}

export async function saveDraftToCloud(siteDoc: SiteDocument): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in first.');

  const payload = {
    schemaVersion: 1,
    baseVersion: siteDoc.version,
    updatedAt: new Date().toISOString(),
    serverUpdatedAt: serverTimestamp(),
    updatedBy: uid,
    siteSettings: siteDoc.siteSettings,
    mainBoxes: siteDoc.mainBoxes,
    contentPages: siteDoc.contentPages,
    contentSections: siteDoc.contentSections,
  };

  try {
    await setDoc(doc(db, DRAFT_COLLECTION, DRAFT_DOC_ID), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${DRAFT_COLLECTION}/${DRAFT_DOC_ID}`);
  }
}

export async function publishSiteGlobally(
  siteDoc: SiteDocument,
  note: string,
  adminSessionToken: string,
  action: 'published' | 'restored' = 'published'
): Promise<SiteDocument> {
  const user = auth.currentUser;
  if (!user) throw new Error('Verified administrator sign-in is required.');

  const issues = validateSiteForPublish(siteDoc);
  if (issues.length > 0) {
    throw new Error(issues[0].message);
  }

  let currentVersion = siteDoc.version || 0;
  try {
    const pubSnap = await getDoc(doc(db, PUBLISHED_COLLECTION, PUBLISHED_DOC_ID));
    if (pubSnap.exists()) {
      const existingVersion = (pubSnap.data() as { version?: number }).version || 0;
      currentVersion = Math.max(currentVersion, existingVersion);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${PUBLISHED_COLLECTION}/${PUBLISHED_DOC_ID}`);
  }

  const nextVersion = currentVersion + 1;
  const nowIso = new Date().toISOString();
  const cleanLabel = (note || `Edition v${nextVersion}`).trim().slice(0, 120);

  const publishedPayload: SiteDocument = {
    schemaVersion: 1,
    version: nextVersion,
    versionLabel: cleanLabel,
    publishedAt: nowIso,
    publishedBy: user.uid,
    siteSettings: siteDoc.siteSettings,
    mainBoxes: siteDoc.mainBoxes,
    contentPages: siteDoc.contentPages,
    contentSections: siteDoc.contentSections,
  };

  const versionDocId = `v_${String(nextVersion).padStart(5, '0')}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, PUBLISHED_COLLECTION, PUBLISHED_DOC_ID), {
      ...publishedPayload,
      serverUpdatedAt: serverTimestamp(),
    });
    batch.set(doc(db, VERSIONS_COLLECTION, versionDocId), {
      version: nextVersion,
      note: cleanLabel,
      publishedAt: nowIso,
      publishedBy: user.uid,
      snapshot: publishedPayload,
      serverCreatedAt: serverTimestamp(),
    });
    batch.set(doc(db, DRAFT_COLLECTION, DRAFT_DOC_ID), {
      schemaVersion: 1,
      baseVersion: nextVersion,
      updatedAt: nowIso,
      serverUpdatedAt: serverTimestamp(),
      updatedBy: user.uid,
      siteSettings: publishedPayload.siteSettings,
      mainBoxes: publishedPayload.mainBoxes,
      contentPages: publishedPayload.contentPages,
      contentSections: publishedPayload.contentSections,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${PUBLISHED_COLLECTION}/${PUBLISHED_DOC_ID}`);
  }

  // Push real-time SSE broadcast + security log to Express backend
  const idToken = await user.getIdToken();
  await fetch('/api/admin/notify-publish', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Firebase-Token': idToken,
      Authorization: `Bearer ${adminSessionToken}`,
    },
    body: JSON.stringify({
      version: nextVersion,
      label: cleanLabel,
      action,
    }),
  }).catch(() => {
    // Firestore onSnapshot already synced globally; SSE notification is an additive acceleration
  });

  return publishedPayload;
}

export async function listPublishedVersions(): Promise<PublishedVersionRecord[]> {
  try {
    const q = query(
      collection(db, VERSIONS_COLLECTION),
      orderBy('version', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublishedVersionRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, VERSIONS_COLLECTION);
  }
}

export async function listUploadedMedia(): Promise<UploadedMediaRecord[]> {
  try {
    const q = query(
      collection(db, MEDIA_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as UploadedMediaRecord),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, MEDIA_COLLECTION);
  }
}

export async function uploadMediaAsset(
  file: File,
  alt: string,
  adminSessionToken: string
): Promise<UploadedMediaRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Verified administrator sign-in is required.');

  const idToken = await user.getIdToken();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('alt', alt.trim() || file.name);

  const response = await fetch('/api/media/upload', {
    method: 'POST',
    headers: {
      'X-Firebase-Token': idToken,
      Authorization: `Bearer ${adminSessionToken}`,
    },
    body: formData,
  });

  const payload = (await response.json()) as {
    id?: string;
    filename?: string;
    url?: string;
    mimeType?: string;
    sizeBytes?: number;
    alt?: string;
    error?: string;
  };

  if (!response.ok || !payload.id || !payload.url || !payload.filename) {
    throw new Error(payload.error || 'Image upload failed.');
  }

  const record: UploadedMediaRecord = {
    id: payload.id,
    url: payload.url,
    filename: payload.filename,
    alt: payload.alt || 'Uploaded image',
    mimeType: payload.mimeType || file.type,
    sizeBytes: payload.sizeBytes || file.size,
    uploadedBy: user.uid,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, MEDIA_COLLECTION, record.id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${MEDIA_COLLECTION}/${record.id}`);
  }

  return record;
}

export async function deleteMediaAsset(
  media: UploadedMediaRecord,
  adminSessionToken: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Verified administrator sign-in is required.');

  const idToken = await user.getIdToken();
  if (media.url.startsWith('/api/media/')) {
    const filename = media.url.replace('/api/media/', '');
    await fetch(`/api/media/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
      headers: {
        'X-Firebase-Token': idToken,
        Authorization: `Bearer ${adminSessionToken}`,
      },
    });
  }

  try {
    await deleteDoc(doc(db, MEDIA_COLLECTION, media.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${MEDIA_COLLECTION}/${media.id}`);
  }
}

// Private admin vault API helpers (Bearer token kept exclusively in React memory)
async function adminApiFetch<T>(
  path: string,
  options: RequestInit = {},
  adminSessionToken?: string | null
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with the owner Google account first.');
  const idToken = await user.getIdToken();

  const headers: Record<string, string> = {
    'X-Firebase-Token': idToken,
    ...(options.headers as Record<string, string>),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (adminSessionToken) {
    headers.Authorization = `Bearer ${adminSessionToken}`;
  }

  const res = await fetch(path, { ...options, headers, cache: 'no-store' });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchAdminVaultStatus(adminSessionToken?: string | null) {
  return adminApiFetch<{
    setupRequired: boolean;
    envOverride: boolean;
    passwordUpdatedAt: string | null;
    sessionValid: boolean;
    email: string;
  }>('/api/admin/status', { method: 'GET' }, adminSessionToken);
}

export async function setupInitialAdminPassword(password: string, confirmPassword: string) {
  return adminApiFetch<{
    token: string;
    sessionId: string;
    expiresAt: number;
    passwordUpdatedAt: string;
  }>('/api/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ password, confirmPassword }),
  });
}

export async function loginAdminPassword(password: string) {
  return adminApiFetch<{
    token: string;
    sessionId: string;
    expiresAt: number;
    envOverride: boolean;
    passwordUpdatedAt: string | null;
  }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export async function logoutAdminVault(adminSessionToken: string) {
  return adminApiFetch<{ ok: boolean }>(
    '/api/admin/logout',
    { method: 'POST' },
    adminSessionToken
  );
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
  adminSessionToken: string
) {
  return adminApiFetch<{ ok: boolean; passwordUpdatedAt: string }>(
    '/api/admin/change-password',
    {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    },
    adminSessionToken
  );
}

export async function fetchAdminSessions(adminSessionToken: string) {
  return adminApiFetch<{ sessions: AdminSessionRecord[] }>(
    '/api/admin/sessions',
    { method: 'GET' },
    adminSessionToken
  );
}

export async function revokeAdminSession(sessionId: string, adminSessionToken: string) {
  return adminApiFetch<{ ok: boolean }>(
    `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' },
    adminSessionToken
  );
}

export async function fetchSecurityEvents(adminSessionToken: string) {
  return adminApiFetch<{ events: SecurityEventRecord[] }>(
    '/api/admin/security-events',
    { method: 'GET' },
    adminSessionToken
  );
}
