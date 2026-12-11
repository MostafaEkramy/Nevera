import { useEffect, useRef, useState } from 'react';

export interface AudioAnalyzerResult {
  audioLevel: number; // 0.0 to 1.0
  isSpeaking: boolean;
}

export function useAudioAnalyzer(stream: MediaStream | null): AudioAnalyzerResult {
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastUiUpdateRef = useRef(0);
  const lastAudioLevelRef = useRef(0);
  const lastSpeakingRef = useRef(false);

  useEffect(() => {
    if (!stream || stream.getAudioTracks().length === 0) {
      setAudioLevel(0);
      setIsSpeaking(false);
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.5;
      analyserRef.current = analyser;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      sourceRef.current = source;

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const checkAudio = () => {
        if (!analyserRef.current) return;

        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }

        const average = sum / bufferLength;
        const normalizedLevel = Math.min(1, average / 128);
        const speaking = normalizedLevel > 0.08;
        const now = performance.now();

        // Audio samples arrive every frame. Keep speech animation responsive
        // while limiting UI updates to 20 fps and ignoring tiny level changes.
        if (speaking !== lastSpeakingRef.current) {
          lastSpeakingRef.current = speaking;
          setIsSpeaking(speaking);
        }
        if (now - lastUiUpdateRef.current >= 50 && Math.abs(normalizedLevel - lastAudioLevelRef.current) >= 0.015) {
          lastUiUpdateRef.current = now;
          lastAudioLevelRef.current = normalizedLevel;
          setAudioLevel(normalizedLevel);
        }

        animationFrameRef.current = requestAnimationFrame(checkAudio);
      };

      checkAudio();
    } catch (e) {
      console.warn('AudioContext not supported or permission blocked:', e);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (sourceRef.current) {
        sourceRef.current.disconnect();
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, [stream]);

  return { audioLevel, isSpeaking };
}
