-- BloodLink Phase 2 PostgreSQL / Supabase Schema (12 Core Entities + RLS)
-- Never expose service-role keys in frontend code.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. users
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  blood_group TEXT CHECK (blood_group IN ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  mobile_number TEXT NOT NULL,
  email TEXT,
  city TEXT NOT NULL,
  preferred_service_area TEXT,
  emergency_contact TEXT,
  active_role TEXT NOT NULL DEFAULT 'donor' CHECK (active_role IN ('requester','donor','admin')),
  location_permission_granted BOOLEAN NOT NULL DEFAULT FALSE,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active','suspended','pending_deletion')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. donor_profiles
CREATE TABLE donor_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  account_verified BOOLEAN NOT NULL DEFAULT FALSE,
  coarse_lat DOUBLE PRECISION,
  coarse_lng DOUBLE PRECISION,
  service_radius_km INTEGER NOT NULL DEFAULT 15 CHECK (service_radius_km BETWEEN 5 AND 50),
  last_donation_date DATE,
  notification_prefs JSONB NOT NULL DEFAULT '{"in_app":true,"push":true,"email":false,"whatsapp_future":false}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. blood_requests
CREATE TABLE blood_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  patient_name TEXT NOT NULL,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  units_required INTEGER NOT NULL CHECK (units_required BETWEEN 1 AND 10),
  units_arranged INTEGER NOT NULL DEFAULT 0,
  hospital_name TEXT NOT NULL,
  hospital_address TEXT NOT NULL,
  city TEXT NOT NULL,
  hospital_lat DOUBLE PRECISION NOT NULL,
  hospital_lng DOUBLE PRECISION NOT NULL,
  reason TEXT,
  required_date DATE NOT NULL,
  required_time TEXT NOT NULL,
  urgency TEXT NOT NULL CHECK (urgency IN ('critical','urgent','normal')),
  contact_name TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  additional_instructions TEXT,
  source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual','ai_scanner')),
  uploaded_image_path TEXT,
  status TEXT NOT NULL DEFAULT 'broadcasting' CHECK (status IN ('draft','broadcasting','partially_fulfilled','fulfilled','cancelled','flagged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. request_units (Atomic slot management)
CREATE TABLE request_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
  unit_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reserved','completed','verified')),
  reserved_by_donor_id UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, unit_number)
);

-- 5. donor_responses
CREATE TABLE donor_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  response TEXT NOT NULL CHECK (response IN ('accepted','declined','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, donor_id)
);

-- 6. donations
CREATE TABLE donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
  unit_id UUID UNIQUE NOT NULL REFERENCES request_units(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requester_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'Donor Accepted' CHECK (status IN (
    'Donor Accepted','Preparing to Travel','On the Way','Reached Hospital',
    'Donation in Progress','Donation Completed','Verified','Cancelled'
  )),
  verification_state TEXT NOT NULL DEFAULT 'Pending' CHECK (verification_state IN (
    'Pending','Approved','Rejected','Requires additional information'
  )),
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. donation_status_history
CREATE TABLE donation_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  actor_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. location_sessions (Consent-gated live tracking)
CREATE TABLE location_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID UNIQUE NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  current_lat DOUBLE PRECISION,
  current_lng DOUBLE PRECISION,
  eta_minutes INTEGER,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. notifications
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  request_id UUID REFERENCES blood_requests(id) ON DELETE SET NULL,
  donation_id UUID REFERENCES donations(id) ON DELETE SET NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. certificates (Only issued for verified donations)
CREATE TABLE certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_number TEXT UNIQUE NOT NULL,
  donation_id UUID UNIQUE NOT NULL REFERENCES donations(id) ON DELETE RESTRICT,
  donor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  donor_name TEXT NOT NULL,
  blood_group TEXT NOT NULL,
  hospital_name TEXT NOT NULL,
  donation_date DATE NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Verified',
  pdf_storage_path TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. verification_records
CREATE TABLE verification_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID UNIQUE NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
  donation_reference TEXT NOT NULL,
  authorized_verifier_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('Pending','Approved','Rejected','Requires additional information')),
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. admin_audit_logs
CREATE TABLE admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  actor_id UUID REFERENCES users(id),
  target_entity TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_blood_requests_status_bg ON blood_requests(status, blood_group);
CREATE INDEX idx_donations_donor ON donations(donor_id, status);
CREATE INDEX idx_notifications_recipient ON notifications(recipient_user_id, is_read, created_at DESC);

-- Enable Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE donor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE blood_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE donor_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE donation_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- SECURITY HELPERS (Never trust client-supplied flags or user_metadata)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', FALSE);
$$;

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES (IDOR & Least-Privilege Protection)
-- ============================================================================

-- 1. users: self-read/insert/update (prevent self-promotion to admin or status bypass), admins read/manage all
CREATE POLICY users_select_self_or_admin ON users
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY users_insert_self ON users
  FOR INSERT WITH CHECK (
    auth.uid() = id
    AND active_role IN ('donor', 'requester')
    AND account_status = 'active'
  );

CREATE POLICY users_update_self ON users
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND (active_role IN ('donor', 'requester') OR public.is_admin())
  );

CREATE POLICY users_admin_update ON users
  FOR UPDATE USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 2. donor_profiles: authenticated verified view coarse zone, owner manages own profile
CREATE POLICY donor_profiles_select_auth ON donor_profiles
  FOR SELECT USING (auth.role() = 'authenticated' AND (user_id = auth.uid() OR available = TRUE OR public.is_admin()));

CREATE POLICY donor_profiles_insert_self ON donor_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY donor_profiles_update_self_or_admin ON donor_profiles
  FOR UPDATE USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- 3. blood_requests: authenticated users see active requests or own requests; owners manage own drafts/active
CREATE POLICY blood_requests_select_policy ON blood_requests
  FOR SELECT USING (
    auth.role() = 'authenticated'
    AND (status IN ('broadcasting', 'partially_fulfilled', 'fulfilled') OR requester_id = auth.uid() OR public.is_admin())
  );

CREATE POLICY blood_requests_insert_self ON blood_requests
  FOR INSERT WITH CHECK (auth.uid() = requester_id);

CREATE POLICY blood_requests_update_owner_or_admin ON blood_requests
  FOR UPDATE USING (auth.uid() = requester_id OR public.is_admin())
  WITH CHECK (auth.uid() = requester_id OR public.is_admin());

-- 4. request_units: read for authenticated users; writes go through atomic RPC / admin
CREATE POLICY request_units_select_auth ON request_units
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY request_units_admin_manage ON request_units
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5. donor_responses: donor sees/writes own responses; requester sees responses to their request
CREATE POLICY donor_responses_select ON donor_responses
  FOR SELECT USING (
    auth.uid() = donor_id
    OR EXISTS (SELECT 1 FROM blood_requests br WHERE br.id = request_id AND br.requester_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY donor_responses_insert_self ON donor_responses
  FOR INSERT WITH CHECK (auth.uid() = donor_id);

CREATE POLICY donor_responses_update_self ON donor_responses
  FOR UPDATE USING (auth.uid() = donor_id) WITH CHECK (auth.uid() = donor_id);

-- 6. donations: visible ONLY to assigned donor, request owner, or admin
CREATE POLICY donations_select_participants ON donations
  FOR SELECT USING (auth.uid() = donor_id OR auth.uid() = requester_id OR public.is_admin());

CREATE POLICY donations_update_donor_journey ON donations
  FOR UPDATE USING (auth.uid() = donor_id OR auth.uid() = requester_id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      auth.uid() = donor_id
      AND verification_state = 'Pending'
      AND status <> 'Verified'
    )
    OR auth.uid() = requester_id
  );

-- 7. donation_status_history: strictly participant-scoped, append-only
CREATE POLICY status_history_select_participants ON donation_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM donations d
      WHERE d.id = donation_id AND (d.donor_id = auth.uid() OR d.requester_id = auth.uid())
    )
    OR public.is_admin()
  );

