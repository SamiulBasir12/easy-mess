import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import {
  ActivityActionType,
  ActivityEntityType,
  AutoMealDefaults,
  ContactCategory,
  DepositStatus,
  DutyStatus,
  ExpenseCategory,
  FeastStatus,
  InviteCodeDoc,
  Language,
  MealCutoffConfig,
  MemberRole,
  MemberStatus,
  MonthStatus,
  NoticePriority,
  OperationType,
  PaymentMethod,
  PollStatus,
  ProfilePrivacy,
  RuleCategory,
  UserProfile,
  UtilityCategory,
  WeekDayKey,
} from '../types';
import { auth, db, handleFirestoreError, storage } from './firebase';

let cachedActorName = '';

export function setActivityActorName(name: string): void {
  cachedActorName = clampStr(name, 60);
}

export async function recordActivityLog(params: {
  messId: string;
  month?: string;
  entityType: ActivityEntityType;
  action: ActivityActionType;
  actorUid?: string;
  actorName?: string;
  targetName?: string;
  summary: string;
  detail?: string;
}): Promise<void> {
  const actorUid = params.actorUid || auth.currentUser?.uid || '';
  if (!actorUid || !params.messId) return;
  const now = new Date();
  const fallbackMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : fallbackMonth;
  const actorName =
    clampStr(
      params.actorName ||
        cachedActorName ||
        auth.currentUser?.displayName ||
        auth.currentUser?.email?.split('@')[0] ||
        'Member',
      60,
    ) || 'Member';
  const logId = safeId('log');
  try {
    await setDoc(doc(db, 'messes', params.messId, 'activityLogs', logId), {
      messId: params.messId,
      month,
      entityType: params.entityType,
      action: params.action,
      actorUid,
      actorName,
      targetName: clampStr(params.targetName || '', 80),
      summary: clampStr(params.summary, 240) || 'Updated record',
      detail: clampStr(params.detail || '', 240),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-fatal: never block the user's primary ledger mutation if audit write fails
    console.warn('Activity log write skipped:', err);
  }
}

export const DEFAULT_PRIVACY: ProfilePrivacy = {
  showEmail: false,
  showPhone: false,
  showAboutMe: true,
  showRoom: true,
  showHistory: true,
};

export function generateMemberCode(uid: string): string {
  const alphabet = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < uid.length; i++) {
    const c = uid.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i * 31;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const combined = ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).toUpperCase();
  let code = '';
  for (let i = 0; i < 6; i++) {
    const idx = combined.charCodeAt(i % combined.length) + i * 7;
    code += alphabet[idx % alphabet.length];
  }
  return `EM-${code}`;
}

export function formatFirestoreDate(value: unknown, lang: Language): string {
  if (!value) return '—';
  let d: Date | null = null;
  if (value instanceof Date) {
    d = value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    d = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'object' && value !== null && 'seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
    d = new Date((value as { seconds: number }).seconds * 1000);
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) d = parsed;
  }
  if (!d) return '—';
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 30);
}

