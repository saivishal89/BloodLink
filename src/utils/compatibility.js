export const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

/**
 * Medically validated Whole Blood / PRBC compatibility rules.
 * Key = Recipient Blood Group; Value = Compatible Donor Blood Groups.
 */
export const COMPATIBLE_DONOR_MAP = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function isValidBloodGroup(value) {
  return BLOOD_GROUPS.includes(value);
}

export function getCompatibleDonorGroups(recipientGroup) {
  return COMPATIBLE_DONOR_MAP[recipientGroup] || [];
}

export function isDonorCompatible(donorGroup, recipientGroup) {
  return getCompatibleDonorGroups(recipientGroup).includes(donorGroup);
}
