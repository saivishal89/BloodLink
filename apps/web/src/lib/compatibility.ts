import { BloodGroup } from '@/types/bloodlink';

export const BLOOD_GROUPS: BloodGroup[] = [
  'O+',
  'O-',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
];

/**
 * Medically validated Whole Blood / PRBC compatibility matrix.
 * Key = Recipient blood group; Value = Compatible donor blood groups.
 */
export const COMPATIBLE_DONOR_MAP: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function isValidBloodGroup(value: string): value is BloodGroup {
  return BLOOD_GROUPS.includes(value as BloodGroup);
}

export function getCompatibleDonorGroups(recipientGroup: BloodGroup): BloodGroup[] {
  return COMPATIBLE_DONOR_MAP[recipientGroup] ?? [];
}

export function isDonorCompatible(
  donorGroup: BloodGroup,
  recipientGroup: BloodGroup
): boolean {
  return getCompatibleDonorGroups(recipientGroup).includes(donorGroup);
}
