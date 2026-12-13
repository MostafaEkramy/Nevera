import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, MicOff, PhoneOff, Clock, Shield, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useAudioAnalyzer } from '@/hooks/useAudioAnalyzer';
import { endConsultation, setPharmacistAvailability, subscribeToConsultation } from '@/services/consultations';
import { formatDuration } from '@/utils/helpers';
import PharmacistAvatar from '@/components/avatar/PharmacistAvatar';
import AvatarFallback from '@/components/avatar/AvatarFallback';
import AvatarModelSelect from '@/components/avatar/AvatarModelSelect';
import type { PharmacistModel } from '@/utils/pharmacistAvatar';
import type { Consultation } from '@/types';

export interface AudioCallInterfaceProps {
  consultation: Consultation;
  role: 'caller' | 'callee';
  onCallEnded: () => void;
  avatarModel?: PharmacistModel;
  onAvatarModelChange?: (model: PharmacistModel) => void;
}

export const AudioCallInterface: React.FC<AudioCallInterfaceProps> = ({
  consultation,
  role,
  onCallEnded,
  avatarModel = 'male',
  onAvatarModelChange,
}) => {
  const { t } = useTranslation();
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const endedHandledRef = useRef(false);
  const onCallEndedRef = useRef(onCallEnded);
  useEffect(() => { onCallEndedRef.current = onCallEnded; }, [onCallEnded]);

  const {
    localStream,
    remoteStream,
    remoteModel,
    isMuted,
    connectionState,
    callDuration,
    error,
    toggleMute,
    endCall,
  } = useWebRTC({
    consultationId: consultation.id,
    role,
    avatarModel,
    autoStart: true,
  });

  // Play remote peer audio through speakers
  useEffect(() => {
    const audioEl = remoteAudioRef.current;
    if (audioEl && remoteStream) {
      audioEl.srcObject = remoteStream;
      audioEl.play().catch((err) => {
        console.warn('Audio autoplay delayed until user gesture:', err);
      });
    }
  }, [remoteStream]);

  // Listen if the other party ended the consultation
  useEffect(() => {
    const unsubscribe = subscribeToConsultation(consultation.id, (updated) => {
      if (
        (updated.status === 'ended' || updated.status === 'cancelled') &&
        !endedHandledRef.current
      ) {
        endedHandledRef.current = true;
        endCall();
        if (role === 'callee' && consultation.pharmacistId) {
          setPharmacistAvailability(consultation.pharmacistId, 'available').catch((error) => {
            console.warn('Could not restore pharmacist availability after the customer ended the call:', error);
          });
        }
        onCallEndedRef.current();
      }
    });
    return () => unsubscribe();
  }, [consultation.id, consultation.pharmacistId, endCall, role]);

  // Audio analyzer hooks: customer analyzes remote stream (pharmacist voice) to animate avatar
  // pharmacist analyzes own local stream to preview mouth movement
  const streamToAnalyze = role === 'caller' ? remoteStream : isMuted ? null : localStream;
  const { audioLevel } = useAudioAnalyzer(streamToAnalyze);
  const model = role === 'callee' ? avatarModel : remoteModel;
  const pharmacistName = consultation.pharmacistName || t('clinical.avatarLabel');

  const handleEndCall = async () => {
    if (endedHandledRef.current) return;
    endedHandledRef.current = true;
    endCall();
    try {
      await endConsultation(consultation.id, callDuration);
    } catch {
      endedHandledRef.current = false;
      toast.error(t('clinical.endRetry'));
      return;
    }
    onCallEndedRef.current();
  };

  const displayName =
    role === 'caller'
      ? consultation.pharmacistName || 'Licensed Pharmacist'
      : consultation.customerName || 'Client';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-stone-950/85 backdrop-blur-lg animate-fade-in overflow-hidden">
      {/* Hidden audio output element for remote WebRTC stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      <div className="relative w-full max-w-4xl h-[92vh] max-h-[850px] rounded-3xl bg-[var(--bg-surface)] border border-burgundy-primary/40 shadow-2xl flex flex-col overflow-hidden text-start">
        {/* Call Top Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/30 flex items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-burgundy-primary text-white flex items-center justify-center font-bold text-sm shadow shrink-0">
              {displayName[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="font-serif text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate">
                {displayName}
              </h3>
              <p className="text-[11px] sm:text-xs text-burgundy-primary dark:text-cream font-medium truncate">
                {role === 'caller' ? 'Clinical Skincare Pharmacist' : 'Skincare Consultation'}
              </p>
            </div>
          </div>

          {/* Call Duration Counter & Connection Pill */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-color)] text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] shadow-sm">
              <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-burgundy-primary dark:text-cream" />
              <span>{formatDuration(callDuration)}</span>
            </div>

            <span
              className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${
                connectionState === 'connected'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 animate-pulse'
              }`}
            >
              {connectionState}
            </span>
          </div>
        </div>

        {/* Error Warning (e.g. TURN network limitation) */}
        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {/* 3D Avatar Center Stage */}
        <div className="flex-1 p-4 sm:p-6 flex items-center justify-center min-h-0">
          {model ? (
            <PharmacistAvatar model={model} audioLevel={audioLevel} pharmacistName={pharmacistName}
              className="w-full h-full max-h-[540px]" />
          ) : <AvatarFallback audioLevel={audioLevel} pharmacistName={pharmacistName} />}
        </div>

        {/* Call Controls Bar */}
        <div className="p-6 bg-[var(--bg-muted)]/50 border-t border-[var(--border-subtle)] flex items-center justify-between">
          {role === 'callee' && onAvatarModelChange ? (
            <AvatarModelSelect value={avatarModel} onChange={onAvatarModelChange} />
          ) : <div className="hidden sm:flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span>Encrypted WebRTC Audio Session</span>
          </div>}

          <div className="flex items-center gap-4 mx-auto sm:mx-0">
            {/* Mute Button */}
            <button
              onClick={toggleMute}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 shadow-md ${
                isMuted
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-stone-100 dark:bg-stone-800 text-[var(--text-primary)] hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
              title={isMuted ? t('consultation.call.unmute') : t('consultation.call.mute')}
            >
              {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>

            {/* End Call Button */}
            <button
              onClick={handleEndCall}
              className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center transition-all duration-200 shadow-lg hover:scale-105 active:scale-95"
              title={t('consultation.call.endCall')}
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>

          <div className="hidden sm:block text-xs text-[var(--text-muted)]">
            <span>Room: {consultation.id.slice(0, 8)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudioCallInterface;
