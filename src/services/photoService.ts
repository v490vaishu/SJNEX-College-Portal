import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/config';
import {
  ComplaintPhotoRecord,
  PHOTO_LIMITS,
  UserPhotoRecord,
} from '../types/sjnex';

export interface PreparedPhoto {
  photoDataUrl: string;
  fileName: string;
}

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName.trim().replace(/[^\w.\-() ]+/g, '_').slice(0, PHOTO_LIMITS.fileNameMax);
  return cleaned || 'photo.jpg';
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file. Please choose a valid JPG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses an uploaded image client-side using HTML5 Canvas.
 * - Strips camera/GPS EXIF metadata automatically for student privacy.
 * - Keeps payload compact for ₹0 Firebase Spark Firestore storage.
 */
export async function compressImageFile(
  file: File,
  options: {
    maxDimension: number;
    squareCrop?: boolean;
    maxChars: number;
  }
): Promise<PreparedPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image is too large (max 12 MB before compression). Please choose a smaller photo.');
  }

  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Selected image has invalid dimensions.');
  }

  const renderAttempt = (dimension: number, quality: number): string => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable for image processing.');
    }

    if (options.squareCrop) {
      const target = Math.min(dimension, Math.max(srcW, srcH));
      const side = Math.min(srcW, srcH);
      const sx = Math.floor((srcW - side) / 2);
      const sy = Math.floor((srcH - side) / 2);
      canvas.width = target;
      canvas.height = target;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, target, target);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
    } else {
      const scale = Math.min(1, dimension / Math.max(srcW, srcH));
      const outW = Math.max(1, Math.round(srcW * scale));
      const outH = Math.max(1, Math.round(srcH * scale));
      canvas.width = outW;
      canvas.height = outH;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, 0, 0, outW, outH);
    }

    return canvas.toDataURL('image/jpeg', quality);
  };

  const qualities = [0.82, 0.72, 0.62, 0.5, 0.4];
  const scales = [1, 0.8, 0.65];

  for (const scaleFactor of scales) {
    const dim = Math.max(120, Math.round(options.maxDimension * scaleFactor));
    for (const q of qualities) {
      const dataUrl = renderAttempt(dim, q);
      if (dataUrl.length <= options.maxChars) {
        return {
          photoDataUrl: dataUrl,
          fileName: sanitizeFileName(file.name),
        };
      }
    }
  }

  throw new Error('Unable to compress this image within free-tier size limits. Please choose a simpler or smaller photo.');
}

export function compressProfilePhoto(file: File): Promise<PreparedPhoto> {
  return compressImageFile(file, {
    maxDimension: 280,
    squareCrop: true,
    maxChars: PHOTO_LIMITS.profileMaxChars,
  });
}

export function compressComplaintPhoto(file: File): Promise<PreparedPhoto> {
  return compressImageFile(file, {
    maxDimension: 860,
    squareCrop: false,
    maxChars: PHOTO_LIMITS.complaintMaxChars,
  });
}

// =============================================================================
// Student Profile Photo (userPhotos/{uid}) — Owner & Management ONLY
// =============================================================================

export async function fetchUserPhoto(uid: string): Promise<UserPhotoRecord | null> {
  if (!uid) return null;
  try {
    await auth.authStateReady();
    const snap = await getDoc(doc(db, 'userPhotos', uid));
    return snap.exists() ? (snap.data() as UserPhotoRecord) : null;
  } catch (error) {
    // Gracefully return null if rules or network prevent optional avatar load
    console.warn('Could not fetch user photo:', error);
    return null;
  }
}

export async function saveUserPhoto(
  uid: string,
  prepared: PreparedPhoto
): Promise<UserPhotoRecord> {
  await auth.authStateReady();
  const currentUid = auth.currentUser?.uid;
  if (!currentUid || currentUid !== uid) {
    throw new Error('Your login session expired. Please sign in again to update your profile picture.');
  }
  const photoRef = doc(db, 'userPhotos', uid);
  const cleanName = sanitizeFileName(prepared.fileName);

  try {
    const existing = await getDoc(photoRef);
    if (existing.exists()) {
      await updateDoc(photoRef, {
        photoDataUrl: prepared.photoDataUrl,
        fileName: cleanName,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(photoRef, {
        uid,
        photoDataUrl: prepared.photoDataUrl,
        fileName: cleanName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const fresh = await getDoc(photoRef);
    return fresh.exists()
      ? (fresh.data() as UserPhotoRecord)
      : {
          uid,
          photoDataUrl: prepared.photoDataUrl,
          fileName: cleanName,
          createdAt: null,
          updatedAt: null,
        };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `userPhotos/${uid}`);
  }
}

export async function removeUserPhoto(uid: string): Promise<void> {
  await auth.authStateReady();
  const currentUid = auth.currentUser?.uid;
  if (!currentUid || currentUid !== uid) {
    throw new Error('Your login session expired. Please sign in again to remove your profile picture.');
  }
  try {
    await deleteDoc(doc(db, 'userPhotos', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `userPhotos/${uid}`);
  }
}

// =============================================================================
// Complaint Evidence Photo (complaintPhotos/{complaintId})
// =============================================================================

export async function fetchComplaintPhoto(
  complaintId: string
): Promise<ComplaintPhotoRecord | null> {
  if (!complaintId) return null;
  try {
    await auth.authStateReady();
    const snap = await getDoc(doc(db, 'complaintPhotos', complaintId));
    return snap.exists() ? (snap.data() as ComplaintPhotoRecord) : null;
  } catch (error) {
    console.warn('Could not fetch complaint photo:', error);
    return null;
  }
}

export async function saveComplaintPhoto(
  complaintId: string,
  prepared: PreparedPhoto
): Promise<ComplaintPhotoRecord> {
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Your login session expired. Please sign in again to upload a complaint photo.');
  }
  const photoRef = doc(db, 'complaintPhotos', complaintId);
  const cleanName = sanitizeFileName(prepared.fileName);

  try {
    const existing = await getDoc(photoRef);
    if (existing.exists()) {
      await updateDoc(photoRef, {
        photoDataUrl: prepared.photoDataUrl,
        fileName: cleanName,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(photoRef, {
        complaintId,
        studentUid: uid,
        photoDataUrl: prepared.photoDataUrl,
        fileName: cleanName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const fresh = await getDoc(photoRef);
    return fresh.exists()
      ? (fresh.data() as ComplaintPhotoRecord)
      : {
          complaintId,
          studentUid: uid,
          photoDataUrl: prepared.photoDataUrl,
          fileName: cleanName,
          createdAt: null,
          updatedAt: null,
        };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaintPhotos/${complaintId}`);
  }
}

export async function removeComplaintPhoto(complaintId: string): Promise<void> {
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Your login session expired. Please sign in again to remove a complaint photo.');
  }
  try {
    await deleteDoc(doc(db, 'complaintPhotos', complaintId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `complaintPhotos/${complaintId}`);
  }
}
