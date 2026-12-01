import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Sparkles } from 'lucide-react';
import Button from '@/components/ui/Button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[75vh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full p-8 sm:p-10 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl flex flex-col items-center gap-4">
        <span className="font-serif text-7xl font-extrabold text-burgundy-primary/20 dark:text-cream/20">
          404
        </span>

        <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] -mt-4">
          Page Not Found
        </h1>

        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          The beauty secret or clinical page you are seeking could not be found.
        </p>

        <Link to="/" className="w-full mt-2">
          <Button icon={ArrowLeft} fullWidth>
            Go Home
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
