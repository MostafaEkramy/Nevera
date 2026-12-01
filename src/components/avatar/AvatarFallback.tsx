import React from 'react';
import { User, Activity, Volume2 } from 'lucide-react';
import { cn } from '@/utils/helpers';

export interface AvatarFallbackProps {
  audioLevel?: number;
  pharmacistName?: string;
  className?: string;
}

export const AvatarFallback: React.FC<AvatarFallbackProps> = ({
  audioLevel = 0,
  pharmacistName = 'Licensed Pharmacist',
  className,
}) => {
  const isSpeaking = audioLevel > 0.05;

  return (
    <div
      className={cn(
        'relative w-full h-full min-h-[320px] rounded-3xl bg-gradient-to-b from-[#2A0019] via-[#1A000F] to-[#12000A] border border-burgundy-primary/30 flex flex-col items-center justify-center p-8 overflow-hidden shadow-2xl',
        className
      )}
    >
      {/* Background Animated Glows */}
      <div
        className={cn(
          'absolute w-64 h-64 rounded-full bg-burgundy-primary/20 blur-3xl pointer-events-none transition-all duration-300',
          isSpeaking && 'scale-125 bg-burgundy-primary/35'
        )}
      />

      {/* Avatar Central Visual */}
      <div className="relative flex items-center justify-center mb-6">
        {/* Pulsing Audio Reactive Outer Ring */}
        <div
          className="absolute rounded-full border border-burgundy-rose/40 transition-all duration-150"
          style={{
            width: `${120 + audioLevel * 70}px`,
            height: `${120 + audioLevel * 70}px`,
            opacity: Math.max(0.2, audioLevel * 1.5),
          }}
        />

        {/* Second Ring */}
        <div
          className="absolute rounded-full border border-burgundy-primary/50 transition-all duration-200"
          style={{
            width: `${100 + audioLevel * 40}px`,
            height: `${100 + audioLevel * 40}px`,
          }}
        />

        {/* Center Circle */}
        <div className="relative w-24 h-24 rounded-full bg-gradient-to-tr from-burgundy-deep to-burgundy-primary border-2 border-burgundy-rose/60 flex items-center justify-center shadow-lg">
          <User className="w-12 h-12 text-cream" />
        </div>
      </div>

      {/* Pharmacist Title & Live Status */}
      <div className="text-center z-10 flex flex-col items-center gap-1.5">
        <h3 className="font-serif text-lg font-semibold text-cream tracking-wide">
          {pharmacistName}
        </h3>
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-burgundy-primary/20 border border-burgundy-rose/30 text-xs text-burgundy-rose">
          {isSpeaking ? (
            <>
              <Volume2 className="w-3.5 h-3.5 text-cream animate-pulse" />
              <span className="text-cream font-medium">Speaking...</span>
            </>
          ) : (
            <>
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>Audio Live • Active Session</span>
            </>
          )}
        </div>
      </div>

      {/* Note about 3D model */}
      <p className="text-[10px] text-stone-500 mt-6 tracking-wider uppercase font-sans">
        NEVERA Pharmacist Consultation Suite
      </p>
    </div>
  );
};

export default AvatarFallback;
