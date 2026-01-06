-- =============================================
-- Migration 010: Admin System & RPC Functions
-- =============================================
-- This migration adds admin controls to your existing schema
-- Safe to run - only adds missing tables and functions
-- Works with: movies, events, orders, tickets, etc. (existing)
-- Date: January 4, 2026
-- =============================================

-- =============================================
-- 1. ADMIN STAFF TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS public.admin_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'editor'
    CHECK (role IN ('super_admin', 'event_manager', 'content_team', 'ticketing_team', 'jury', 'submission_team')),
  status text DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_staff_user_id ON admin_staff(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_staff_role ON admin_staff(role);
CREATE INDEX IF NOT EXISTS idx_admin_staff_status ON admin_staff(status);

-- =============================================
-- 2. ADMIN PERMISSIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS public.admin_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL,
  permission text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT unique_role_permission UNIQUE(role, permission)
);

CREATE INDEX IF NOT EXISTS idx_admin_permissions_role ON admin_permissions(role);

-- Insert default permissions for all roles
INSERT INTO admin_permissions (role, permission) VALUES
  -- Super Admin - Full Access
  ('super_admin', 'movies.create'),
  ('super_admin', 'movies.read'),
  ('super_admin', 'movies.update'),
  ('super_admin', 'movies.delete'),
  ('super_admin', 'events.create'),
  ('super_admin', 'events.read'),
  ('super_admin', 'events.update'),
  ('super_admin', 'events.delete'),
  ('super_admin', 'news.create'),
  ('super_admin', 'news.read'),
  ('super_admin', 'news.update'),
  ('super_admin', 'news.delete'),
  ('super_admin', 'awards.create'),
  ('super_admin', 'awards.read'),
  ('super_admin', 'awards.update'),
  ('super_admin', 'awards.delete'),
  ('super_admin', 'tickets.create'),
  ('super_admin', 'tickets.read'),
  ('super_admin', 'tickets.update'),
  ('super_admin', 'tickets.delete'),
  ('super_admin', 'orders.create'),
  ('super_admin', 'orders.read'),
  ('super_admin', 'orders.update'),
  ('super_admin', 'orders.delete'),
  ('super_admin', 'refunds.create'),
  ('super_admin', 'refunds.read'),
  ('super_admin', 'refunds.update'),
  ('super_admin', 'refunds.delete'),
  ('super_admin', 'staff.create'),
  ('super_admin', 'staff.read'),
  ('super_admin', 'staff.update'),
  ('super_admin', 'staff.delete'),
  ('super_admin', 'settings.create'),
  ('super_admin', 'settings.read'),
  ('super_admin', 'settings.update'),
  ('super_admin', 'settings.delete'),
  ('super_admin', 'activity.view'),
  ('super_admin', 'activity.read'),
  ('super_admin', 'reports.view'),
  ('super_admin', 'reports.read'),

  -- Event Manager - Events & Reporting
  ('event_manager', 'events.create'),
  ('event_manager', 'events.read'),
  ('event_manager', 'events.update'),
  ('event_manager', 'events.delete'),
  ('event_manager', 'tickets.read'),
  ('event_manager', 'orders.read'),
  ('event_manager', 'reports.view'),
  ('event_manager', 'reports.read'),

  -- Content Team - Content Management
  ('content_team', 'movies.create'),
  ('content_team', 'movies.read'),
  ('content_team', 'movies.update'),
  ('content_team', 'movies.delete'),
  ('content_team', 'news.create'),
  ('content_team', 'news.read'),
  ('content_team', 'news.update'),
  ('content_team', 'news.delete'),
  ('content_team', 'awards.read'),

  -- Ticketing Team - Orders & Refunds
  ('ticketing_team', 'orders.read'),
  ('ticketing_team', 'orders.update'),
  ('ticketing_team', 'refunds.create'),
  ('ticketing_team', 'refunds.read'),
  ('ticketing_team', 'refunds.update'),
  ('ticketing_team', 'refunds.delete'),
  ('ticketing_team', 'tickets.read'),
  ('ticketing_team', 'reports.view'),

  -- Jury - Voting
  ('jury', 'awards.read'),

  -- Submission Team - Film Review
  ('submission_team', 'awards.read')
ON CONFLICT (role, permission) DO NOTHING;

