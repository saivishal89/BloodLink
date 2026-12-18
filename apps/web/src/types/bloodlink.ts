export type BloodGroup = 'O+' | 'O-' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-';

export type UserRole = 'requester' | 'donor' | 'admin';

export type UrgencyLevel = 'critical' | 'urgent' | 'normal';

export type RequestBroadcastStatus =
  | 'draft'
  | 'broadcasting'
  | 'partially_fulfilled'
  | 'fulfilled'
  | 'cancelled'
  | 'flagged';

export type DonationJourneyStatus =
  | 'Donor Accepted'
  | 'Preparing to Travel'
  | 'On the Way'
  | 'Reached Hospital'
  | 'Donation in Progress'
  | 'Donation Completed'
  | 'Verified';

export type VerificationState =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Requires additional information';

export type NotificationCategory =
  | 'Emergency blood requests'
  | 'Donor acceptance'
  | 'Unit availability updates'
  | 'Donor cancellation'
  | 'Donor location/status updates'
  | 'Donation verification'
  | 'Certificate generated'
  | 'General announcements';

export type ScreenId =
  | 'splash'
  | 'landing'
  | 'login'
  | 'signup'
  | 'otp'
  | 'profile-setup'
  | 'home'
  | 'ai-scanner'
  | 'ai-loading'
  | 'ai-review'
  | 'manual-request'
  | 'request-preview'
  | 'request-published'
  | 'active-requests'
  | 'request-details'
  | 'donor-acceptance'
  | 'donor-dashboard'
  | 'donor-tracking'
  | 'requester-tracking'
  | 'status-timeline'
  | 'donation-verification'
  | 'hero-profile'
  | 'certificate-preview'
  | 'certificate-download'
  | 'notifications'
  | 'user-profile'
  | 'settings'
  | 'admin-dashboard';

export interface UserEntity {
  id: string;
  fullName: string;
  avatarInitials: string;
  bloodGroup: BloodGroup;
  mobileNumber: string;
  email: string;
  city: string;
  preferredServiceArea: string;
  emergencyContact?: string;
  activeRole: UserRole;
  canActAsBoth: boolean;
  locationPermissionGranted: boolean;
  lat: number | null;
  lng: number | null;
  accountStatus: 'active' | 'suspended' | 'pending_deletion';
  createdAt: string;
  updatedAt: string;
}

export interface DonorProfileEntity {
  id: string;
  userId: string;
  fullName: string;
  avatarInitials: string;
  bloodGroup: BloodGroup;
  city: string;
  serviceArea: string;
  lat: number;
  lng: number;
  available: boolean;
  accountVerified: boolean;
  medicalEligibilityNote: string;
  lastDonationDate: string | null;
  serviceRadiusKm: number;
  notificationPrefs: {
    inApp: boolean;
    push: boolean;
    email: boolean;
    whatsappFuture: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BloodRequestEntity {
  id: string;
  requesterId: string;
  requesterName: string;
  patientName: string;
  bloodGroup: BloodGroup;
  unitsRequired: number;
  unitsArranged: number;
  hospitalName: string;
  hospitalAddress: string;
  city: string;
  lat: number;
  lng: number;
  reason: string;
  requiredDate: string;
  requiredTime: string;
  urgency: UrgencyLevel;
  contactName: string;
  contactNumber: string;
  additionalInstructions: string;
  sourceType: 'manual' | 'ai_scanner';
  uploadedImagePreview?: string;
  status: RequestBroadcastStatus;
  notifiedDonorCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RequestUnitEntity {
  id: string;
  requestId: string;
  unitNumber: number;
  status: 'open' | 'reserved' | 'completed' | 'verified';
  reservedByDonorId: string | null;
  donationId: string | null;
  updatedAt: string;
}

export interface DonorResponseEntity {
  id: string;
  requestId: string;
  donorId: string;
  response: 'accepted' | 'declined' | 'cancelled';
  createdAt: string;
}

export interface DonationEntity {
  id: string;
  requestId: string;
  unitId: string;
  donorId: string;
  donorName: string;
  donorAvatarInitials: string;
  donorBloodGroup: BloodGroup;
  donorPhoneMasked: string;
  requesterId: string;
  hospitalName: string;
  hospitalAddress: string;
  hospitalLat: number;
  hospitalLng: number;
  status: DonationJourneyStatus;
  verificationState: VerificationState;
  acceptedAt: string;
  completedAt: string | null;
  verifiedAt: string | null;
  cancelledAt: string | null;
  failureReason: string | null;
  updatedAt: string;
}

export interface DonationStatusHistoryEntity {
  id: string;
  donationId: string;
  status: DonationJourneyStatus | 'Cancelled' | 'Incomplete / Deferred';
  note: string;
  actorName: string;
  timestamp: string;
}

export interface LocationSessionEntity {
  id: string;
  donationId: string;
  donorId: string;
  consentGranted: boolean;
  isLiveBrowserGps: boolean;
  isActive: boolean;
  currentLat: number | null;
  currentLng: number | null;
  distanceRemainingKm: number;
  etaMinutes: number;
  startedAt: string;
  endedAt: string | null;
  updatedAt: string;
}

export interface NotificationEntity {
  id: string;
  recipientUserId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  requestId?: string;
  donationId?: string;
  channel: 'in_app' | 'push_demo' | 'email_demo';
  isRead: boolean;
  createdAt: string;
}

export interface CertificateEntity {
  id: string;
  certificateNumber: string;
  donationId: string;
  donorId: string;
  donorName: string;
  bloodGroup: BloodGroup;
  hospitalName: string;
  donationDate: string;
  verificationStatus: 'Verified';
  issuedAt: string;
}

export interface VerificationRecordEntity {
  id: string;
  donationId: string;
  requestId: string;
  donorName: string;
  bloodGroup: BloodGroup;
  hospitalName: string;
  donationReference: string;
  donationDate: string;
  authorizedVerifier: string;
  status: VerificationState;
  notes: string;
  updatedAt: string;
}

export interface AdminAuditLogEntity {
  id: string;
  action: string;
  actorName: string;
  actorRole: UserRole;
  targetEntity: string;
  details: string;
  timestamp: string;
}

export interface AiExtractionResult {
  patient_name: string;
  blood_group: string;
  units_required: number;
  hospital_name: string;
  hospital_address: string;
  city: string;
  reason: string;
  required_date: string;
  required_time: string;
  urgency: UrgencyLevel;
  contact_name: string;
  contact_number: string;
  additional_instructions?: string;
  missing_fields: string[];
  uncertain_fields: string[];
  confidence: number;
  mode?: 'groq_live' | 'demo_mock';
  notice?: string;
}

export interface AchievementBadge {
  id: string;
  title: 'First Donation' | 'Life Saver' | 'Community Hero' | 'Regular Donor';
  description: string;
  requiredVerifiedDonations: number;
  unlocked: boolean;
}
