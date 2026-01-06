-- =============================================
-- Migration 005: Admin Panel Schema (Production-Level)
-- =============================================
-- Purpose: Complete staff management & admin infrastructure
-- Date: January 2, 2026
-- Version: 2.0 (Industry Standard)
-- 
-- Features:
--   - Staff management (add/remove/suspend)
--   - Role-based permissions
--   - Activity tracking & audit logs
--   - Site settings & notifications
-- =============================================

-- =============================================
-- 1. ADMIN STAFF TABLE (Core Staff Management)
-- =============================================
-- This replaces simple 'role' column with proper staff management

CREATE TABLE IF NOT EXISTS admin_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Role & Status
  role TEXT NOT NULL DEFAULT 'moderator' 
    CHECK (role IN ('super_admin', 'admin', 'moderator', 'editor', 'viewer')),
  status TEXT NOT NULL DEFAULT 'active' 
    CHECK (status IN ('active', 'inactive', 'suspended', 'pending')),
  
  -- Who added this staff member?
  added_by UUID NOT NULL REFERENCES auth.users(id),
  added_at TIMESTAMPTZ DEFAULT NOW(),
  added_notes TEXT,
  
  -- Removal tracking (soft delete)
  removed_by UUID REFERENCES auth.users(id),
  removed_at TIMESTAMPTZ,
  removed_reason TEXT,
  
  -- Activity tracking
  last_login_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ,
  login_count INTEGER DEFAULT 0,
  
  -- Metadata
  department TEXT,
  job_title TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_admin_staff_user_id ON admin_staff(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_staff_role ON admin_staff(role);
CREATE INDEX IF NOT EXISTS idx_admin_staff_status ON admin_staff(status);
CREATE INDEX IF NOT EXISTS idx_admin_staff_added_by ON admin_staff(added_by);

-- =============================================
-- 2. ROLES & PERMISSIONS TABLE
-- =============================================
-- Define what each role can do (granular permissions)

CREATE TABLE IF NOT EXISTS admin_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,           -- 'movies.create', 'orders.refund'
  name TEXT NOT NULL,                   -- 'Create Movies'
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('content', 'sales', 'users', 'staff', 'settings', 'reports')),
  is_dangerous BOOLEAN DEFAULT false,  -- Requires extra confirmation
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'moderator', 'editor', 'viewer')),
  permission_code TEXT NOT NULL REFERENCES admin_permissions(code) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(role, permission_code)
);

-- Index
CREATE INDEX IF NOT EXISTS idx_admin_role_permissions_role ON admin_role_permissions(role);

-- =============================================
-- 3. STAFF ACTIVITY LOG (Who Did What When)
-- =============================================
-- Comprehensive tracking of all staff actions