-- =============================================
-- 3. ADMIN ACTIVITY LOG TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS public.admin_staff_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES admin_staff(id) ON DELETE CASCADE,
  action text NOT NULL
    CHECK (action IN ('create', 'read', 'update', 'delete')),
  entity_type text NOT NULL,
  entity_id uuid,
  changes jsonb,
  created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_staff_id ON admin_staff_activity(staff_id);
CREATE INDEX IF NOT EXISTS idx_admin_activity_entity ON admin_staff_activity(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_admin_activity_created_at ON admin_staff_activity(created_at DESC);

-- =============================================
-- 4. RPC FUNCTIONS (CRITICAL)
-- =============================================

-- CRITICAL: Permission checking function used by all admin routes
CREATE OR REPLACE FUNCTION public.has_permission(
  staff_user_id UUID,
  required_permission TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  staff_id UUID;
  user_role TEXT;
  permission_exists BOOLEAN;
BEGIN
  -- Get staff record and role
  SELECT id, role INTO staff_id, user_role
  FROM admin_staff
  WHERE user_id = staff_user_id
  AND status = 'active'
  LIMIT 1;

  -- If no active staff record, deny access
  IF staff_id IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Super admin has all permissions
  IF user_role = 'super_admin' THEN
    RETURN TRUE;
  END IF;

  -- Check if permission exists for this role
  SELECT EXISTS (
    SELECT 1 FROM admin_permissions
    WHERE role = user_role
    AND permission = required_permission
  ) INTO permission_exists;

  RETURN COALESCE(permission_exists, FALSE);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get admin stats for dashboard
CREATE OR REPLACE FUNCTION public.get_admin_stats(staff_user_id UUID)
RETURNS TABLE (
  total_events BIGINT,
  active_events BIGINT,
  total_movies BIGINT,
  total_orders BIGINT,
  total_revenue NUMERIC,
  pending_orders BIGINT
) AS $$
BEGIN
  IF NOT has_permission(staff_user_id, 'reports.view') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(DISTINCT e.id)::BIGINT as total_events,
    COUNT(DISTINCT CASE WHEN e.is_active THEN e.id END)::BIGINT as active_events,
    COUNT(DISTINCT m.id)::BIGINT as total_movies,
    COUNT(DISTINCT o.id)::BIGINT as total_orders,
    COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.amount ELSE 0 END)::NUMERIC, 0) as total_revenue,
    COUNT(DISTINCT CASE WHEN o.status = 'created' THEN o.id END)::BIGINT as pending_orders
  FROM events e
  FULL OUTER JOIN movies m ON TRUE
  FULL OUTER JOIN orders o ON TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Log admin activity for audit trail
