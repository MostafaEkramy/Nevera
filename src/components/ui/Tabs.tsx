import React from 'react';
import { cn } from '@/utils/helpers';

export interface TabItem {
  id: string;
  label: string;
  badge?: number | string;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className }) => {
  return (
    <div
      className={cn(
        'flex border-b border-[var(--border-subtle)] overflow-x-auto no-scrollbar gap-2',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative py-3 px-4 text-sm font-medium transition-all duration-200 whitespace-nowrap flex items-center gap-2 border-b-2 -mb-px',
              isActive
                ? 'border-burgundy-primary text-burgundy-primary dark:border-burgundy-rose dark:text-burgundy-rose font-semibold'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-stone-300 dark:hover:border-stone-700'
            )}
          >
            {tab.label}
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'text-[11px] px-1.5 py-0.5 rounded-full font-bold',
                  isActive
                    ? 'bg-burgundy-primary/10 text-burgundy-primary dark:bg-burgundy-rose/20 dark:text-burgundy-rose'
                    : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default Tabs;
