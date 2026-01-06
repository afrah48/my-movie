-- =============================================
-- Migration 005: Admin Panel Schema for Astra Filmfare Awards
-- =============================================
-- Purpose: Complete staff management for award show admin
-- Date: January 3, 2026
-- Version: 3.0 (Astra Filmfare Awards Edition)
-- 
-- Teams/Roles:
--   🔴 super_admin     - Owner (Full access + manage roles)
--   🟠 event_manager   - Event management team
--   🟡 content_team    - Trailers, news, media
--   🟢 ticketing_team  - Tickets, sales, refunds
--   🔵 jury            - View & vote on submissions
--   🟣 submission_team - Review film submissions
-- =============================================

-- =============================================
-- SECTION 1: ADMIN STAFF MANAGEMENT
-- =============================================

-- 1.1 ADMIN STAFF TABLE
CREATE TABLE IF NOT EXISTS admin_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Role & Status
  role TEXT NOT NULL DEFAULT 'content_team' 
    CHECK (role IN ('super_admin', 'event_manager', 'content_team', 'ticketing_team', 'jury', 'submission_team')),
  status TEXT NOT NULL DEFAULT 'pending' 
    CHECK (status IN ('active', 'inactive', 'suspended', 'pending')),
  
  -- Who added this staff member?
  added_by UUID NOT NULL REFERENCES auth.users(id),
  added_at TIMESTAMPTZ DEFAULT NOW(),
  added_notes TEXT,
  
  -- Approval (if needed)
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  
  -- Removal tracking (soft delete)
  is_removed BOOLEAN DEFAULT false,
  removed_by UUID REFERENCES auth.users(id),
  removed_at TIMESTAMPTZ,
  removed_reason TEXT,
  
  -- Activity tracking
  last_login_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ,
  login_count INTEGER DEFAULT 0,
  failed_login_count INTEGER DEFAULT 0,
  last_failed_login_at TIMESTAMPTZ,
  
  -- Staff details
  department TEXT,
  job_title TEXT,
  employee_id TEXT,
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_admin_staff_user_id ON admin_staff(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_staff_role ON admin_staff(role);
CREATE INDEX IF NOT EXISTS idx_admin_staff_status ON admin_staff(status);
CREATE INDEX IF NOT EXISTS idx_admin_staff_is_removed ON admin_staff(is_removed);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_admin_staff_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_admin_staff_updated_at ON admin_staff;
CREATE TRIGGER trigger_admin_staff_updated_at
  BEFORE UPDATE ON admin_staff
  FOR EACH ROW EXECUTE FUNCTION update_admin_staff_updated_at();

-- =============================================
-- SECTION 2: PERMISSIONS SYSTEM
-- =============================================

-- 2.1 PERMISSIONS TABLE
CREATE TABLE IF NOT EXISTS admin_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('content', 'sales', 'users', 'staff', 'settings', 'reports', 'submissions')),
  is_dangerous BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.2 ROLE PERMISSIONS
CREATE TABLE IF NOT EXISTS admin_role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'event_manager', 'content_team', 'ticketing_team', 'jury', 'submission_team')),
  permission_code TEXT NOT NULL REFERENCES admin_permissions(code) ON DELETE CASCADE,
  granted_by UUID REFERENCES auth.users(id),
  granted_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(role, permission_code)
);

-- 2.3 CUSTOM STAFF PERMISSIONS (per-person overrides)
CREATE TABLE IF NOT EXISTS admin_staff_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES admin_staff(id) ON DELETE CASCADE,
  permission_code TEXT NOT NULL REFERENCES admin_permissions(code) ON DELETE CASCADE,
  is_granted BOOLEAN DEFAULT true,      -- true = grant extra, false = revoke
  granted_by UUID REFERENCES auth.users(id),
  granted_at TIMESTAMPTZ DEFAULT NOW(),
  reason TEXT,
  expires_at TIMESTAMPTZ,
  UNIQUE(staff_id, permission_code)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_admin_role_permissions_role ON admin_role_permissions(role);
CREATE INDEX IF NOT EXISTS idx_admin_staff_permissions_staff ON admin_staff_permissions(staff_id);

-- =============================================
-- SECTION 3: ACTIVITY TRACKING
-- =============================================