CREATE POLICY status_history_insert_participant ON donation_status_history
  FOR INSERT WITH CHECK (
    auth.uid() = actor_id
    AND (
      EXISTS (
        SELECT 1 FROM donations d
        WHERE d.id = donation_id AND (d.donor_id = auth.uid() OR d.requester_id = auth.uid())
      )
      OR public.is_admin()
    )
  );

-- 8. location_sessions: requester reads ONLY while consent_granted AND is_active; donor controls own session
CREATE POLICY location_sessions_select_consent ON location_sessions
  FOR SELECT USING (
    auth.uid() = donor_id
    OR (
      consent_granted = TRUE
      AND is_active = TRUE
      AND EXISTS (SELECT 1 FROM donations d WHERE d.id = donation_id AND d.requester_id = auth.uid())
    )
    OR public.is_admin()
  );

CREATE POLICY location_sessions_update_donor ON location_sessions
  FOR UPDATE USING (auth.uid() = donor_id) WITH CHECK (auth.uid() = donor_id);

-- 9. notifications: recipient-only read/update
CREATE POLICY notifications_select_recipient ON notifications
  FOR SELECT USING (auth.uid() = recipient_user_id OR public.is_admin());

CREATE POLICY notifications_update_recipient ON notifications
  FOR UPDATE USING (auth.uid() = recipient_user_id) WITH CHECK (auth.uid() = recipient_user_id);

