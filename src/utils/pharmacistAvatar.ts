export const pharmacistModels = {
  male: '/models/doctor_male_ready.glb',
  female: '/models/doctor_female_long_hair.glb',
} as const;

export type PharmacistModel = keyof typeof pharmacistModels;

export function isPharmacistModel(value: unknown): value is PharmacistModel {
  return value === 'male' || value === 'female';
}
