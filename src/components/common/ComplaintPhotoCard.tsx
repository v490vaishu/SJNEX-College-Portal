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
      <div className="pt-3 border-t border-slate-100">
        <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (!photo && !canManage) {
    return null;
  }

  return (
    <div className="pt-3 border-t border-slate-100 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-[#2563EB]" />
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
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#2563EB]/30 bg-[#2563EB]/5 text-[11px] font-semibold text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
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
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-[11px] font-semibold text-rose-700 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3 h-3" />
                Remove
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-start gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {photo ? (
        <div className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
          <img
            src={photo.photoDataUrl}
            alt={`Evidence attachment: ${photo.fileName}`}
            onClick={() => setLightboxOpen(true)}
            className="w-full max-h-64 object-cover cursor-zoom-in"
          />
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#172554]/85 text-white text-[11px] font-semibold backdrop-blur-xs hover:bg-[#172554] transition-colors cursor-pointer"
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
          className="w-full rounded-xl border-2 border-dashed border-[#2563EB]/55 bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE]/80 hover:from-[#DBEAFE] hover:to-[#BAE6FD]/70 px-4 py-4 text-center transition-all cursor-pointer disabled:cursor-default disabled:opacity-75"
        >
          <p className="text-xs font-semibold text-[#1D4ED8]">
            No evidence photo attached yet. Click here to upload a photo while this complaint is open.
          </p>
        </button>
      )}

      {lightboxOpen && photo && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#172554] text-white flex items-center justify-between gap-3">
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
            <div className="bg-slate-900 flex items-center justify-center max-h-[78vh] overflow-auto p-2">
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
