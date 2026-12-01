import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, type BadgeProps } from './Badge';
import type { OrderStatus, ConsultationStatus, PharmacistStatus } from '@/types';

export interface StatusBadgeProps {
  status: OrderStatus | ConsultationStatus | PharmacistStatus | string;
  size?: 'sm' | 'md';
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md', className }) => {
  const { t } = useTranslation();

  const getVariant = (): BadgeProps['variant'] => {
    switch (status) {
      case 'delivered':
      case 'approved':
      case 'accepted':
        return 'success';
      case 'pending':
      case 'waiting':
        return 'warning';
      case 'confirmed':
      case 'processing':
      case 'shipped':
      case 'ringing':
      case 'inCall':
        return 'primary';
      case 'cancelled':
      case 'rejected':
      case 'suspended':
      case 'missed':
        return 'error';
      default:
        return 'neutral';
    }
  };

  const getLabel = () => {
    // Check order statuses
    const orderKey = `orderStatuses.${status}`;
    const orderTranslation = t(orderKey);
    if (orderTranslation !== orderKey) return orderTranslation;

    // Check consultation statuses
    const consultKey = `consultation.queue.${status}`;
    const consultTranslation = t(consultKey);
    if (consultTranslation !== consultKey) return consultTranslation;

    // Check pharmacist statuses
    const pharmKey = `admin.pharmacists.${status}`;
    const pharmTranslation = t(pharmKey);
    if (pharmTranslation !== pharmKey) return pharmTranslation;

    return status;
  };

  return (
    <Badge variant={getVariant()} size={size} className={className}>
      {getLabel()}
    </Badge>
  );
};

export default StatusBadge;
