import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Video, Sparkles, CheckCircle2, AudioLines } from 'lucide-react';
import Button from '@/components/ui/Button';

export const ConsultationIntro: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="relative rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-burgundy-deep via-burgundy-primary to-[#2B0019] text-white p-7 sm:p-14 lg:p-16 shadow-2xl border border-white/10">
        {/* Subtle Background Radial Highlights */}
        <div className="absolute -top-24 end-0 w-96 h-96 rounded-full bg-burgundy-wine/40 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 start-0 w-80 h-80 rounded-full bg-burgundy-rose/20 blur-3xl pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-12 items-center text-start relative z-10">
          <div className="lg:col-span-7 flex flex-col gap-5 sm:gap-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-blush border border-white/15 w-fit">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Core NEVERA Differentiator</span>
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-cream leading-[1.15]">
              {t('home.consultation.title')}
            </h2>

            <p className="text-sm sm:text-base text-blush/85 leading-relaxed max-w-xl">
              {t('home.consultation.description')}
            </p>

            <ul className="flex flex-col gap-3 text-xs sm:text-sm text-cream/90 pt-1">
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>100% Real human licensed pharmacists — never automated medical chatbots</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Live audio consultation paired with interactive 3D Pharmacist Avatar</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Personalized skincare routine created directly into your profile</span>
              </li>
            </ul>

            <div className="pt-3">
              <Link to="/consultation">
                <Button
                  size="lg"
                  variant="cream"
                  icon={Video}
                  style={{ color: '#4A002D', backgroundColor: '#FFF9F0' }}
                  className="btn-cream rounded-2xl !bg-[#FFF9F0] !text-[#4A002D] hover:!bg-white font-bold px-8 shadow-xl"
                >
                  {t('home.consultation.cta')}
                </Button>
              </Link>
            </div>
          </div>

          {/* Visual Showcase Card */}
          <div className="lg:col-span-5 relative flex justify-center lg:justify-end">
            <div className="w-full max-w-sm rounded-3xl bg-black/25 backdrop-blur-xl border border-white/20 p-5 sm:p-6 flex flex-col gap-4 shadow-2xl">
              <div className="w-full aspect-[4/3] rounded-2xl bg-gradient-to-tr from-burgundy-deep via-burgundy-primary to-burgundy-wine overflow-hidden relative flex flex-col items-center justify-center border border-white/15 gap-4">
                <div className="w-20 h-20 rounded-full bg-cream/10 border-2 border-cream/35 flex items-center justify-center shadow-lg">
                  <Video className="w-8 h-8 text-cream" />
                </div>
                <div className="flex items-center gap-1.5 text-blush/90">
                  <AudioLines className="w-5 h-5 animate-pulse" />
                  <span className="text-xs font-medium tracking-wide">HD Voice + 3D Avatar</span>
                </div>
                <div className="absolute bottom-3 start-3 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md text-[10px] text-cream flex items-center gap-1.5 border border-white/15">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Real-time WebRTC Consultation</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-blush/90 pt-1">
                <span className="font-serif font-semibold">Smart Queue Assignment</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[11px] border border-emerald-400/25">
                  Active Service
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ConsultationIntro;
