import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Video, ShieldCheck, Sparkles, CheckCircle2 } from 'lucide-react';
import Button from '@/components/ui/Button';

export const ConsultationIntro: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#2E001B] via-[#4A002D] to-[#1E0012] text-white p-6 sm:p-14 lg:p-20 shadow-2xl">
        {/* Subtle Background Radial */}
        <div className="absolute top-0 end-0 w-96 h-96 rounded-full bg-burgundy-primary/30 blur-3xl pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 sm:gap-12 items-center text-start relative z-10">
          <div className="flex flex-col gap-5 sm:gap-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-burgundy-rose border border-white/15 w-fit">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Core NEVERA Differentiator</span>
            </div>

            <h2 className="font-serif text-2xl sm:text-5xl font-bold tracking-tight text-cream leading-tight">
              {t('home.consultation.title')}
            </h2>

            <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl">
              {t('home.consultation.description')}
            </p>

            <ul className="flex flex-col gap-2.5 text-xs sm:text-sm text-stone-200">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>100% Real human licensed pharmacists — never automated medical chatbots</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Live audio consultation paired with interactive 3D Pharmacist Avatar</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Personalized skincare routine created directly into your profile</span>
              </li>
            </ul>

            <div className="pt-4">
              <Link to="/consultation">
                <Button
                  size="lg"
                  variant="cream"
                  icon={Video}
                  style={{ color: '#4A002D', backgroundColor: '#FFF9F0' }}
                  className="btn-cream !bg-[#FFF9F0] !text-[#4A002D] hover:!bg-white font-bold px-8 shadow-xl"
                >
                  {t('home.consultation.cta')}
                </Button>
              </Link>
            </div>
          </div>

          {/* Visual Showcase Card */}
          <div className="relative flex justify-center lg:justify-end">
            <div className="w-full max-w-sm rounded-3xl bg-stone-900/60 backdrop-blur-xl border border-white/20 p-6 flex flex-col gap-4 shadow-2xl">
              <div className="w-full aspect-[4/3] rounded-2xl bg-gradient-to-tr from-burgundy-deep to-burgundy-wine overflow-hidden relative flex items-center justify-center border border-white/10">
                <div className="w-20 h-20 rounded-full bg-cream/10 border-2 border-cream/30 flex items-center justify-center animate-pulse">
                  <Video className="w-8 h-8 text-cream" />
                </div>
                <div className="absolute bottom-3 start-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-[10px] text-cream flex items-center gap-1.5 border border-white/10">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Real-time WebRTC Audio &amp; 3D Avatar</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-stone-300 pt-2">
                <span className="font-serif font-semibold">Smart Queue Assignment</span>
                <span className="text-emerald-400 font-bold">Active Service</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ConsultationIntro;
