import type { Consultation } from '@/types';

type RatingSession = Pick<Consultation, 'customerId' | 'pharmacistId' | 'status' | 'patientRating'>;

export function isStarRating(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

function isCompletedSession(session: RatingSession) {
  return session.status === 'ended' && !!session.customerId && !!session.pharmacistId
    && session.pharmacistId !== session.customerId;
}

export function canRateConsultation(session: RatingSession, userId: string) {
  return isCompletedSession(session) && session.customerId === userId && session.patientRating === undefined;
}

export function summarizeRatings(sessions: RatingSession[], pharmacistId: string) {
  let total = 0;
  let count = 0;
  for (const session of sessions) {
    if (session.pharmacistId === pharmacistId && isCompletedSession(session) && isStarRating(session.patientRating)) {
      total += session.patientRating;
      count++;
    }
  }
  return { count, average: count ? total / count : null };
}
