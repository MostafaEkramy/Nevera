import { useLocation } from 'react-router-dom';
import { Toaster, useToasterStore } from 'react-hot-toast';

// On login, reserve the measured stack height in the normal page flow.
export default function SiteToaster() {
  const { pathname } = useLocation();
  const { toasts } = useToasterStore();
  const onLogin = /^\/login\/?$/i.test(pathname);
  const height = toasts.reduce((sum, toast) => sum + (toast.height || 80) + 8, 0);
  return (
    <Toaster
      position="top-center"
      containerStyle={onLogin ? { position: 'relative', inset: '12px 0 auto', marginInline: 16, height } : undefined}
      toastOptions={{
        duration: 4000,
        style: {
          background: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border-subtle)',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          borderRadius: '1rem',
          padding: '12px 18px',
          fontSize: '0.875rem',
          fontFamily: 'var(--font-sans)',
        },
        success: { iconTheme: { primary: '#760049', secondary: '#FFF9F0' } },
        error: { iconTheme: { primary: '#e11d48', secondary: '#FFF9F0' } },
      }}
    />
  );
}
