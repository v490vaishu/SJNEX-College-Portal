import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
  X,
  ZoomIn,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { ComplaintPhotoRecord } from '../../types/sjnex';
import {
  compressComplaintPhoto,
  removeComplaintPhoto,
  saveComplaintPhoto,
} from '../../services/photoService';

interface ComplaintPhotoCardProps {
  complaintId: string;
  canManage?: boolean;
}

export const ComplaintPhotoCard: React.FC<ComplaintPhotoCardProps> = ({
  complaintId,
  canManage = false,
}) => {
  const [photo, setPhoto] = useState<ComplaintPhotoRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!complaintId) {
      setPhoto(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);

    const unsubscribe = onSnapshot(
      doc(db, 'complaintPhotos', complaintId),
      (snap) => {
        setPhoto(snap.exists() ? (snap.data() as ComplaintPhotoRecord) : null);
        setLoading(false);
      },
      (err) => {
        console.warn('Could not listen to complaint photo:', err);
        setPhoto(null);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [complaintId]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const prepared = await compressComplaintPhoto(file);
      const saved = await saveComplaintPhoto(complaintId, prepared);
      setPhoto(saved);
      setNotice(photo ? 'Complaint photo updated successfully.' : 'Complaint photo uploaded successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await removeComplaintPhoto(complaintId);
      setPhoto(null);
      setLightboxOpen(false);
      setNotice('Complaint photo removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove photo.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="pt-3 border-t border-[#D4E0F0]">
        <div className="h-24 rounded-xl bg-[#D4E0F0]/50 animate-pulse" />
      </div>
    );
  }

  if (!photo && !canManage) {
    return null;
  }

  return (
    <div className="pt-3 border-t border-[#D4E0F0] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#1E293B] flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-[#2857CC]" />
          Attached Evidence Photo
        </p>

        {canManage && (
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#2857CC]/30 bg-[#2857CC]/8 text-[11px] font-semibold text-[#2857CC] hover:bg-[#2857CC] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <Camera className="w-3 h-3" />
              )}
              {photo ? 'Change Photo' : 'Upload Photo'}
            </button>
            {photo && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRemove()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D92D43]/30 bg-[#D92D43]/10 text-[11px] font-semibold text-[#9E1D2F] hover:bg-[#D92D43] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3 h-3" />
                Remove
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-[#D92D43]/10 border border-[#D92D43]/30 text-xs text-[#9E1D2F] flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-[#D92D43] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-2.5 rounded-xl bg-[#128653]/12 border border-[#128653]/35 text-xs text-[#0B5D38] flex items-start gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#128653] shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {photo ? (
        <div className="relative group rounded-xl overflow-hidden border border-[#D4E0F0] bg-[#EBF1F9]">
          <img
            src={photo.photoDataUrl}
            alt={`Evidence attachment: ${photo.fileName}`}
            onClick={() => setLightboxOpen(true)}
            className="w-full max-h-64 object-cover cursor-zoom-in"
          />
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2857CC]/90 text-white text-[11px] font-semibold backdrop-blur-xs hover:bg-[#128653] transition-colors cursor-pointer shadow-sm"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            View Full Photo
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={!canManage || busy}
          onClick={() => canManage && fileInputRef.current?.click()}
          className="w-full rounded-xl border border-dashed border-[#238DBB]/70 bg-[#238DBB]/10 hover:bg-[#238DBB]/16 px-4 py-4 text-center transition-all cursor-pointer disabled:cursor-default disabled:opacity-75"
        >
          <p className="text-xs font-semibold text-[#156A8B]">
            No evidence photo attached yet. Click here to upload a photo while this complaint is open.
          </p>
        </button>
      )}

      {lightboxOpen && photo && (
        <div
          className="fixed inset-0 z-50 bg-[#1E293B]/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#D4E0F0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1 bg-[linear-gradient(to_right,#2857CC,#238DBB,#128653,#D4A900,#D97324,#D92D43,#D92E7A)]" />
            <div className="px-4 py-3 bg-gradient-to-r from-[#2857CC] to-[#238DBB] text-white flex items-center justify-between gap-3">
              <span className="text-xs font-semibold truncate">{photo.fileName}</span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                aria-label="Close photo preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#1E293B] flex items-center justify-center max-h-[78vh] overflow-auto p-2">
              <img
                src={photo.photoDataUrl}
                alt={photo.fileName}
                className="max-w-full max-h-[74vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
