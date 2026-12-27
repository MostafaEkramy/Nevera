import { useLocation } from 'react-router-dom';
import { Toaster, useToasterStore } from 'react-hot-toast';

export default function SiteToaster() {
  const { pathname } = useLocation();
  const { toasts } = useToasterStore();
  const authPage = /^\/(login|register|forgot-password)\/?$/i.test(pathname);
  const height = toasts.reduce((sum, toast) => sum + (toast.height || 80) + 8, 0);
  return (
    <>
      {/* Reserve space above auth cards without overriding the toaster's fixed edges with inset. */}
      {authPage && height > 0 && (
        <div aria-hidden="true" style={{ height: `calc(${height + 16}px + env(safe-area-inset-top, 0px))` }} />
      )}
      <Toaster
        position="top-center"
        containerStyle={{
          top: `calc(${authPage ? '1rem' : '6rem'} + env(safe-area-inset-top, 0px))`,
          left: 'max(12px, env(safe-area-inset-left, 0px))',
          right: 'max(12px, env(safe-area-inset-right, 0px))',
        }}
        toastOptions={{
          duration: 4000,
          style: {
            maxWidth: 'min(100%, 26rem)',
            overflowWrap: 'anywhere',
            background: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            boxShadow: '0 8px 24px rgba(62, 13, 40, 0.14)',
            borderRadius: '1rem',
            padding: '12px 16px',
            fontSize: '0.875rem',
            fontFamily: 'var(--font-sans)',
          },
          success: { iconTheme: { primary: '#760049', secondary: '#FFF9F0' } },
          error: { iconTheme: { primary: '#e11d48', secondary: '#FFF9F0' } },
        }}
      />
    </>
  );
}
