import { useEffect, useRef, useState, useCallback } from 'react';
import { WebRTCAudioService } from '@/services/webrtc';

export interface UseWebRTCOptions {
  consultationId: string;
  role: 'caller' | 'callee';
  autoStart?: boolean;
}

export function useWebRTC({ consultationId, role, autoStart = true }: UseWebRTCOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState>('new');
  const [callDuration, setCallDuration] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const serviceRef = useRef<WebRTCAudioService | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startDurationTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
  }, []);

  const stopDurationTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      serviceRef.current?.toggleMute(next);
      return next;
    });
  }, []);

  const endCall = useCallback(() => {
    stopDurationTimer();
    serviceRef.current?.cleanup();
    setConnectionState('closed');
  }, [stopDurationTimer]);

  useEffect(() => {
    if (!consultationId || !autoStart) return;

    const service = new WebRTCAudioService(consultationId, role);
    serviceRef.current = service;

    service.onRemoteStream = (stream) => {
      setRemoteStream(stream);
    };

    service.onConnectionStateChange = (state) => {
      setConnectionState(state);
      if (state === 'connected') {
        startDurationTimer();
      } else if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        stopDurationTimer();
      }
    };

    service.onError = (err) => {
      setError(err);
    };

    service
      .initialize()
      .then((stream) => {
        setLocalStream(stream);
        if (role === 'caller') {
          return service.startCall();
        } else {
          return service.answerCall();
        }
      })
      .catch((err) => {
        console.error('Failed to initialize WebRTC call:', err);
        setError(err.message || 'Microphone access failed');
      });

    return () => {
      stopDurationTimer();
      service.cleanup();
    };
  }, [consultationId, role, autoStart, startDurationTimer, stopDurationTimer]);

  return {
    localStream,
    remoteStream,
    isMuted,
    connectionState,
    callDuration,
    error,
    toggleMute,
    endCall,
  };
}