-- 3.1 STAFF ACTIVITY LOG
CREATE TABLE IF NOT EXISTS admin_staff_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES admin_staff(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  
  -- Action details
  action_type TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  entity_name TEXT,
  
  -- Change tracking
  old_data JSONB,
  new_data JSONB,
  changes_summary TEXT,
  
  -- Request context
  ip_address INET,
  user_agent TEXT,
  
  -- Status
  status TEXT DEFAULT 'success' CHECK (status IN ('success', 'failed')),
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_staff_activity_staff_id ON admin_staff_activity(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_activity_action ON admin_staff_activity(action_type);
CREATE INDEX IF NOT EXISTS idx_staff_activity_created ON admin_staff_activity(created_at DESC);

-- 3.2 STAFF SESSIONS
CREATE TABLE IF NOT EXISTS admin_staff_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES admin_staff(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  
  session_token TEXT UNIQUE NOT NULL,
  ip_address INET,
  user_agent TEXT,
  device_type TEXT CHECK (device_type IN ('desktop', 'tablet', 'mobile', 'unknown')),
  
  started_at TIMESTAMPTZ DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_staff_sessions_staff_id ON admin_staff_sessions(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_sessions_active ON admin_staff_sessions(is_active) WHERE is_active = true;

-- =============================================
-- SECTION 4: NOTIFICATIONS & SETTINGS
-- =============================================

-- 4.1 NOTIFICATIONS
CREATE TABLE IF NOT EXISTS admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_staff_id UUID REFERENCES admin_staff(id) ON DELETE CASCADE,
  target_role TEXT CHECK (target_role IN ('super_admin', 'event_manager', 'content_team', 'ticketing_team', 'jury', 'submission_team')),
  
  type TEXT NOT NULL CHECK (type IN ('order', 'refund', 'message', 'staff', 'system', 'submission', 'vote')),
  priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  action_url TEXT,
  
  is_read BOOLEAN DEFAULT false,
  read_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_target ON admin_notifications(target_staff_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON admin_notifications(is_read) WHERE is_read = false;

-- 4.2 SETTINGS
CREATE TABLE IF NOT EXISTS admin_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL,
  value_type TEXT DEFAULT 'string' CHECK (value_type IN ('string', 'number', 'boolean', 'json')),
  description TEXT,
  category TEXT DEFAULT 'general' CHECK (category IN ('general', 'booking', 'payment', 'notification', 'display', 'security')),
  is_public BOOLEAN DEFAULT false,
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- SECTION 5: FILM SUBMISSIONS (For Awards)
-- =============================================

-- 5.1 SUBMISSIONS TABLE
CREATE TABLE IF NOT EXISTS award_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  award_id UUID NOT NULL REFERENCES awards(id) ON DELETE CASCADE,
  
  -- Film details
  film_title TEXT NOT NULL,
  film_year INTEGER NOT NULL,
  director TEXT NOT NULL,
  producer TEXT,
  language TEXT NOT NULL,
  genre TEXT,
  runtime_minutes INTEGER,
  synopsis TEXT,
  
  -- Media
  poster_url TEXT,
  trailer_url TEXT,
  screening_link TEXT,
  screening_password TEXT,
  
  -- Submitter
  submitted_by_name TEXT NOT NULL,
  submitted_by_email TEXT NOT NULL,
  submitted_by_phone TEXT,
  submitted_by_user_id UUID REFERENCES auth.users(id),
  
  -- Category nominations
  categories TEXT[],               -- ['Best Film', 'Best Director', etc.]
  
  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'accepted', 'rejected', 'nominated', 'winner')),
  reviewed_by UUID REFERENCES admin_staff(id),
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  rejection_reason TEXT,
  
  -- Voting scores
  jury_score DECIMAL(4,2),
  jury_votes_count INTEGER DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5.2 JURY VOTES TABLE
CREATE TABLE IF NOT EXISTS jury_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES award_submissions(id) ON DELETE CASCADE,
  jury_staff_id UUID NOT NULL REFERENCES admin_staff(id) ON DELETE CASCADE,
  
  -- Scores (1-10)
  overall_score INTEGER CHECK (overall_score >= 1 AND overall_score <= 10),
  story_score INTEGER CHECK (story_score >= 1 AND story_score <= 10),
  direction_score INTEGER CHECK (direction_score >= 1 AND direction_score <= 10),
  technical_score INTEGER CHECK (technical_score >= 1 AND technical_score <= 10),
  
  comments TEXT,
  recommend_nomination BOOLEAN DEFAULT false,
  
  voted_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(submission_id, jury_staff_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_submissions_award ON award_submissions(award_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON award_submissions(status);
CREATE INDEX IF NOT EXISTS idx_jury_votes_submission ON jury_votes(submission_id);

-- =============================================
-- SECTION 6: INSERT DEFAULT PERMISSIONS
-- =============================================

INSERT INTO admin_permissions (code, name, description, category, is_dangerous, sort_order) VALUES
  -- Dashboard
  ('dashboard.view', 'View Dashboard', 'Access admin dashboard', 'reports', false, 1),
  
  -- Staff Management
  ('staff.view', 'View Staff', 'View staff list', 'staff', false, 10),
  ('staff.create', 'Add Staff', 'Add new staff members', 'staff', false, 11),
  ('staff.update', 'Edit Staff', 'Edit staff roles and details', 'staff', false, 12),
  ('staff.remove', 'Remove Staff', 'Remove staff members', 'staff', true, 13),
  ('staff.manage_permissions', 'Manage Permissions', 'Grant/revoke custom permissions', 'staff', true, 14),
  
  -- Movies/Trailers
  ('movies.view', 'View Movies/Trailers', 'View movie list', 'content', false, 20),
  ('movies.create', 'Add Movies/Trailers', 'Upload new movies/trailers', 'content', false, 21),
  ('movies.update', 'Edit Movies/Trailers', 'Edit movie details', 'content', false, 22),
  ('movies.delete', 'Delete Movies/Trailers', 'Delete movies', 'content', true, 23),
  
  -- Events
  ('events.view', 'View Events', 'View event list', 'content', false, 30),
  ('events.create', 'Create Events', 'Add new events', 'content', false, 31),
  ('events.update', 'Edit Events', 'Edit event details', 'content', false, 32),
  ('events.delete', 'Delete Events', 'Delete events', 'content', true, 33),
  ('events.manage_tickets', 'Manage Ticket Types', 'Add/edit ticket categories', 'content', false, 34),
  
  -- News/Blog
  ('news.view', 'View News', 'View news list', 'content', false, 40),
  ('news.create', 'Create News', 'Add news articles', 'content', false, 41),
  ('news.update', 'Edit News', 'Edit news articles', 'content', false, 42),
  ('news.delete', 'Delete News', 'Delete news', 'content', true, 43),
  
  -- Awards
  ('awards.view', 'View Awards', 'View awards list', 'content', false, 50),
  ('awards.create', 'Create Awards', 'Add new awards', 'content', false, 51),
  ('awards.update', 'Edit Awards', 'Edit awards', 'content', false, 52),
  ('awards.delete', 'Delete Awards', 'Delete awards', 'content', true, 53),
  
  -- Media Gallery
  ('gallery.view', 'View Gallery', 'View media gallery', 'content', false, 60),
  ('gallery.upload', 'Upload Media', 'Upload photos/videos', 'content', false, 61),
  ('gallery.delete', 'Delete Media', 'Delete gallery items', 'content', true, 62),
  
  -- Tickets & Sales
  ('tickets.view', 'View Tickets', 'View all tickets sold', 'sales', false, 70),
  ('tickets.export', 'Export Tickets', 'Export ticket list', 'sales', false, 71),
  ('tickets.cancel', 'Cancel Tickets', 'Cancel purchased tickets', 'sales', true, 72),
  ('tickets.verify', 'Verify Tickets', 'Scan/verify tickets at venue', 'sales', false, 73),
  
  -- Orders
  ('orders.view', 'View Orders', 'View all orders', 'sales', false, 80),
  ('orders.export', 'Export Orders', 'Export order reports', 'sales', false, 81),
  
  -- Refunds
  ('refunds.view', 'View Refunds', 'View refund requests', 'sales', false, 90),
  ('refunds.process', 'Process Refunds', 'Approve/process refunds', 'sales', true, 91),
  ('refunds.reject', 'Reject Refunds', 'Reject refund requests', 'sales', false, 92),
  
  -- Reports & Analytics
  ('reports.view', 'View Reports', 'View sales reports', 'reports', false, 100),
  ('reports.export', 'Export Reports', 'Export analytics data', 'reports', false, 101),
  
  -- Users
  ('users.view', 'View Users', 'View registered users', 'users', false, 110),
  ('users.update', 'Edit Users', 'Edit user profiles', 'users', false, 111),
  ('users.ban', 'Ban Users', 'Ban/unban users', 'users', true, 112),
  
  -- Messages
  ('messages.view', 'View Messages', 'View contact messages', 'users', false, 120),
  ('messages.reply', 'Reply Messages', 'Reply to messages', 'users', false, 121),
  ('messages.delete', 'Delete Messages', 'Delete messages', 'users', false, 122),
  
  -- Submissions (Award Films)
  ('submissions.view', 'View Submissions', 'View film submissions', 'submissions', false, 130),
  ('submissions.review', 'Review Submissions', 'Accept/reject submissions', 'submissions', false, 131),
  ('submissions.export', 'Export Submissions', 'Export submission list', 'submissions', false, 132),
  
  -- Jury Voting
  ('jury.view', 'View as Jury', 'View submissions for voting', 'submissions', false, 140),
  ('jury.vote', 'Cast Vote', 'Score and vote on films', 'submissions', false, 141),
  ('jury.view_results', 'View Vote Results', 'See aggregated scores', 'submissions', false, 142),
  
  -- Settings
  ('settings.view', 'View Settings', 'View site settings', 'settings', false, 150),
  ('settings.update', 'Update Settings', 'Change site settings', 'settings', true, 151),
  
  -- Activity Logs
  ('activity.view_own', 'View Own Activity', 'See your own actions', 'staff', false, 160),
  ('activity.view_all', 'View All Activity', 'See all staff actions', 'staff', false, 161)
ON CONFLICT (code) DO NOTHING;

-- =============================================
-- SECTION 7: ASSIGN ROLE PERMISSIONS
-- =============================================

-- SUPER_ADMIN: Gets everything
INSERT INTO admin_role_permissions (role, permission_code)
SELECT 'super_admin', code FROM admin_permissions
ON CONFLICT (role, permission_code) DO NOTHING;

-- EVENT_MANAGER: Events, news, awards, media, view sales, manage ticket types
INSERT INTO admin_role_permissions (role, permission_code) VALUES
  ('event_manager', 'dashboard.view'),
  ('event_manager', 'events.view'),
  ('event_manager', 'events.create'),
  ('event_manager', 'events.update'),
  ('event_manager', 'events.delete'),
  ('event_manager', 'events.manage_tickets'),
  ('event_manager', 'movies.view'),
  ('event_manager', 'movies.create'),
  ('event_manager', 'movies.update'),
  ('event_manager', 'news.view'),
  ('event_manager', 'news.create'),
  ('event_manager', 'news.update'),
  ('event_manager', 'news.delete'),
  ('event_manager', 'awards.view'),
  ('event_manager', 'awards.create'),
  ('event_manager', 'awards.update'),
  ('event_manager', 'gallery.view'),
  ('event_manager', 'gallery.upload'),
  ('event_manager', 'gallery.delete'),
  ('event_manager', 'tickets.view'),
  ('event_manager', 'orders.view'),
  ('event_manager', 'reports.view'),
  ('event_manager', 'messages.view'),
  ('event_manager', 'messages.reply'),
  ('event_manager', 'activity.view_own')
ON CONFLICT (role, permission_code) DO NOTHING;

-- CONTENT_TEAM: Movies/trailers, news, gallery (no delete, no sales)
INSERT INTO admin_role_permissions (role, permission_code) VALUES
  ('content_team', 'dashboard.view'),
  ('content_team', 'movies.view'),
  ('content_team', 'movies.create'),
  ('content_team', 'movies.update'),
  ('content_team', 'news.view'),
  ('content_team', 'news.create'),
  ('content_team', 'news.update'),
  ('content_team', 'gallery.view'),
  ('content_team', 'gallery.upload'),
  ('content_team', 'awards.view'),
  ('content_team', 'activity.view_own')
ON CONFLICT (role, permission_code) DO NOTHING;

-- TICKETING_TEAM: Tickets, orders, refunds, reports, verify tickets
INSERT INTO admin_role_permissions (role, permission_code) VALUES
  ('ticketing_team', 'dashboard.view'),
  ('ticketing_team', 'tickets.view'),
  ('ticketing_team', 'tickets.export'),
  ('ticketing_team', 'tickets.cancel'),
  ('ticketing_team', 'tickets.verify'),
  ('ticketing_team', 'orders.view'),
  ('ticketing_team', 'orders.export'),
  ('ticketing_team', 'refunds.view'),
  ('ticketing_team', 'refunds.process'),
  ('ticketing_team', 'refunds.reject'),
  ('ticketing_team', 'reports.view'),
  ('ticketing_team', 'reports.export'),
  ('ticketing_team', 'users.view'),
  ('ticketing_team', 'activity.view_own')
ON CONFLICT (role, permission_code) DO NOTHING;

-- JURY: View submissions, vote, see results
INSERT INTO admin_role_permissions (role, permission_code) VALUES
  ('jury', 'dashboard.view'),
  ('jury', 'submissions.view'),
  ('jury', 'jury.view'),
  ('jury', 'jury.vote'),
  ('jury', 'activity.view_own')
ON CONFLICT (role, permission_code) DO NOTHING;

-- SUBMISSION_TEAM: Review submissions, manage acceptance
INSERT INTO admin_role_permissions (role, permission_code) VALUES
  ('submission_team', 'dashboard.view'),
  ('submission_team', 'submissions.view'),
  ('submission_team', 'submissions.review'),
  ('submission_team', 'submissions.export'),
  ('submission_team', 'messages.view'),
  ('submission_team', 'messages.reply'),
  ('submission_team', 'activity.view_own')
ON CONFLICT (role, permission_code) DO NOTHING;

-- =============================================
-- SECTION 8: DEFAULT SETTINGS
-- =============================================

INSERT INTO admin_settings (key, value, value_type, description, category, is_public) VALUES
  ('site_name', '"Astra Filmfare Awards"', 'string', 'Website name', 'general', true),
  ('site_tagline', '"Celebrating Cinema Excellence"', 'string', 'Website tagline', 'general', true),
  ('contact_email', '"contact@astraproductions.com"', 'string', 'Contact email', 'general', true),
  ('max_tickets_per_order', '10', 'number', 'Max tickets per order', 'booking', false),
  ('enable_refunds', 'true', 'boolean', 'Allow refund requests', 'booking', false),
  ('refund_deadline_hours', '24', 'number', 'Hours before event to allow refunds', 'booking', false),
  ('submission_open', 'true', 'boolean', 'Film submissions open', 'general', true),
  ('submission_deadline', '"2026-02-28"', 'string', 'Submission deadline', 'general', true)
ON CONFLICT (key) DO NOTHING;

-- =============================================
-- SECTION 9: HELPER FUNCTIONS
-- =============================================

-- Check if user is staff
CREATE OR REPLACE FUNCTION is_staff(check_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM admin_staff 
    WHERE user_id = check_user_id 
    AND status = 'active'
    AND is_removed = false
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Check if user is super_admin
CREATE OR REPLACE FUNCTION is_super_admin(check_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM admin_staff 
    WHERE user_id = check_user_id 
    AND role = 'super_admin'
    AND status = 'active'
    AND is_removed = false
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get staff role
CREATE OR REPLACE FUNCTION get_staff_role(check_user_id UUID DEFAULT auth.uid())
RETURNS TEXT AS $$
DECLARE
  staff_role TEXT;
BEGIN
  SELECT role INTO staff_role
  FROM admin_staff 
  WHERE user_id = check_user_id 
  AND status = 'active'
  AND is_removed = false;
  RETURN staff_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Check permission
CREATE OR REPLACE FUNCTION has_permission(check_user_id UUID, permission_needed TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  staff_role TEXT;
  has_custom_grant BOOLEAN;
  has_custom_revoke BOOLEAN;
BEGIN
  -- Get role
  SELECT role INTO staff_role FROM admin_staff 
  WHERE user_id = check_user_id AND status = 'active' AND is_removed = false;
  
  IF staff_role IS NULL THEN RETURN false; END IF;
  IF staff_role = 'super_admin' THEN RETURN true; END IF;
  
  -- Check custom grant
  SELECT EXISTS (
    SELECT 1 FROM admin_staff_permissions asp
    JOIN admin_staff s ON s.id = asp.staff_id
    WHERE s.user_id = check_user_id
    AND asp.permission_code = permission_needed
    AND asp.is_granted = true
    AND (asp.expires_at IS NULL OR asp.expires_at > NOW())
  ) INTO has_custom_grant;
  
  IF has_custom_grant THEN RETURN true; END IF;
  
  -- Check custom revoke
  SELECT EXISTS (
    SELECT 1 FROM admin_staff_permissions asp
    JOIN admin_staff s ON s.id = asp.staff_id
    WHERE s.user_id = check_user_id
    AND asp.permission_code = permission_needed
    AND asp.is_granted = false
  ) INTO has_custom_revoke;
  
  IF has_custom_revoke THEN RETURN false; END IF;
  
  -- Check role permission
  RETURN EXISTS (
    SELECT 1 FROM admin_role_permissions
    WHERE role = staff_role AND permission_code = permission_needed
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get all permissions for user
CREATE OR REPLACE FUNCTION get_user_permissions(check_user_id UUID DEFAULT auth.uid())
RETURNS TABLE(permission_code TEXT, permission_name TEXT, category TEXT) AS $$
DECLARE
  staff_role TEXT;
BEGIN
  SELECT role INTO staff_role FROM admin_staff 
  WHERE user_id = check_user_id AND status = 'active' AND is_removed = false;
  
  IF staff_role IS NULL THEN RETURN; END IF;
  IF staff_role = 'super_admin' THEN
    RETURN QUERY SELECT p.code, p.name, p.category FROM admin_permissions p ORDER BY p.sort_order;
    RETURN;
  END IF;
  
  RETURN QUERY
  SELECT DISTINCT p.code, p.name, p.category FROM admin_permissions p
  WHERE (
    p.code IN (SELECT permission_code FROM admin_role_permissions WHERE role = staff_role)
    OR p.code IN (
      SELECT asp.permission_code FROM admin_staff_permissions asp
      JOIN admin_staff s ON s.id = asp.staff_id
      WHERE s.user_id = check_user_id AND asp.is_granted = true
      AND (asp.expires_at IS NULL OR asp.expires_at > NOW())
    )
  )
  AND p.code NOT IN (
    SELECT asp.permission_code FROM admin_staff_permissions asp
    JOIN admin_staff s ON s.id = asp.staff_id
    WHERE s.user_id = check_user_id AND asp.is_granted = false
  )
  ORDER BY p.sort_order;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- SECTION 10: ROW LEVEL SECURITY
-- =============================================

ALTER TABLE admin_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_staff_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_staff_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_staff_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE award_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE jury_votes ENABLE ROW LEVEL SECURITY;

-- Staff policies
CREATE POLICY "Staff view own" ON admin_staff FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Super admin manage staff" ON admin_staff FOR ALL USING (is_super_admin());

-- Permissions policies
CREATE POLICY "Staff view permissions" ON admin_permissions FOR SELECT USING (is_staff());
CREATE POLICY "Super admin manage permissions" ON admin_permissions FOR ALL USING (is_super_admin());

-- Role permissions
CREATE POLICY "Staff view role perms" ON admin_role_permissions FOR SELECT USING (is_staff());

-- Activity logs
CREATE POLICY "Staff view own activity" ON admin_staff_activity FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Staff insert activity" ON admin_staff_activity FOR INSERT WITH CHECK (user_id = auth.uid());

-- Notifications
CREATE POLICY "Staff view notifications" ON admin_notifications FOR SELECT USING (
  is_staff() AND (target_staff_id IS NULL OR target_staff_id = (SELECT id FROM admin_staff WHERE user_id = auth.uid()))
);

-- Settings
CREATE POLICY "Public settings" ON admin_settings FOR SELECT USING (is_public = true);
CREATE POLICY "Staff view settings" ON admin_settings FOR SELECT USING (is_staff());
CREATE POLICY "Super admin update settings" ON admin_settings FOR UPDATE USING (is_super_admin());

-- Submissions
CREATE POLICY "Submission team view" ON award_submissions FOR SELECT USING (
  has_permission(auth.uid(), 'submissions.view') OR has_permission(auth.uid(), 'jury.view')
);
CREATE POLICY "Submission team manage" ON award_submissions FOR ALL USING (
  has_permission(auth.uid(), 'submissions.review')
);

-- Jury votes
CREATE POLICY "Jury can vote" ON jury_votes FOR ALL USING (
  has_permission(auth.uid(), 'jury.vote')
);

-- =============================================
-- SECTION 11: GRANTS
-- =============================================

GRANT EXECUTE ON FUNCTION is_staff(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION is_super_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_staff_role(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION has_permission(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_permissions(UUID) TO authenticated;

-- =============================================
-- DONE! 🎬
-- =============================================
-- 
-- To create first super admin:
-- 
-- INSERT INTO admin_staff (user_id, role, status, added_by, added_notes)
-- SELECT id, 'super_admin', 'active', id, 'Initial super admin - Owner'
-- FROM auth.users WHERE email = 'your-email@example.com';
--
-- =============================================