CREATE TABLE IF NOT EXISTS admin_staff_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Who performed the action
  staff_id UUID NOT NULL REFERENCES admin_staff(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  
  -- What action was performed
  action_type TEXT NOT NULL CHECK (action_type IN (
    -- Staff management
    'staff.added', 'staff.removed', 'staff.suspended', 'staff.unsuspended', 
    'staff.role_changed', 'staff.login', 'staff.logout',
    -- Content actions
    'content.created', 'content.updated', 'content.deleted', 'content.restored',
    -- Sales actions
    'order.viewed', 'refund.processed', 'refund.rejected',
    -- User actions
    'user.viewed', 'user.updated', 'user.banned', 'user.unbanned',
    -- Settings
    'settings.updated',
    -- Other
    'report.generated', 'export.created', 'bulk.action'
  )),
  
  -- What entity was affected
  entity_type TEXT CHECK (entity_type IN (
    'staff', 'movie', 'event', 'news', 'award', 'ticket_category',
    'order', 'refund', 'user', 'message', 'setting', 'report'
  )),
  entity_id UUID,
  entity_name TEXT,                     -- Human-readable (e.g., "Avatar 3")
  
  -- Change details
  old_data JSONB,
  new_data JSONB,
  changes_summary TEXT,                 -- "Changed title from X to Y"
  
  -- Request context
  ip_address INET,
  user_agent TEXT,
  session_id TEXT,
  
  -- Metadata
  notes TEXT,
  is_sensitive BOOLEAN DEFAULT false,  -- Hide from lower-level staff
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for activity log
CREATE INDEX IF NOT EXISTS idx_staff_activity_staff_id ON admin_staff_activity(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_activity_user_id ON admin_staff_activity(user_id);
CREATE INDEX IF NOT EXISTS idx_staff_activity_action ON admin_staff_activity(action_type);
CREATE INDEX IF NOT EXISTS idx_staff_activity_entity ON admin_staff_activity(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_staff_activity_created ON admin_staff_activity(created_at DESC);

-- =============================================
-- 4. STAFF SESSIONS TABLE (Login Tracking)
-- =============================================

CREATE TABLE IF NOT EXISTS admin_staff_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES admin_staff(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  
  -- Session details
  session_token TEXT UNIQUE,
  ip_address INET,
  user_agent TEXT,
  device_info JSONB,                    -- Browser, OS, etc.
  location JSONB,                       -- City, country (from IP)
  
  -- Timestamps
  started_at TIMESTAMPTZ DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  
  -- Status
  is_active BOOLEAN DEFAULT true,
  ended_reason TEXT CHECK (ended_reason IN ('logout', 'timeout', 'forced', 'session_limit'))
);

-- Index
CREATE INDEX IF NOT EXISTS idx_staff_sessions_staff_id ON admin_staff_sessions(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_sessions_active ON admin_staff_sessions(is_active) WHERE is_active = true;

-- =============================================
-- 2. ADMIN AUDIT LOGS TABLE
-- =============================================
-- Tracks all admin actions for compliance and debugging

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'restore', 'process', 'reject', 'export')),
  entity_type TEXT NOT NULL CHECK (entity_type IN (
    'movie', 'event', 'news', 'award', 'ticket_category', 
    'user', 'order', 'refund', 'message', 'setting',
    'award_category', 'award_host', 'award_gallery',
    'event_gallery', 'news_gallery'
  )),
  entity_id UUID,
  old_data JSONB,
  new_data JSONB,
  ip_address INET,
  user_agent TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for audit logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_admin_id ON admin_audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON admin_audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON admin_audit_logs(action);

-- =============================================
-- 3. ADMIN SETTINGS TABLE
-- =============================================
-- Stores site-wide configuration that can be changed by admins

CREATE TABLE IF NOT EXISTS admin_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'general' CHECK (category IN ('general', 'booking', 'payment', 'notification', 'display')),
  is_public BOOLEAN DEFAULT false, -- Whether setting is visible to non-admins
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for settings lookup
CREATE INDEX IF NOT EXISTS idx_admin_settings_key ON admin_settings(key);
CREATE INDEX IF NOT EXISTS idx_admin_settings_category ON admin_settings(category);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_admin_settings_updated_at ON admin_settings;
CREATE TRIGGER update_admin_settings_updated_at
  BEFORE UPDATE ON admin_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- =============================================
-- 4. INSERT DEFAULT SETTINGS
-- =============================================

INSERT INTO admin_settings (key, value, description, category, is_public) VALUES
  ('site_name', '"JSquare"', 'Website name', 'general', true),
  ('site_tagline', '"Movies & Events"', 'Website tagline', 'general', true),
  ('contact_email', '"contact@jsquare.com"', 'Contact email address', 'general', true),
  ('contact_phone', '"+91-XXXXXXXXXX"', 'Contact phone number', 'general', true),
  ('max_tickets_per_order', '10', 'Maximum tickets per single order', 'booking', false),
  ('booking_cutoff_hours', '2', 'Hours before event to stop booking', 'booking', false),
  ('enable_refunds', 'true', 'Whether refunds are enabled', 'booking', false),
  ('refund_deadline_hours', '24', 'Hours before event to allow refund requests', 'booking', false),
  ('razorpay_enabled', 'true', 'Whether Razorpay payments are enabled', 'payment', false),
  ('min_order_amount', '100', 'Minimum order amount in INR', 'payment', false),
  ('payment_timeout_seconds', '600', 'Payment timeout in seconds', 'payment', false),
  ('email_on_booking', 'true', 'Send email on successful booking', 'notification', false),
  ('sms_on_booking', 'true', 'Send SMS on successful booking', 'notification', false),
  ('email_on_refund', 'true', 'Send email on refund processed', 'notification', false)
ON CONFLICT (key) DO NOTHING;

-- =============================================
-- 5. ADMIN NOTIFICATIONS TABLE
-- =============================================
-- For in-app admin notifications (new orders, refund requests, etc.)

CREATE TABLE IF NOT EXISTS admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('order', 'refund', 'message', 'system', 'alert')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  is_read BOOLEAN DEFAULT false,
  read_by UUID REFERENCES auth.users(id),
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for notifications
CREATE INDEX IF NOT EXISTS idx_admin_notifications_type ON admin_notifications(type);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_is_read ON admin_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_created_at ON admin_notifications(created_at DESC);

-- =============================================
-- 6. ROW LEVEL SECURITY POLICIES
-- =============================================

-- Enable RLS on new tables
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'super_admin')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to check if user is super admin
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND role = 'super_admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- AUDIT LOGS POLICIES
-- =============================================

-- Admins can read all audit logs
DROP POLICY IF EXISTS "Admins can read audit logs" ON admin_audit_logs;
CREATE POLICY "Admins can read audit logs" ON admin_audit_logs
  FOR SELECT USING (is_admin());

-- Service role can insert (from API routes)
DROP POLICY IF EXISTS "Service can insert audit logs" ON admin_audit_logs;
CREATE POLICY "Service can insert audit logs" ON admin_audit_logs
  FOR INSERT WITH CHECK (true);

-- =============================================
-- SETTINGS POLICIES
-- =============================================

-- Anyone can read public settings
DROP POLICY IF EXISTS "Anyone can read public settings" ON admin_settings;
CREATE POLICY "Anyone can read public settings" ON admin_settings
  FOR SELECT USING (is_public = true);

-- Admins can read all settings
DROP POLICY IF EXISTS "Admins can read all settings" ON admin_settings;
CREATE POLICY "Admins can read all settings" ON admin_settings
  FOR SELECT USING (is_admin());

-- Super admins can update settings
DROP POLICY IF EXISTS "Super admins can update settings" ON admin_settings;
CREATE POLICY "Super admins can update settings" ON admin_settings
  FOR UPDATE USING (is_super_admin());

-- =============================================
-- NOTIFICATIONS POLICIES
-- =============================================

-- Admins can read notifications
DROP POLICY IF EXISTS "Admins can read notifications" ON admin_notifications;
CREATE POLICY "Admins can read notifications" ON admin_notifications
  FOR SELECT USING (is_admin());

-- Admins can update (mark as read)
DROP POLICY IF EXISTS "Admins can update notifications" ON admin_notifications;
CREATE POLICY "Admins can update notifications" ON admin_notifications
  FOR UPDATE USING (is_admin());

-- Service can insert
DROP POLICY IF EXISTS "Service can insert notifications" ON admin_notifications;
CREATE POLICY "Service can insert notifications" ON admin_notifications
  FOR INSERT WITH CHECK (true);

-- =============================================
-- 7. ADMIN CONTENT POLICIES
-- =============================================

-- Movies: Admins can manage
DROP POLICY IF EXISTS "Admins can manage movies" ON movies;
CREATE POLICY "Admins can manage movies" ON movies
  FOR ALL USING (is_admin());

-- Events: Admins can manage
DROP POLICY IF EXISTS "Admins can manage events" ON events;
CREATE POLICY "Admins can manage events" ON events
  FOR ALL USING (is_admin());

-- News: Admins can manage
DROP POLICY IF EXISTS "Admins can manage news" ON news;
CREATE POLICY "Admins can manage news" ON news
  FOR ALL USING (is_admin());

-- Awards: Admins can manage
DROP POLICY IF EXISTS "Admins can manage awards" ON awards;
CREATE POLICY "Admins can manage awards" ON awards
  FOR ALL USING (is_admin());

-- Award Categories: Admins can manage
DROP POLICY IF EXISTS "Admins can manage award_categories" ON award_categories;
CREATE POLICY "Admins can manage award_categories" ON award_categories
  FOR ALL USING (is_admin());

-- Award Hosts: Admins can manage
DROP POLICY IF EXISTS "Admins can manage award_hosts" ON award_hosts;
CREATE POLICY "Admins can manage award_hosts" ON award_hosts
  FOR ALL USING (is_admin());

-- Award Gallery: Admins can manage
DROP POLICY IF EXISTS "Admins can manage award_gallery" ON award_gallery;
CREATE POLICY "Admins can manage award_gallery" ON award_gallery
  FOR ALL USING (is_admin());

-- Ticket Categories: Admins can manage
DROP POLICY IF EXISTS "Admins can manage ticket_categories" ON ticket_categories;
CREATE POLICY "Admins can manage ticket_categories" ON ticket_categories
  FOR ALL USING (is_admin());

-- Event Gallery: Admins can manage
DROP POLICY IF EXISTS "Admins can manage event_gallery" ON event_gallery;
CREATE POLICY "Admins can manage event_gallery" ON event_gallery
  FOR ALL USING (is_admin());

-- News Gallery: Admins can manage
DROP POLICY IF EXISTS "Admins can manage news_gallery" ON news_gallery;
CREATE POLICY "Admins can manage news_gallery" ON news_gallery
  FOR ALL USING (is_admin());

-- =============================================
-- 8. ADMIN READ-ONLY POLICIES (SALES DATA)
-- =============================================

-- Tickets: Admins can read all
DROP POLICY IF EXISTS "Admins can read all tickets" ON tickets;
CREATE POLICY "Admins can read all tickets" ON tickets
  FOR SELECT USING (is_admin() OR auth.uid() = user_id);

-- Orders: Admins can read all
DROP POLICY IF EXISTS "Admins can read all orders" ON orders;
CREATE POLICY "Admins can read all orders" ON orders
  FOR SELECT USING (is_admin() OR auth.uid() = user_id);

-- Orders: Admins can update (for status changes)
DROP POLICY IF EXISTS "Admins can update orders" ON orders;
CREATE POLICY "Admins can update orders" ON orders
  FOR UPDATE USING (is_admin());

-- Payments: Admins can read all
DROP POLICY IF EXISTS "Admins can read all payments" ON payments;
CREATE POLICY "Admins can read all payments" ON payments
  FOR SELECT USING (
    is_admin() OR 
    EXISTS (SELECT 1 FROM orders WHERE orders.id = payments.order_id AND orders.user_id = auth.uid())
  );

-- Refunds: Admins can manage
DROP POLICY IF EXISTS "Admins can manage refunds" ON refunds;
CREATE POLICY "Admins can manage refunds" ON refunds
  FOR ALL USING (is_admin() OR requested_by = auth.uid());

-- Contact Messages: Admins can read all
DROP POLICY IF EXISTS "Admins can manage messages" ON contact_messages;
CREATE POLICY "Admins can manage messages" ON contact_messages
  FOR ALL USING (is_admin());

-- =============================================
-- 9. PROFILES ADMIN POLICIES
-- =============================================

-- Admins can read all profiles
DROP POLICY IF EXISTS "Admins can read all profiles" ON profiles;
CREATE POLICY "Admins can read all profiles" ON profiles
  FOR SELECT USING (is_admin() OR id = auth.uid());

-- Super admins can update profiles (for role changes)
DROP POLICY IF EXISTS "Super admins can update profiles" ON profiles;
CREATE POLICY "Super admins can update profiles" ON profiles
  FOR UPDATE USING (is_super_admin() OR id = auth.uid());

-- =============================================
-- 10. DASHBOARD STATISTICS FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION get_admin_dashboard_stats()
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  -- Check if user is admin
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT json_build_object(
    'totals', json_build_object(
      'users', (SELECT COUNT(*) FROM profiles),
      'movies', (SELECT COUNT(*) FROM movies WHERE is_active = true),
      'events', (SELECT COUNT(*) FROM events WHERE is_active = true),
      'active_events', (SELECT COUNT(*) FROM events WHERE is_active = true AND date >= CURRENT_DATE),
      'tickets_sold', (SELECT COALESCE(SUM(quantity), 0) FROM tickets WHERE status = 'confirmed'),
      'total_revenue', (SELECT COALESCE(SUM(amount), 0) FROM orders WHERE status = 'paid'),
      'pending_refunds', (SELECT COUNT(*) FROM refunds WHERE status = 'pending'),
      'unread_messages', (SELECT COUNT(*) FROM contact_messages WHERE is_read = false)
    ),
    'recent_orders', (
      SELECT COALESCE(json_agg(o), '[]'::json)
      FROM (
        SELECT 
          orders.id,
          orders.razorpay_order_id,
          orders.amount,
          orders.status,
          orders.created_at,
          profiles.full_name as user_name,
          profiles.email as user_email
        FROM orders
        LEFT JOIN profiles ON orders.user_id = profiles.id
        ORDER BY orders.created_at DESC
        LIMIT 5
      ) o
    ),
    'recent_tickets', (
      SELECT COALESCE(json_agg(t), '[]'::json)
      FROM (
        SELECT 
          tickets.id,
          tickets.ticket_number,
          tickets.quantity,
          tickets.total_price,
          tickets.status,
          tickets.purchase_time,
          events.title as event_title,
          profiles.full_name as user_name
        FROM tickets
        LEFT JOIN events ON tickets.event_id = events.id
        LEFT JOIN profiles ON tickets.user_id = profiles.id
        ORDER BY tickets.purchase_time DESC
        LIMIT 5
      ) t
    ),
    'recent_messages', (
      SELECT COALESCE(json_agg(m), '[]'::json)
      FROM (
        SELECT id, name, email, subject, is_read, created_at
        FROM contact_messages
        ORDER BY created_at DESC
        LIMIT 5
      ) m
    )
  ) INTO result;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_admin_dashboard_stats() TO authenticated;

-- =============================================
-- 11. REVENUE CHART DATA FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION get_revenue_chart_data(days_back INTEGER DEFAULT 30)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT COALESCE(json_agg(
    json_build_object(
      'date', date_series::date,
      'revenue', COALESCE(daily_revenue, 0),
      'orders', COALESCE(order_count, 0),
      'tickets', COALESCE(ticket_count, 0)
    )
    ORDER BY date_series
  ), '[]'::json) INTO result
  FROM generate_series(
    CURRENT_DATE - (days_back || ' days')::interval,
    CURRENT_DATE,
    '1 day'::interval
  ) AS date_series
  LEFT JOIN (
    SELECT 
      DATE(created_at) as order_date,
      SUM(amount) as daily_revenue,
      COUNT(*) as order_count
    FROM orders
    WHERE status = 'paid'
    AND created_at >= CURRENT_DATE - (days_back || ' days')::interval
    GROUP BY DATE(created_at)
  ) revenue_data ON date_series::date = revenue_data.order_date
  LEFT JOIN (
    SELECT 
      DATE(purchase_time) as ticket_date,
      SUM(quantity) as ticket_count
    FROM tickets
    WHERE status = 'confirmed'
    AND purchase_time >= CURRENT_DATE - (days_back || ' days')::interval
    GROUP BY DATE(purchase_time)
  ) ticket_data ON date_series::date = ticket_data.ticket_date;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_revenue_chart_data(INTEGER) TO authenticated;

-- =============================================
-- MIGRATION COMPLETE
-- =============================================

-- To make yourself a super admin, run:
-- UPDATE profiles SET role = 'super_admin' WHERE email = 'your-email@example.com';