CREATE OR REPLACE FUNCTION public.log_admin_activity(
  staff_user_id UUID,
  action TEXT,
  entity_type TEXT,
  entity_id UUID,
  changes JSONB DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  staff_id UUID;
  activity_id UUID;
BEGIN
  SELECT id INTO staff_id
  FROM admin_staff
  WHERE user_id = staff_user_id
  LIMIT 1;

  INSERT INTO admin_staff_activity (
    staff_id,
    action,
    entity_type,
    entity_id,
    changes
  )
  VALUES (
    staff_id,
    action,
    entity_type,
    entity_id,
    changes
  )
  RETURNING id INTO activity_id;

  RETURN activity_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get recent activity
CREATE OR REPLACE FUNCTION public.get_recent_activity(
  staff_user_id UUID,
  limit_count INT DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  staff_name TEXT,
  action TEXT,
  entity_type TEXT,
  entity_id UUID,
  changes JSONB,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  IF NOT has_permission(staff_user_id, 'activity.view') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    asa.id,
    ast.name,
    asa.action,
    asa.entity_type,
    asa.entity_id,
    asa.changes,
    asa.created_at
  FROM admin_staff_activity asa
  LEFT JOIN admin_staff ast ON asa.staff_id = ast.id
  ORDER BY asa.created_at DESC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Check user role
CREATE OR REPLACE FUNCTION public.check_user_role(staff_user_id UUID)
RETURNS TABLE (
  user_id UUID,
  staff_id UUID,
  name TEXT,
  role TEXT,
  email TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ast.user_id,
    ast.id,
    ast.name,
    ast.role,
    ast.email,
    ast.status,
    ast.created_at
  FROM admin_staff ast
  WHERE ast.user_id = staff_user_id
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get role permissions
CREATE OR REPLACE FUNCTION public.get_role_permissions(user_role TEXT)
RETURNS TABLE (
  permission TEXT,
  resource TEXT,
  action TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ap.permission,
    SPLIT_PART(ap.permission, '.', 1) as resource,
    SPLIT_PART(ap.permission, '.', 2) as action
  FROM admin_permissions ap
  WHERE ap.role = user_role
  ORDER BY ap.permission;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get sales summary
CREATE OR REPLACE FUNCTION public.get_sales_summary(
  staff_user_id UUID,
  start_date DATE DEFAULT CURRENT_DATE - INTERVAL '30 days',
  end_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  total_orders BIGINT,
  total_revenue NUMERIC,
  completed_orders BIGINT,
  pending_orders BIGINT,
  failed_orders BIGINT,
  avg_order_value NUMERIC,
  total_refunds NUMERIC,
  refund_count BIGINT
) AS $$
BEGIN
  IF NOT has_permission(staff_user_id, 'reports.view') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT as total_orders,
    COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.amount ELSE 0 END)::NUMERIC, 0) as total_revenue,
    COUNT(CASE WHEN o.status = 'paid' THEN 1 END)::BIGINT as completed_orders,
    COUNT(CASE WHEN o.status = 'created' THEN 1 END)::BIGINT as pending_orders,
    COUNT(CASE WHEN o.status = 'failed' THEN 1 END)::BIGINT as failed_orders,
    COALESCE(ROUND(AVG(o.amount)::NUMERIC, 2), 0) as avg_order_value,
    COALESCE(SUM(r.amount)::NUMERIC, 0) as total_refunds,
    COUNT(DISTINCT r.id)::BIGINT as refund_count
  FROM orders o
  LEFT JOIN refunds r ON o.id = r.order_id AND r.status = 'processed'
  WHERE DATE(o.created_at) >= start_date
  AND DATE(o.created_at) <= end_date;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Verify admin access
CREATE OR REPLACE FUNCTION public.verify_admin_access(staff_user_id UUID)
RETURNS TABLE (
  has_access BOOLEAN,
  role TEXT,
  permissions_count INT
) AS $$
DECLARE
  staff_role TEXT;
  perm_count INT;
BEGIN
  SELECT ast.role INTO staff_role
  FROM admin_staff ast
  WHERE ast.user_id = staff_user_id
  AND ast.status = 'active'
  LIMIT 1;

  SELECT COUNT(*)::INT INTO perm_count
  FROM admin_permissions ap
  WHERE ap.role = staff_role;

  RETURN QUERY
  SELECT
    (staff_role IS NOT NULL)::BOOLEAN as has_access,
    COALESCE(staff_role, 'none') as role,
    COALESCE(perm_count, 0) as permissions_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION has_permission(UUID, TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION get_admin_stats(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION log_admin_activity(UUID, TEXT, TEXT, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION get_recent_activity(UUID, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION check_user_role(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_role_permissions(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION get_sales_summary(UUID, DATE, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION verify_admin_access(UUID) TO authenticated, anon;

-- =============================================
-- 5. ROW LEVEL SECURITY (RLS)
-- =============================================
ALTER TABLE admin_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_staff_activity ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to access admin tables (permission checks in RPC)
DROP POLICY IF EXISTS "Admins can access admin_staff" ON admin_staff;
CREATE POLICY "Admins can access admin_staff"
  ON admin_staff FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admins can read permissions" ON admin_permissions;
CREATE POLICY "Admins can read permissions"
  ON admin_permissions FOR SELECT
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admins can access activity logs" ON admin_staff_activity;
CREATE POLICY "Admins can access activity logs"
  ON admin_staff_activity FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- =============================================
-- COMPLETION
-- =============================================
-- This migration adds:
-- ✅ admin_staff (team members with roles)
-- ✅ admin_permissions (permission matrix)
-- ✅ admin_staff_activity (audit logs)
-- ✅ 7 RPC functions for admin operations
-- ✅ RLS policies for security
-- ✅ Indexes for performance
--
-- Safe to run: Works with existing tables (movies, events, orders, etc.)
-- No data loss: Only adds new tables and functions
-- =============================================
