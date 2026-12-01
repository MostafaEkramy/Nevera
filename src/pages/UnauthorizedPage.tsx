import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldX, ArrowLeft } from 'lucide-react';
import Button from '@/components/ui/Button';

export const UnauthorizedPage: React.FC = () => {
  return (
    <div className="min-h-[75vh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full p-8 sm:p-10 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center">
          <ShieldX className="w-8 h-8" />
        </div>

        <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
          Access Denied
        </h1>

        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          You do not have administrative or clinical credentials to view this protected resource.
        </p>

        <Link to="/" className="w-full mt-2">
          <Button icon={ArrowLeft} fullWidth>
            Return to Store
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default UnauthorizedPage;