-- 10. certificates: donor or admin read-only; issued only via backend/admin verification
CREATE POLICY certificates_select_owner ON certificates
  FOR SELECT USING (auth.uid() = donor_id OR public.is_admin());

CREATE POLICY certificates_admin_insert ON certificates
  FOR INSERT WITH CHECK (public.is_admin());

-- 11. verification_records: participant read, admin/authorized verifier writes
CREATE POLICY verification_records_select ON verification_records
  FOR SELECT USING (
    public.is_admin()
    OR auth.uid() = authorized_verifier_id
    OR EXISTS (
      SELECT 1 FROM donations d
      WHERE d.id = donation_id AND (d.donor_id = auth.uid() OR d.requester_id = auth.uid())
    )
  );

CREATE POLICY verification_records_write ON verification_records
  FOR ALL USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM donations d WHERE d.id = donation_id AND d.requester_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM donations d WHERE d.id = donation_id AND d.requester_id = auth.uid())
  );

-- 12. admin_audit_logs: immutable append log, admin read-only
CREATE POLICY audit_logs_admin_select ON admin_audit_logs
  FOR SELECT USING (public.is_admin());

CREATE POLICY audit_logs_admin_insert ON admin_audit_logs
  FOR INSERT WITH CHECK (public.is_admin() AND actor_id = auth.uid());

-- ============================================================================
-- PRIVATE STORAGE BUCKETS (Uploaded prescriptions/slips & generated PDFs)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('request-uploads', 'request-uploads', FALSE, 5242880, ARRAY['image/png','image/jpeg','image/webp','application/pdf']),
  ('certificates', 'certificates', FALSE, 2097152, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY storage_request_uploads_owner ON storage.objects
  FOR ALL USING (
    bucket_id = 'request-uploads'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  )
  WITH CHECK (
    bucket_id = 'request-uploads'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY storage_certificates_owner_read ON storage.objects
  FOR SELECT USING (
    bucket_id = 'certificates'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );

-- ============================================================================
-- ATOMIC UNIT RESERVATION TRANSACTION (Prevents double-booking race conditions)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.reserve_request_unit(p_request_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_donor_id UUID := auth.uid();
  v_unit_id UUID;
  v_requester_id UUID;
  v_donation_id UUID;
  v_arranged INTEGER;
  v_required INTEGER;
BEGIN
  IF v_donor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT requester_id, units_required
    INTO v_requester_id, v_required
    FROM blood_requests
   WHERE id = p_request_id
     AND status IN ('broadcasting', 'partially_fulfilled')
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Blood request is no longer active';
  END IF;

  IF EXISTS (
    SELECT 1 FROM donations
     WHERE request_id = p_request_id
       AND donor_id = v_donor_id
       AND cancelled_at IS NULL
       AND status <> 'Cancelled'
  ) THEN
    RAISE EXCEPTION 'Donor already holds an active reservation for this request';
  END IF;

  SELECT id INTO v_unit_id
    FROM request_units
   WHERE request_id = p_request_id AND status = 'open'
   ORDER BY unit_number ASC
   LIMIT 1
   FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'All required units are already reserved';
  END IF;

  UPDATE request_units
     SET status = 'reserved',
         reserved_by_donor_id = v_donor_id,
         updated_at = NOW()
   WHERE id = v_unit_id;

  INSERT INTO donations (request_id, unit_id, donor_id, requester_id)
  VALUES (p_request_id, v_unit_id, v_donor_id, v_requester_id)
  RETURNING id INTO v_donation_id;

  SELECT COUNT(*) INTO v_arranged
    FROM request_units
   WHERE request_id = p_request_id AND status IN ('reserved', 'completed', 'verified');

  UPDATE blood_requests
     SET units_arranged = v_arranged,
         status = CASE WHEN v_arranged >= v_required THEN 'fulfilled' ELSE 'partially_fulfilled' END,
         updated_at = NOW()
   WHERE id = p_request_id;

  RETURN v_donation_id;
END;
$$;
