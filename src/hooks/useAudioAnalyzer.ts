import { useEffect, useState } from 'react';

export function useAudioAnalyzer(stream: MediaStream | null) {
  const [sample, setSample] = useState<{ stream: MediaStream; level: number } | null>(null);

  useEffect(() => {
    if (!stream?.getAudioTracks().length) return;
    let context: AudioContext | undefined;
    let source: MediaStreamAudioSourceNode | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const resume = () => {
      if (context?.state === 'suspended') void context.resume().catch(() => {});
    };
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      context = new AudioCtx();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      source = context.createMediaStreamSource(stream);
      source.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      let previous = -1;
      timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const rms = Math.sqrt(sum / samples.length);
        const level = Math.min(1, Math.max(0, (rms - 0.008) * 9));
        if (Math.abs(level - previous) >= 0.015 || (level === 0 && previous !== 0)) {
          previous = level;
          setSample({ stream, level });
        }
      }, 40);
      resume();
      window.addEventListener('pointerdown', resume);
      window.addEventListener('keydown', resume);
    } catch {
      // Audio playback can continue even if the browser cannot analyse the stream.
    }
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', resume);
      window.removeEventListener('keydown', resume);
      source?.disconnect();
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    };
  }, [stream]);

  const audioLevel = sample && sample.stream === stream ? sample.level : 0;
  return { audioLevel, isSpeaking: audioLevel > 0.05 };
}