async function compressImageToJpeg(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image is too large. Please pick a photo under 12 MB.');
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 512;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not process image in this browser.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to compress profile photo.'));
            return;
          }
          if (blob.size > 2 * 1024 * 1024) {
            reject(new Error('Compressed photo exceeds 2 MB limit.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        0.84,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

export async function uploadProfilePhoto(uid: string, file: File): Promise<string> {
  const blob = await compressImageToJpeg(file);
  const path = `avatars/${uid}/avatar_${Date.now()}.jpg`;
  const ref = storageRef(storage, path);
  try {
    await uploadBytes(ref, blob, { contentType: 'image/jpeg' });
    return await getDownloadURL(ref);
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code || '';
    const msg = error instanceof Error ? error.message : String(error);
    if (
      code.includes('storage/unauthorized') ||
      code.includes('storage/bucket-not-found') ||
      code.includes('storage/project-not-found') ||
      code.includes('storage/retry-limit-exceeded') ||
      msg.toLowerCase().includes('storage')
    ) {
      throw new Error(`STORAGE_ERROR:${code || 'unavailable'}`);
    }
    throw error;
  }
}

export async function uploadReceiptPhoto(messId: string, file: File): Promise<string> {
  const blob = await compressImageToJpeg(file);
  const path = `receipts/${messId}/memo_${Date.now()}.jpg`;
  const ref = storageRef(storage, path);
  try {
    await uploadBytes(ref, blob, { contentType: 'image/jpeg' });
    return await getDownloadURL(ref);
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code || '';
    throw new Error(`STORAGE_ERROR:${code || 'unavailable'}`);
  }
}

function safeId(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let rand = '';
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i++) {
    rand += chars[arr[i] % chars.length];
  }
  return `${prefix}_${rand}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'EM';
  const arr = new Uint8Array(8);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i++) {
    code += chars[arr[i] % chars.length];
  }
  return code;
}

function clampStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeRound(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export async function ensureUserProfile(
  authUser: User,
  preferredLang: Language = 'en',
): Promise<UserProfile> {
  const path = `users/${authUser.uid}`;
  try {
    const ref = doc(db, 'users', authUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const fallbackName =
      authUser.displayName?.trim() ||
      authUser.email?.split('@')[0]?.replace(/[._-]/g, ' ') ||
      'Member';
    const profile = {
      uid: authUser.uid,
      displayName: clampStr(fallbackName, 60) || 'Member',
      email: clampStr(authUser.email || '', 120),
      language: preferredLang,
      activeMessId: '',
      photoURL: clampStr(authUser.photoURL || '', 500),
      username: '',
      phone: '',
      aboutMe: '',
      memberCode: generateMemberCode(authUser.uid),
      privacy: DEFAULT_PRIVACY,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, profile);
    return {
      ...profile,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'language' | 'activeMessId' | 'photoURL' | 'username' | 'phone' | 'aboutMe' | 'memberCode' | 'privacy'>>,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = clampStr(updates.displayName, 60) || 'Member';
    }
    if (updates.language !== undefined) {
      payload.language = updates.language;
    }
    if (updates.activeMessId !== undefined) {
      payload.activeMessId = clampStr(updates.activeMessId, 128);
    }
    if (updates.photoURL !== undefined) {
      payload.photoURL = clampStr(updates.photoURL, 500);
    }
    if (updates.username !== undefined) {
      payload.username = sanitizeUsername(updates.username);
    }
    if (updates.phone !== undefined) {
      payload.phone = clampStr(updates.phone, 24);
    }
    if (updates.aboutMe !== undefined) {
      payload.aboutMe = clampStr(updates.aboutMe, 300);
    }
    if (updates.memberCode !== undefined) {
      payload.memberCode = clampStr(updates.memberCode.toUpperCase(), 24);
    }
    if (updates.privacy !== undefined) {
      payload.privacy = {
        showEmail: Boolean(updates.privacy.showEmail),
        showPhone: Boolean(updates.privacy.showPhone),
        showAboutMe: Boolean(updates.privacy.showAboutMe),
        showRoom: Boolean(updates.privacy.showRoom),
        showHistory: Boolean(updates.privacy.showHistory),
      };
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePersonalProfileAtomic(params: {
  uid: string;
  email: string;
  activeMessId: string;
  displayName: string;
  username: string;
  phone: string;
  aboutMe: string;
  roomLabel: string;
  photoURL: string;
  memberCode: string;
  privacy: ProfilePrivacy;
}): Promise<UserProfile> {
  const cleanDisplayName = clampStr(params.displayName, 60) || 'Member';
  const cleanUsername = sanitizeUsername(params.username);
  const cleanPhone = clampStr(params.phone, 24);
  const cleanAboutMe = clampStr(params.aboutMe, 300);
  const cleanRoom = clampStr(params.roomLabel, 30);
  const cleanPhotoURL = clampStr(params.photoURL, 500);
  const cleanMemberCode = (params.memberCode || generateMemberCode(params.uid)).toUpperCase().slice(0, 24);
  const cleanPrivacy: ProfilePrivacy = {
    showEmail: Boolean(params.privacy.showEmail),
    showPhone: Boolean(params.privacy.showPhone),
    showAboutMe: Boolean(params.privacy.showAboutMe),
    showRoom: Boolean(params.privacy.showRoom),
    showHistory: Boolean(params.privacy.showHistory),
  };

  // Only expose email/phone to shared mess docs if owner explicitly opts in; otherwise scrub to ''
  const sharedEmail = cleanPrivacy.showEmail ? clampStr(params.email, 120) : '';
  const sharedPhone = cleanPrivacy.showPhone ? cleanPhone : '';

  const path = `users/${params.uid}`;
  try {
    const messIds = new Set<string>();
    if (params.activeMessId) messIds.add(params.activeMessId);
    try {
      const memSnap = await getDocs(query(collection(db, 'users', params.uid, 'memberships'), limit(30)));
      memSnap.forEach((d) => messIds.add(d.id));
    } catch {
      // Fallback to activeMessId only
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.uid), {
      displayName: cleanDisplayName,
      username: cleanUsername,
      phone: cleanPhone,
      aboutMe: cleanAboutMe,
      photoURL: cleanPhotoURL,
      memberCode: cleanMemberCode,
      privacy: cleanPrivacy,
      updatedAt: serverTimestamp(),
    });

    for (const mId of messIds) {
      batch.update(doc(db, 'messes', mId, 'members', params.uid), {
        displayName: cleanDisplayName,
        username: cleanUsername,
        photoURL: cleanPhotoURL,
        aboutMe: cleanAboutMe,
        memberCode: cleanMemberCode,
        roomLabel: cleanRoom,
        sharedEmail,
        sharedPhone,
        privacy: cleanPrivacy,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return {
      uid: params.uid,
      displayName: cleanDisplayName,
      email: params.email,
      language: 'en',
      activeMessId: params.activeMessId,
      photoURL: cleanPhotoURL,
      username: cleanUsername,
      phone: cleanPhone,
      aboutMe: cleanAboutMe,
      memberCode: cleanMemberCode,
      privacy: cleanPrivacy,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createMessAtomic(params: {
  uid: string;
  displayName: string;
  messName: string;
  description: string;
  currency: string;
  roomLabel: string;
  photoURL?: string;
  username?: string;
  aboutMe?: string;
  memberCode?: string;
  privacy?: ProfilePrivacy;
}): Promise<{ messId: string; inviteCode: string }> {
  const messId = safeId('mess');
  const inviteCode = generateInviteCode();
  const cleanName = clampStr(params.messName, 80);
  const cleanDesc = clampStr(params.description, 240);
  const cleanCurrency = clampStr(params.currency || '৳', 8) || '৳';
  const cleanRoom = clampStr(params.roomLabel, 30);
  const cleanDisplayName = clampStr(params.displayName, 60) || 'Admin';

  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'messes', messId), {
      name: cleanName,
      description: cleanDesc,
      currency: cleanCurrency,
      inviteCode,
      createdBy: params.uid,
      memberCount: 1,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'messes', messId, 'members', params.uid), {
      uid: params.uid,
      messId,
      displayName: cleanDisplayName,
      role: 'admin',
      status: 'active',
      roomLabel: cleanRoom,
      inviteCodeUsed: '',
      username: sanitizeUsername(params.username || ''),
      photoURL: clampStr(params.photoURL || '', 500),
      aboutMe: clampStr(params.aboutMe || '', 300),
      memberCode: params.memberCode || generateMemberCode(params.uid),
      sharedEmail: '',
      sharedPhone: '',
      privacy: params.privacy || DEFAULT_PRIVACY,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'inviteCodes', inviteCode), {
      code: inviteCode,
      messId,
      messName: cleanName,
      createdBy: params.uid,
      active: true,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', params.uid, 'memberships', messId), {
      messId,
      messName: cleanName,
      role: 'admin',
      joinedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', params.uid), {
      activeMessId: messId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { messId, inviteCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `messes/${messId}`);
  }
}

export async function lookupInviteCode(code: string): Promise<InviteCodeDoc | null> {
  const normalized = code.trim().toUpperCase().slice(0, 24);
  if (!/^[A-Z0-9-]{6,24}$/.test(normalized)) return null;
  const path = `inviteCodes/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'inviteCodes', normalized));
    if (!snap.exists()) return null;
    return snap.data() as InviteCodeDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinMessAtomic(params: {
  uid: string;
  displayName: string;
  roomLabel: string;
  invite: InviteCodeDoc;
  photoURL?: string;
  username?: string;
  aboutMe?: string;
  memberCode?: string;
  privacy?: ProfilePrivacy;
}): Promise<string> {
  const { uid, invite } = params;
  const cleanName = clampStr(params.displayName, 60) || 'Member';
  const cleanRoom = clampStr(params.roomLabel, 30);

  try {
    const existingMember = await getDoc(doc(db, 'messes', invite.messId, 'members', uid));
    if (existingMember.exists()) {
      const data = existingMember.data();
      if (data.status === 'active') {
        await updateUserProfile(uid, { activeMessId: invite.messId });
        return invite.messId;
      }
      throw new Error('Your previous membership in this mess was removed by an admin.');
    }

    const batch = writeBatch(db);

    batch.set(doc(db, 'messes', invite.messId, 'members', uid), {
      uid,
      messId: invite.messId,
      displayName: cleanName,
      role: 'member',
      status: 'active',
      roomLabel: cleanRoom,
      inviteCodeUsed: invite.code,
      username: sanitizeUsername(params.username || ''),
      photoURL: clampStr(params.photoURL || '', 500),
      aboutMe: clampStr(params.aboutMe || '', 300),
      memberCode: params.memberCode || generateMemberCode(uid),
      sharedEmail: '',
      sharedPhone: '',
      privacy: params.privacy || DEFAULT_PRIVACY,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'memberships', invite.messId), {
      messId: invite.messId,
      messName: clampStr(invite.messName, 80),
      role: 'member',
      joinedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'messes', invite.messId), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid), {
      activeMessId: invite.messId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return invite.messId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('removed by an admin')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `messes/${invite.messId}/members/${uid}`);
  }
}

export async function rotateInviteCodeAtomic(params: {
  messId: string;
  messName: string;
  oldCode: string;
  adminUid: string;
}): Promise<string> {
  const newCode = generateInviteCode();
  try {
    const batch = writeBatch(db);
    if (params.oldCode) {
      batch.update(doc(db, 'inviteCodes', params.oldCode), {
        active: false,
      });
    }
    batch.set(doc(db, 'inviteCodes', newCode), {
      code: newCode,
      messId: params.messId,
      messName: clampStr(params.messName, 80),
      createdBy: params.adminUid,
      active: true,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'messes', params.messId), {
      inviteCode: newCode,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `messes/${params.messId}`);
  }
}

export async function saveMealEntry(params: {
  messId: string;
  memberUid: string;
  memberName: string;
  date: string; // YYYY-MM-DD
  breakfast: number;
  lunch: number;
  dinner: number;
  guestMeals: number;
  note: string;
  enteredBy: string;
  existingId?: string;
}): Promise<void> {
  const mealId = params.existingId || `${params.date}_${params.memberUid}`;
  const path = `messes/${params.messId}/meals/${mealId}`;
  const breakfast = Math.min(10, Math.max(0, sanitizeRound(params.breakfast)));
  const lunch = Math.min(10, Math.max(0, sanitizeRound(params.lunch)));
  const dinner = Math.min(10, Math.max(0, sanitizeRound(params.dinner)));
  const guestMeals = Math.min(20, Math.max(0, sanitizeRound(params.guestMeals)));
  const totalMeals = sanitizeRound(breakfast + lunch + dinner + guestMeals);

  try {
    const ref = doc(db, 'messes', params.messId, 'meals', mealId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const prev = snap.data();
      const prevTotal = Number(prev.totalMeals ?? 0);
      await updateDoc(ref, {
        memberName: clampStr(params.memberName, 60) || 'Member',
        breakfast,
        lunch,
        dinner,
        guestMeals,
        totalMeals,
        note: clampStr(params.note, 200),
        enteredBy: params.enteredBy,
        updatedAt: serverTimestamp(),
      });
      const diffs: string[] = [];
      if (Number(prev.breakfast ?? 0) !== breakfast) diffs.push(`B: ${prev.breakfast ?? 0}→${breakfast}`);
      if (Number(prev.lunch ?? 0) !== lunch) diffs.push(`L: ${prev.lunch ?? 0}→${lunch}`);
      if (Number(prev.dinner ?? 0) !== dinner) diffs.push(`D: ${prev.dinner ?? 0}→${dinner}`);
      if (Number(prev.guestMeals ?? 0) !== guestMeals) diffs.push(`G: ${prev.guestMeals ?? 0}→${guestMeals}`);
      if (diffs.length > 0 || prevTotal !== totalMeals) {
        recordActivityLog({
          messId: params.messId,
          month: params.date.slice(0, 7),
          entityType: 'meal',
          action: 'update',
          actorUid: params.enteredBy,
          targetName: params.memberName,
          summary: `Updated ${params.memberName}'s meal on ${params.date} (${prevTotal} → ${totalMeals})`,
          detail: diffs.join(' · ') || `Total: ${prevTotal}→${totalMeals}`,
        });
      }
    } else {
      await setDoc(ref, {
        messId: params.messId,
        memberUid: params.memberUid,
        memberName: clampStr(params.memberName, 60) || 'Member',
        date: params.date,
        month: params.date.slice(0, 7),
        breakfast,
        lunch,
        dinner,
        guestMeals,
        totalMeals,
        note: clampStr(params.note, 200),
        enteredBy: params.enteredBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      recordActivityLog({
        messId: params.messId,
        month: params.date.slice(0, 7),
        entityType: 'meal',
        action: 'create',
        actorUid: params.enteredBy,
        targetName: params.memberName,
        summary: `Added ${totalMeals} meal(s) for ${params.memberName} on ${params.date}`,
        detail: `B:${breakfast} · L:${lunch} · D:${dinner}${guestMeals > 0 ? ` · G:${guestMeals}` : ''}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMealEntry(messId: string, mealId: string): Promise<void> {
  const path = `messes/${messId}/meals/${mealId}`;
  try {
    const ref = doc(db, 'messes', messId, 'meals', mealId);
    const snap = await getDoc(ref);
    const prev = snap.exists() ? snap.data() : null;
    await deleteDoc(ref);
    if (prev) {
      recordActivityLog({
        messId,
        month: String(prev.month || ''),
        entityType: 'meal',
        action: 'delete',
        targetName: String(prev.memberName || ''),
        summary: `Deleted meal entry for ${prev.memberName || 'Member'} on ${prev.date || ''}`,
        detail: `Total: ${prev.totalMeals ?? 0} (B:${prev.breakfast ?? 0} L:${prev.lunch ?? 0} D:${prev.dinner ?? 0})`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveExpenseEntry(params: {
  messId: string;
  date: string;
  category: ExpenseCategory;
  items: string;
  amount: number;
  paidByUid: string;
  paidByName: string;
  createdBy: string;
  receiptURL?: string;
  existingId?: string;
}): Promise<void> {
  const expenseId = params.existingId || safeId('exp');
  const path = `messes/${params.messId}/expenses/${expenseId}`;
  const cleanAmount = Math.min(500000, Math.max(0.01, sanitizeRound(params.amount)));
  const cleanReceipt = params.receiptURL !== undefined ? clampStr(params.receiptURL, 500) : undefined;

  try {
    const ref = doc(db, 'messes', params.messId, 'expenses', expenseId);
    if (params.existingId) {
      const snap = await getDoc(ref);
      const prev = snap.exists() ? snap.data() : null;
      const updates: Record<string, unknown> = {
        month: params.date.slice(0, 7),
        date: params.date,
        category: params.category,
        items: clampStr(params.items, 300),
        amount: cleanAmount,
        paidByUid: params.paidByUid,
        paidByName: clampStr(params.paidByName, 60) || 'Member',
        updatedAt: serverTimestamp(),
      };
      if (cleanReceipt !== undefined) updates.receiptURL = cleanReceipt;
      await updateDoc(ref, updates);
      const oldAmt = prev ? Number(prev.amount ?? 0) : null;
      recordActivityLog({
        messId: params.messId,
        month: params.date.slice(0, 7),
        entityType: 'expense',
        action: 'update',
        actorUid: params.createdBy,
        targetName: clampStr(params.items, 80),
        summary: `Updated expense: ${clampStr(params.items, 80)}`,
        detail: oldAmt !== null && oldAmt !== cleanAmount
          ? `Amount: ${oldAmt} → ${cleanAmount} · ${params.date}`
          : `Amount: ${cleanAmount} · ${params.date}`,
      });
    } else {
      const payload: Record<string, unknown> = {
        messId: params.messId,
        month: params.date.slice(0, 7),
        date: params.date,
        category: params.category,
        items: clampStr(params.items, 300),
        amount: cleanAmount,
        paidByUid: params.paidByUid,
        paidByName: clampStr(params.paidByName, 60) || 'Member',
        createdBy: params.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanReceipt) payload.receiptURL = cleanReceipt;
      await setDoc(ref, payload);
      recordActivityLog({
        messId: params.messId,
        month: params.date.slice(0, 7),
        entityType: 'expense',
        action: 'create',
        actorUid: params.createdBy,
        targetName: clampStr(params.items, 80),
        summary: `Added expense: ${clampStr(params.items, 80)} (${cleanAmount})`,
        detail: `Paid by ${clampStr(params.paidByName, 40)} · ${params.date}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExpenseEntry(messId: string, expenseId: string): Promise<void> {
  const path = `messes/${messId}/expenses/${expenseId}`;
  try {
    const ref = doc(db, 'messes', messId, 'expenses', expenseId);
    const snap = await getDoc(ref);
    const prev = snap.exists() ? snap.data() : null;
    await deleteDoc(ref);
    if (prev) {
      recordActivityLog({
        messId,
        month: String(prev.month || ''),
        entityType: 'expense',
        action: 'delete',
        targetName: String(prev.items || ''),
        summary: `Deleted expense: ${String(prev.items || 'Item')} (${prev.amount ?? 0})`,
        detail: `Paid by ${String(prev.paidByName || '')} · ${String(prev.date || '')}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveDepositEntry(params: {
  messId: string;
  date: string;
  memberUid: string;
  memberName: string;
  amount: number;
  method: PaymentMethod;
  note: string;
  status: DepositStatus;
  recordedBy: string;
}): Promise<void> {
  const depositId = safeId('dep');
  const path = `messes/${params.messId}/deposits/${depositId}`;
  const cleanAmount = Math.min(500000, Math.max(0.01, sanitizeRound(params.amount)));

  try {
    await setDoc(doc(db, 'messes', params.messId, 'deposits', depositId), {
      messId: params.messId,
      month: params.date.slice(0, 7),
      date: params.date,
      memberUid: params.memberUid,
      memberName: clampStr(params.memberName, 60) || 'Member',
      amount: cleanAmount,
      method: params.method,
      note: clampStr(params.note, 200),
      status: params.status,
      recordedBy: params.recordedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    recordActivityLog({
      messId: params.messId,
      month: params.date.slice(0, 7),
      entityType: 'deposit',
      action: 'create',
      actorUid: params.recordedBy,
      targetName: params.memberName,
      summary: `Added deposit of ${cleanAmount} for ${params.memberName}`,
      detail: `${params.method.toUpperCase()} · ${params.status} · ${params.date}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDepositStatus(
  messId: string,
  depositId: string,
  status: DepositStatus,
): Promise<void> {
  const path = `messes/${messId}/deposits/${depositId}`;
  try {
    const ref = doc(db, 'messes', messId, 'deposits', depositId);
    const snap = await getDoc(ref);
    const prev = snap.exists() ? snap.data() : null;
    await updateDoc(ref, {
      status,
      updatedAt: serverTimestamp(),
    });
    if (prev) {
      recordActivityLog({
        messId,
        month: String(prev.month || ''),
        entityType: 'deposit',
        action: 'status',
        targetName: String(prev.memberName || ''),
        summary: `Deposit for ${prev.memberName || 'Member'} (${prev.amount ?? 0}) marked ${status}`,
        detail: `${String(prev.status || '')} → ${status} · ${String(prev.date || '')}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDepositEntry(messId: string, depositId: string): Promise<void> {
  const path = `messes/${messId}/deposits/${depositId}`;
  try {
    const ref = doc(db, 'messes', messId, 'deposits', depositId);
    const snap = await getDoc(ref);
    const prev = snap.exists() ? snap.data() : null;
    await deleteDoc(ref);
    if (prev) {
      recordActivityLog({
        messId,
        month: String(prev.month || ''),
        entityType: 'deposit',
        action: 'delete',
        targetName: String(prev.memberName || ''),
        summary: `Deleted deposit of ${prev.amount ?? 0} for ${prev.memberName || 'Member'}`,
        detail: `${String(prev.method || '').toUpperCase()} · ${String(prev.date || '')}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateMemberAdmin(
  messId: string,
  memberUid: string,
  updates: { role?: MemberRole; status?: MemberStatus },
): Promise<void> {
  const path = `messes/${messId}/members/${memberUid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.role !== undefined) payload.role = updates.role;
    if (updates.status !== undefined) payload.status = updates.status;

    await updateDoc(doc(db, 'messes', messId, 'members', memberUid), payload);
    const parts: string[] = [];
    if (updates.role !== undefined) parts.push(`role → ${updates.role}`);
    if (updates.status !== undefined) parts.push(`status → ${updates.status}`);
    if (parts.length > 0) {
      recordActivityLog({
        messId,
        entityType: 'member',
        action: 'status',
        targetName: memberUid.slice(0, 12),
        summary: `Updated member permissions (${parts.join(', ')})`,
        detail: parts.join(' · '),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMyMemberProfile(
  messId: string,
  memberUid: string,
  updates: { displayName: string; roomLabel: string },
): Promise<void> {
  const path = `messes/${messId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'messes', messId, 'members', memberUid), {
      displayName: clampStr(updates.displayName, 60) || 'Member',
      roomLabel: clampStr(updates.roomLabel, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveAutoMealPreference(
  messId: string,
  memberUid: string,
  autoMeal: boolean,
  defaults: AutoMealDefaults,
): Promise<void> {
  const path = `messes/${messId}/members/${memberUid}`;
  const cleanDefaults: AutoMealDefaults = {
    breakfast: Math.min(10, Math.max(0, sanitizeRound(defaults.breakfast))),
    lunch: Math.min(10, Math.max(0, sanitizeRound(defaults.lunch))),
    dinner: Math.min(10, Math.max(0, sanitizeRound(defaults.dinner))),
  };
  try {
    await updateDoc(doc(db, 'messes', messId, 'members', memberUid), {
      autoMeal: Boolean(autoMeal),
      autoMealDefaults: cleanDefaults,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncMembershipIndex(
  userId: string,
  messId: string,
  messName: string,
  role: MemberRole,
): Promise<void> {
  const path = `users/${userId}/memberships/${messId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'memberships', messId), {
      messName: clampStr(messName, 80),
      role,
    });
  } catch {
    // Non-fatal cache sync; master source of truth is /messes/{messId}/members/{uid}
  }
}

export async function updateMessDetails(
  messId: string,
  updates: { name: string; description: string; currency: string; oldInviteCode?: string },
): Promise<void> {
  const path = `messes/${messId}`;
  const cleanName = clampStr(updates.name, 80);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'messes', messId), {
      name: cleanName,
      description: clampStr(updates.description, 240),
      currency: clampStr(updates.currency || '৳', 8) || '৳',
      updatedAt: serverTimestamp(),
    });
    if (updates.oldInviteCode) {
      batch.update(doc(db, 'inviteCodes', updates.oldInviteCode), {
        messName: cleanName,
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMonthSetting(params: {
  messId: string;
  month: string;
  status: MonthStatus;
  fixedCostPerMember: number;
  note: string;
  updatedBy: string;
  carryForwardBalances?: Record<string, number>;
}): Promise<void> {
  const path = `messes/${params.messId}/months/${params.month}`;
  const cleanFixed = Math.min(100000, Math.max(0, sanitizeRound(params.fixedCostPerMember)));
  let cleanCarry: Record<string, number> | undefined;
  if (params.carryForwardBalances !== undefined) {
    cleanCarry = {};
    for (const [uid, val] of Object.entries(params.carryForwardBalances).slice(0, 100)) {
      const num = sanitizeRound(val);
      if (uid && Number.isFinite(num) && Math.abs(num) >= 0.01) {
        cleanCarry[uid] = Math.max(-500000, Math.min(500000, num));
      }
    }
  }

  try {
    const ref = doc(db, 'messes', params.messId, 'months', params.month);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updates: Record<string, unknown> = {
        status: params.status,
        fixedCostPerMember: cleanFixed,
        note: clampStr(params.note, 300),
        updatedBy: params.updatedBy,
        updatedAt: serverTimestamp(),
      };
      if (cleanCarry !== undefined) {
        updates.carryForwardBalances = cleanCarry;
      }
      await updateDoc(ref, updates);
      const prev = snap.data();
      const changes: string[] = [];
      if (prev.status !== params.status) changes.push(`status: ${prev.status}→${params.status}`);
      if (Number(prev.fixedCostPerMember ?? 0) !== cleanFixed) {
        changes.push(`fixed: ${prev.fixedCostPerMember ?? 0}→${cleanFixed}`);
      }
      if (changes.length > 0) {
        recordActivityLog({
          messId: params.messId,
          month: params.month,
          entityType: 'month',
          action: 'update',
          actorUid: params.updatedBy,
          targetName: params.month,
          summary: `Updated month ${params.month} settings`,
          detail: changes.join(' · '),
        });
      }
    } else {
      const payload: Record<string, unknown> = {
        messId: params.messId,
        month: params.month,
        status: params.status,
        fixedCostPerMember: cleanFixed,
        note: clampStr(params.note, 300),
        updatedBy: params.updatedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanCarry !== undefined) {
        payload.carryForwardBalances = cleanCarry;
      }
      await setDoc(ref, payload);
      recordActivityLog({
        messId: params.messId,
        month: params.month,
        entityType: 'month',
        action: 'create',
        actorUid: params.updatedBy,
        targetName: params.month,
        summary: `Initialized month ${params.month} (${params.status})`,
        detail: cleanFixed > 0 ? `Fixed cost/member: ${cleanFixed}` : '',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function transferManagerAtomic(params: {
  messId: string;
  currentAdminUid: string;
  nextAdminUid: string;
  demoteSelf: boolean;
}): Promise<void> {
  const path = `messes/${params.messId}/members/${params.nextAdminUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'messes', params.messId, 'members', params.nextAdminUid), {
      role: 'admin',
      updatedAt: serverTimestamp(),
    });
    if (params.demoteSelf && params.currentAdminUid !== params.nextAdminUid) {
      batch.update(doc(db, 'messes', params.messId, 'members', params.currentAdminUid), {
        role: 'member',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function archiveMessAtomic(params: {
  messId: string;
  inviteCode: string;
  uid: string;
}): Promise<void> {
  const path = `messes/${params.messId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'messes', params.messId), {
      status: 'archived',
      updatedAt: serverTimestamp(),
    });
    if (params.inviteCode) {
      batch.update(doc(db, 'inviteCodes', params.inviteCode), {
        active: false,
      });
    }
    batch.delete(doc(db, 'users', params.uid, 'memberships', params.messId));
    batch.update(doc(db, 'users', params.uid), {
      activeMessId: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function getInviteShareUrl(inviteCode: string): string {
  return `${window.location.origin}/?join=${encodeURIComponent(inviteCode)}`;
}

export function buildRef(messId: string, sub: string) {
  return collection(db, 'messes', messId, sub);
}

// --- Monthly Fixed Utility Bills ---
export async function saveUtilityBill(params: {
  messId: string;
  month: string;
  category: UtilityCategory;
  title: string;
  amount: number;
  splitCount: number;
  dueDate: string;
  note: string;
  createdBy: string;
  existingId?: string;
  paidMemberUids?: string[];
}): Promise<void> {
  const utilityId = params.existingId || safeId('util');
  const path = `messes/${params.messId}/utilities/${utilityId}`;
  const cleanAmount = Math.min(1000000, Math.max(1, sanitizeRound(params.amount)));
  const cleanSplit = Math.min(500, Math.max(1, Math.round(params.splitCount)));
  const perMemberAmount = sanitizeRound(cleanAmount / cleanSplit);
  const cleanTitle = clampStr(params.title, 80) || 'Utility Bill';
  const cleanNote = clampStr(params.note, 200);
  const cleanDue = /^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)
    ? params.dueDate
    : `${params.month}-05`;

  try {
    const ref = doc(db, 'messes', params.messId, 'utilities', utilityId);
    if (params.existingId) {
      await updateDoc(ref, {
        category: params.category,
        title: cleanTitle,
        amount: cleanAmount,
        splitCount: cleanSplit,
        perMemberAmount,
        dueDate: cleanDue,
        paidMemberUids: (params.paidMemberUids || []).slice(0, 100),
        note: cleanNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        month: params.month,
        category: params.category,
        title: cleanTitle,
        amount: cleanAmount,
        splitCount: cleanSplit,
        perMemberAmount,
        dueDate: cleanDue,
        paidMemberUids: (params.paidMemberUids || []).slice(0, 100),
        note: cleanNote,
        createdBy: params.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      recordActivityLog({
        messId: params.messId,
        month: params.month,
        entityType: 'utility',
        action: 'create',
        actorUid: params.createdBy,
        targetName: cleanTitle,
        summary: `Added utility bill: ${cleanTitle} (${cleanAmount})`,
        detail: `${params.category} · ${perMemberAmount}/member`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUtilityPaidMembers(
  messId: string,
  utilityId: string,
  paidMemberUids: string[],
): Promise<void> {
  const path = `messes/${messId}/utilities/${utilityId}`;
  try {
    await updateDoc(doc(db, 'messes', messId, 'utilities', utilityId), {
      paidMemberUids: Array.from(new Set(paidMemberUids)).slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUtilityBill(messId: string, utilityId: string): Promise<void> {
  const path = `messes/${messId}/utilities/${utilityId}`;
  try {
    const ref = doc(db, 'messes', messId, 'utilities', utilityId);
    const snap = await getDoc(ref);
    const prev = snap.exists() ? snap.data() : null;
    await deleteDoc(ref);
    if (prev) {
      recordActivityLog({
        messId,
        month: String(prev.month || ''),
        entityType: 'utility',
        action: 'delete',
        targetName: String(prev.title || ''),
        summary: `Deleted utility bill: ${String(prev.title || 'Bill')} (${prev.amount ?? 0})`,
        detail: String(prev.category || ''),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Mess Notice Board ---
export async function saveMessNotice(params: {
  messId: string;
  title: string;
  body: string;
  priority: NoticePriority;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  existingId?: string;
}): Promise<void> {
  const noticeId = params.existingId || safeId('not');
  const path = `messes/${params.messId}/notices/${noticeId}`;
  const cleanTitle = clampStr(params.title, 100);
  const cleanBody = clampStr(params.body, 600);
  if (!cleanTitle || !cleanBody) return;

  try {
    const ref = doc(db, 'messes', params.messId, 'notices', noticeId);
    if (params.existingId) {
      await updateDoc(ref, {
        title: cleanTitle,
        body: cleanBody,
        priority: params.priority,
        pinned: Boolean(params.pinned),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        title: cleanTitle,
        body: cleanBody,
        priority: params.priority,
        pinned: Boolean(params.pinned),
        authorUid: params.authorUid,
        authorName: clampStr(params.authorName, 60) || 'Admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleNoticePinned(
  messId: string,
  noticeId: string,
  pinned: boolean,
): Promise<void> {
  const path = `messes/${messId}/notices/${noticeId}`;
  try {
    await updateDoc(doc(db, 'messes', messId, 'notices', noticeId), {
      pinned: Boolean(pinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMessNotice(messId: string, noticeId: string): Promise<void> {
  const path = `messes/${messId}/notices/${noticeId}`;
  try {
    await deleteDoc(doc(db, 'messes', messId, 'notices', noticeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Mess Polls & Votes ---
export async function createMessPoll(params: {
  messId: string;
  question: string;
  options: string[];
  createdByUid: string;
  createdByName: string;
}): Promise<void> {
  const pollId = safeId('poll');
  const path = `messes/${params.messId}/polls/${pollId}`;
  const cleanQuestion = clampStr(params.question, 160);
  const cleanOptions = params.options
    .map((o) => clampStr(o, 80))
    .filter((o) => o.length > 0)
    .slice(0, 8);
  if (cleanQuestion.length < 3 || cleanOptions.length < 2) {
    throw new Error('Please enter a question and at least 2 options.');
  }

  try {
    await setDoc(doc(db, 'messes', params.messId, 'polls', pollId), {
      messId: params.messId,
      question: cleanQuestion,
      options: cleanOptions,
      status: 'open',
      createdByUid: params.createdByUid,
      createdByName: clampStr(params.createdByName, 60) || 'Member',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setMessPollStatus(
  messId: string,
  pollId: string,
  status: PollStatus,
): Promise<void> {
  const path = `messes/${messId}/polls/${pollId}`;
  try {
    await updateDoc(doc(db, 'messes', messId, 'polls', pollId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMessPoll(messId: string, pollId: string): Promise<void> {
  const path = `messes/${messId}/polls/${pollId}`;
  try {
    await deleteDoc(doc(db, 'messes', messId, 'polls', pollId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function castPollVote(params: {
  messId: string;
  pollId: string;
  voterUid: string;
  voterName: string;
  optionIndex: number;
}): Promise<void> {
  const voteId = `${params.pollId}_${params.voterUid}`;
  const path = `messes/${params.messId}/pollVotes/${voteId}`;
  const ref = doc(db, 'messes', params.messId, 'pollVotes', voteId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        voterName: clampStr(params.voterName, 60) || 'Member',
        optionIndex: Math.max(0, Math.round(params.optionIndex)),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        pollId: params.pollId,
        voterUid: params.voterUid,
        voterName: clampStr(params.voterName, 60) || 'Member',
        optionIndex: Math.max(0, Math.round(params.optionIndex)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Meal Cut-off Time Config ---
export const DEFAULT_MEAL_CUTOFF: MealCutoffConfig = {
  enabled: false,
  breakfast: '07:30',
  lunch: '10:30',
  dinner: '17:30',
};

export async function saveMealCutoff(messId: string, config: MealCutoffConfig): Promise<void> {
  const path = `messes/${messId}`;
  const safeTime = (t: string, fallback: string) => (/^[0-2][0-9]:[0-5][0-9]$/.test(t) ? t : fallback);
  try {
    await updateDoc(doc(db, 'messes', messId), {
      mealCutoff: {
        enabled: Boolean(config.enabled),
        breakfast: safeTime(config.breakfast, '07:30'),
        lunch: safeTime(config.lunch, '10:30'),
        dinner: safeTime(config.dinner, '17:30'),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function isMealSlotLockedByCutoff(
  cutoff: MealCutoffConfig | undefined,
  dateISO: string,
  slot: 'breakfast' | 'lunch' | 'dinner',
): boolean {
  if (!cutoff?.enabled) return false;
  const now = new Date();
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (dateISO < todayISO) return true;
  if (dateISO > todayISO) return false;
  const timeStr = cutoff[slot] || '23:59';
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return false;
  const nowMins = now.getHours() * 60 + now.getMinutes();
  return nowMins >= h * 60 + m;
}

// --- Bazar Duty Roster ---
export async function saveBazarDuty(params: {
  messId: string;
  date: string;
  memberUid: string;
  memberName: string;
  note: string;
  status?: DutyStatus;
  createdBy: string;
  existingId?: string;
}): Promise<void> {
  const dutyId = params.existingId || safeId('duty');
  const path = `messes/${params.messId}/bazarDuties/${dutyId}`;
  try {
    const ref = doc(db, 'messes', params.messId, 'bazarDuties', dutyId);
    if (params.existingId) {
      await updateDoc(ref, {
        date: params.date,
        month: params.date.slice(0, 7),
        memberUid: params.memberUid,
        memberName: clampStr(params.memberName, 60) || 'Member',
        note: clampStr(params.note, 160),
        status: params.status || 'pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        date: params.date,
        month: params.date.slice(0, 7),
        memberUid: params.memberUid,
        memberName: clampStr(params.memberName, 60) || 'Member',
        note: clampStr(params.note, 160),
        status: params.status || 'pending',
        createdBy: params.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBazarDutyStatus(
  messId: string,
  dutyId: string,
  status: DutyStatus,
): Promise<void> {
  const path = `messes/${messId}/bazarDuties/${dutyId}`;
  try {
    await updateDoc(doc(db, 'messes', messId, 'bazarDuties', dutyId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBazarDuty(messId: string, dutyId: string): Promise<void> {
  const path = `messes/${messId}/bazarDuties/${dutyId}`;
  try {
    await deleteDoc(doc(db, 'messes', messId, 'bazarDuties', dutyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Shared Shopping List ---
export async function addShoppingItem(params: {
  messId: string;
  name: string;
  quantity: string;
  estimatedCost: number;
  addedByUid: string;
  addedByName: string;
}): Promise<void> {
  const itemId = safeId('shp');
  const path = `messes/${params.messId}/shoppingItems/${itemId}`;
  const cleanCost = Math.min(100000, Math.max(0, sanitizeRound(params.estimatedCost || 0)));
  try {
    await setDoc(doc(db, 'messes', params.messId, 'shoppingItems', itemId), {
      messId: params.messId,
      name: clampStr(params.name, 80),
      quantity: clampStr(params.quantity, 40),
      estimatedCost: cleanCost,
      bought: false,
      expenseLogged: false,
      addedByUid: params.addedByUid,
      addedByName: clampStr(params.addedByName, 60) || 'Member',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShoppingItem(
  messId: string,
  itemId: string,
  updates: { name?: string; quantity?: string; estimatedCost?: number; bought?: boolean; expenseLogged?: boolean },
): Promise<void> {
  const path = `messes/${messId}/shoppingItems/${itemId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) payload.name = clampStr(updates.name, 80);
    if (updates.quantity !== undefined) payload.quantity = clampStr(updates.quantity, 40);
    if (updates.estimatedCost !== undefined) payload.estimatedCost = Math.min(100000, Math.max(0, sanitizeRound(updates.estimatedCost)));
    if (updates.bought !== undefined) payload.bought = Boolean(updates.bought);
    if (updates.expenseLogged !== undefined) payload.expenseLogged = Boolean(updates.expenseLogged);
    await updateDoc(doc(db, 'messes', messId, 'shoppingItems', itemId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShoppingItem(messId: string, itemId: string): Promise<void> {
  const path = `messes/${messId}/shoppingItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'messes', messId, 'shoppingItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Weekly Menu Planner ---
export async function saveWeeklyMenuDay(params: {
  messId: string;
  dayKey: WeekDayKey;
  breakfast: string;
  lunch: string;
  dinner: string;
  updatedBy: string;
}): Promise<void> {
  const path = `messes/${params.messId}/weeklyMenu/${params.dayKey}`;
  try {
    const ref = doc(db, 'messes', params.messId, 'weeklyMenu', params.dayKey);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        breakfast: clampStr(params.breakfast, 120),
        lunch: clampStr(params.lunch, 120),
        dinner: clampStr(params.dinner, 120),
        updatedBy: params.updatedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        dayKey: params.dayKey,
        breakfast: clampStr(params.breakfast, 120),
        lunch: clampStr(params.lunch, 120),
        dinner: clampStr(params.dinner, 120),
        updatedBy: params.updatedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- House Rules ---
export async function saveHouseRule(params: {
  messId: string;
  title: string;
  description: string;
  category: RuleCategory;
  order: number;
  createdBy: string;
  existingId?: string;
}): Promise<void> {
  const ruleId = params.existingId || safeId('rule');
  const path = `messes/${params.messId}/houseRules/${ruleId}`;
  try {
    const ref = doc(db, 'messes', params.messId, 'houseRules', ruleId);
    if (params.existingId) {
      await updateDoc(ref, {
        title: clampStr(params.title, 80),
        description: clampStr(params.description, 360),
        category: params.category,
        order: Math.min(999, Math.max(0, Math.round(params.order))),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        title: clampStr(params.title, 80),
        description: clampStr(params.description, 360),
        category: params.category,
        order: Math.min(999, Math.max(0, Math.round(params.order))),
        createdBy: params.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteHouseRule(messId: string, ruleId: string): Promise<void> {
  const path = `messes/${messId}/houseRules/${ruleId}`;
  try {
    await deleteDoc(doc(db, 'messes', messId, 'houseRules', ruleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Payment Info (for WhatsApp due reminders) ---
export async function saveMessPaymentInfo(messId: string, paymentInfo: string): Promise<void> {
  const path = `messes/${messId}`;
  try {
    await updateDoc(doc(db, 'messes', messId), {
      paymentInfo: clampStr(paymentInfo, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Personal Other Charges ---
export async function savePersonalCharge(params: {
  messId: string;
  date: string;
  memberUid: string;
  memberName: string;
  title: string;
  amount: number;
  note: string;
  createdBy: string;
  existingId?: string;
}): Promise<void> {
  const chargeId = params.existingId || safeId('pch');
  const path = `messes/${params.messId}/personalCharges/${chargeId}`;
  const cleanAmount = Math.min(500000, Math.max(0.01, sanitizeRound(params.amount)));
  try {
    const ref = doc(db, 'messes', params.messId, 'personalCharges', chargeId);
    if (params.existingId) {
      await updateDoc(ref, {
        month: params.date.slice(0, 7),
        date: params.date,
        memberUid: params.memberUid,
        memberName: clampStr(params.memberName, 60) || 'Member',
        title: clampStr(params.title, 80) || 'Personal Charge',
        amount: cleanAmount,
        note: clampStr(params.note, 200),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        month: params.date.slice(0, 7),
        date: params.date,
        memberUid: params.memberUid,
        memberName: clampStr(params.memberName, 60) || 'Member',
        title: clampStr(params.title, 80) || 'Personal Charge',
        amount: cleanAmount,
        note: clampStr(params.note, 200),
        createdBy: params.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      recordActivityLog({
        messId: params.messId,
        month: params.date.slice(0, 7),
        entityType: 'personal_charge',
        action: 'create',
        actorUid: params.createdBy,
        targetName: params.memberName,
        summary: `Added personal charge for ${params.memberName}: ${clampStr(params.title, 60)} (${cleanAmount})`,
        detail: params.date,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePersonalCharge(messId: string, chargeId: string): Promise<void> {
  const path = `messes/${messId}/personalCharges/${chargeId}`;
  try {
    const ref = doc(db, 'messes', messId, 'personalCharges', chargeId);
    const snap = await getDoc(ref);
    const prev = snap.exists() ? snap.data() : null;
    await deleteDoc(ref);
    if (prev) {
      recordActivityLog({
        messId,
        month: String(prev.month || ''),
        entityType: 'personal_charge',
        action: 'delete',
        targetName: String(prev.memberName || ''),
        summary: `Deleted personal charge for ${String(prev.memberName || 'Member')}: ${String(prev.title || '')} (${prev.amount ?? 0})`,
        detail: String(prev.date || ''),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Leave / Off-Meal Calendar ---
export async function saveMealLeave(params: {
  messId: string;
  memberUid: string;
  memberName: string;
  startDate: string;
  endDate: string;
  reason: string;
  createdBy: string;
}): Promise<void> {
  const leaveId = safeId('lev');
  const path = `messes/${params.messId}/mealLeaves/${leaveId}`;
  const start = params.startDate;
  const end = params.endDate >= start ? params.endDate : start;
  try {
    await setDoc(doc(db, 'messes', params.messId, 'mealLeaves', leaveId), {
      messId: params.messId,
      memberUid: params.memberUid,
      memberName: clampStr(params.memberName, 60) || 'Member',
      startDate: start,
      endDate: end,
      reason: clampStr(params.reason, 160),
      createdBy: params.createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMealLeave(messId: string, leaveId: string): Promise<void> {
  const path = `messes/${messId}/mealLeaves/${leaveId}`;
  try {
    await deleteDoc(doc(db, 'messes', messId, 'mealLeaves', leaveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function isDateInLeave(dateISO: string, startDate: string, endDate: string): boolean {
  return dateISO >= startDate && dateISO <= endDate;
}

// --- Special Feast / Tour Events ---
export async function saveFeastEvent(params: {
  messId: string;
  title: string;
  date: string;
  totalAmount: number;
  participantUids: string[];
  paidMemberUids?: string[];
  status?: FeastStatus;
  note: string;
  createdBy: string;
  existingId?: string;
}): Promise<void> {
  const feastId = params.existingId || safeId('fst');
  const path = `messes/${params.messId}/feastEvents/${feastId}`;
  const cleanAmount = Math.min(2000000, Math.max(1, sanitizeRound(params.totalAmount)));
  const cleanParticipants = Array.from(new Set(params.participantUids)).slice(0, 100);
  const cleanPaid = Array.from(new Set(params.paidMemberUids || []))
    .filter((uid) => cleanParticipants.includes(uid))
    .slice(0, 100);
  try {
    const ref = doc(db, 'messes', params.messId, 'feastEvents', feastId);
    if (params.existingId) {
      await updateDoc(ref, {
        title: clampStr(params.title, 80) || 'Feast Event',
        date: params.date,
        totalAmount: cleanAmount,
        participantUids: cleanParticipants,
        paidMemberUids: cleanPaid,
        status: params.status || 'open',
        note: clampStr(params.note, 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        title: clampStr(params.title, 80) || 'Feast Event',
        date: params.date,
        totalAmount: cleanAmount,
        participantUids: cleanParticipants,
        paidMemberUids: cleanPaid,
        status: params.status || 'open',
        note: clampStr(params.note, 300),
        createdBy: params.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateFeastPaidMembers(
  messId: string,
  feastId: string,
  paidMemberUids: string[],
  status: FeastStatus,
): Promise<void> {
  const path = `messes/${messId}/feastEvents/${feastId}`;
  try {
    await updateDoc(doc(db, 'messes', messId, 'feastEvents', feastId), {
      paidMemberUids: Array.from(new Set(paidMemberUids)).slice(0, 100),
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFeastEvent(messId: string, feastId: string): Promise<void> {
  const path = `messes/${messId}/feastEvents/${feastId}`;
  try {
    await deleteDoc(doc(db, 'messes', messId, 'feastEvents', feastId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Emergency Contacts Directory ---
export async function saveEmergencyContact(params: {
  messId: string;
  name: string;
  phone: string;
  category: ContactCategory;
  note: string;
  createdBy: string;
  existingId?: string;
}): Promise<void> {
  const contactId = params.existingId || safeId('cnt');
  const path = `messes/${params.messId}/emergencyContacts/${contactId}`;
  try {
    const ref = doc(db, 'messes', params.messId, 'emergencyContacts', contactId);
    if (params.existingId) {
      await updateDoc(ref, {
        name: clampStr(params.name, 60) || 'Contact',
        phone: clampStr(params.phone, 24),
        category: params.category,
        note: clampStr(params.note, 160),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        messId: params.messId,
        name: clampStr(params.name, 60) || 'Contact',
        phone: clampStr(params.phone, 24),
        category: params.category,
        note: clampStr(params.note, 160),
        createdBy: params.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEmergencyContact(messId: string, contactId: string): Promise<void> {
  const path = `messes/${messId}/emergencyContacts/${contactId}`;
  try {
    await deleteDoc(doc(db, 'messes', messId, 'emergencyContacts', contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
