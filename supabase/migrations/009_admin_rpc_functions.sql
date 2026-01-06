-- =============================================
-- Migration 009: Admin RPC Functions & Permissions
-- =============================================
-- Purpose: Permission checking RPC functions, admin utilities
-- Date: January 4, 2026
-- Features: has_permission, admin operations
-- =============================================

-- =============================================
-- 1. HAS_PERMISSION RPC FUNCTION (CRITICAL)
-- =============================================
-- This is the core function all admin API routes use for permission checking

CREATE OR REPLACE FUNCTION has_permission(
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

-- =============================================
-- 2. GET_ADMIN_STATS RPC FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION get_admin_stats(
  staff_user_id UUID
)
RETURNS TABLE (
  total_events BIGINT,
  active_events BIGINT,
  total_movies BIGINT,
  total_tickets_sold BIGINT,
  total_revenue DECIMAL,
  pending_submissions BIGINT,
  pending_refunds BIGINT
) AS $$
BEGIN
  -- Check if user has permission to view stats
  IF NOT has_permission(staff_user_id, 'reports.view') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(DISTINCT e.id)::BIGINT as total_events,
    COUNT(DISTINCT CASE WHEN e.is_active THEN e.id END)::BIGINT as active_events,
    COUNT(DISTINCT m.id)::BIGINT as total_movies,
    COUNT(DISTINCT CASE WHEN t.status = 'active' THEN t.id END)::BIGINT as total_tickets_sold,
    COALESCE(SUM(CASE WHEN o.payment_status = 'completed' THEN o.final_amount ELSE 0 END), 0)::DECIMAL as total_revenue,
    COUNT(DISTINCT CASE WHEN fs.status = 'pending' THEN fs.id END)::BIGINT as pending_submissions,
    COUNT(DISTINCT CASE WHEN r.status = 'pending' THEN r.id END)::BIGINT as pending_refunds
  FROM events e
  FULL OUTER JOIN movies m ON TRUE
  FULL OUTER JOIN tickets t ON TRUE
  FULL OUTER JOIN orders o ON TRUE
  FULL OUTER JOIN film_submissions fs ON TRUE
  FULL OUTER JOIN refunds r ON TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 3. LOG_ADMIN_ACTIVITY RPC FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION log_admin_activity(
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
  -- Get staff ID
  SELECT id INTO staff_id
  FROM admin_staff
  WHERE user_id = staff_user_id
  LIMIT 1;

  -- Insert activity log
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

-- =============================================
-- 4. GET_RECENT_ACTIVITY RPC FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION get_recent_activity(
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
  -- Check if user has permission to view activity logs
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

-- =============================================
-- 5. CHECK_USER_ROLE RPC FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION check_user_role(staff_user_id UUID)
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

-- =============================================
-- 6. GET_ROLE_PERMISSIONS RPC FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION get_role_permissions(
  user_role TEXT
)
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

-- =============================================
-- 7. UPDATE_TICKET_AVAILABILITY RPC FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION update_ticket_availability(
  ticket_category_id UUID,
  quantity_change INT
)
RETURNS TABLE (
  category_id UUID,
  total_seats INT,
  available_seats INT
) AS $$
BEGIN
  UPDATE ticket_categories
  SET available_seats = CASE
    WHEN available_seats + quantity_change < 0 THEN 0
    ELSE available_seats + quantity_change
  END
  WHERE id = ticket_category_id
  RETURNING id, total_seats, available_seats;

  RETURN QUERY
  SELECT id, total_seats, available_seats
  FROM ticket_categories
  WHERE id = ticket_category_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 8. GET_SALES_SUMMARY RPC FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION get_sales_summary(
  staff_user_id UUID,
  start_date DATE DEFAULT CURRENT_DATE - INTERVAL '30 days',
  end_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  total_orders BIGINT,
  total_revenue DECIMAL,
  completed_orders BIGINT,
  pending_orders BIGINT,
  failed_orders BIGINT,
  avg_order_value DECIMAL,
  total_refunds DECIMAL,
  refund_count BIGINT
) AS $$
BEGIN
  -- Check permission
  IF NOT has_permission(staff_user_id, 'reports.view') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT as total_orders,
    COALESCE(SUM(final_amount), 0)::DECIMAL as total_revenue,
    COUNT(CASE WHEN payment_status = 'completed' THEN 1 END)::BIGINT as completed_orders,
    COUNT(CASE WHEN payment_status = 'pending' THEN 1 END)::BIGINT as pending_orders,
    COUNT(CASE WHEN payment_status = 'failed' THEN 1 END)::BIGINT as failed_orders,
    COALESCE(ROUND(AVG(final_amount), 2), 0)::DECIMAL as avg_order_value,
    COALESCE(SUM(r.amount), 0)::DECIMAL as total_refunds,
    COUNT(DISTINCT r.id)::BIGINT as refund_count
  FROM orders o
  LEFT JOIN refunds r ON o.id = r.order_id AND r.status = 'completed'
  WHERE DATE(o.created_at) >= start_date
  AND DATE(o.created_at) <= end_date;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 9. GET_EVENT_ATTENDANCE RPC FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION get_event_attendance(
  event_id_param UUID
)
RETURNS TABLE (
  event_id UUID,
  event_name TEXT,
  total_capacity INT,
  tickets_sold INT,
  occupancy_percentage DECIMAL,
  revenue DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    e.id,
    e.title,
    COALESCE(SUM(tc.total_seats), 0)::INT as total_capacity,
    COUNT(DISTINCT t.id)::INT as tickets_sold,
    CASE
      WHEN SUM(tc.total_seats) > 0
      THEN ROUND((COUNT(DISTINCT t.id)::DECIMAL / SUM(tc.total_seats)) * 100, 2)
      ELSE 0
    END as occupancy_percentage,
    COALESCE(SUM(CASE WHEN o.payment_status = 'completed' THEN o.final_amount ELSE 0 END), 0)::DECIMAL as revenue
  FROM events e
  LEFT JOIN ticket_categories tc ON e.id = tc.event_id
  LEFT JOIN tickets t ON tc.id = t.ticket_category_id AND t.status = 'active'
  LEFT JOIN orders o ON t.order_id = o.id
  WHERE e.id = event_id_param
  GROUP BY e.id, e.title;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 10. VERIFY_ADMIN_ACCESS RPC FUNCTION (For initialization)
-- =============================================

CREATE OR REPLACE FUNCTION verify_admin_access(staff_user_id UUID)
RETURNS TABLE (
  has_access BOOLEAN,
  role TEXT,
  permissions_count INT
) AS $$
DECLARE
  staff_role TEXT;
  perm_count INT;
BEGIN
  -- Get role
  SELECT ast.role INTO staff_role
  FROM admin_staff ast
  WHERE ast.user_id = staff_user_id
  AND ast.status = 'active'
  LIMIT 1;

  -- Count permissions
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

-- =============================================
-- GRANT EXECUTE PERMISSIONS
-- =============================================

-- Allow authenticated users to call RPC functions
GRANT EXECUTE ON FUNCTION has_permission(UUID, TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION get_admin_stats(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION log_admin_activity(UUID, TEXT, TEXT, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION get_recent_activity(UUID, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION check_user_role(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_role_permissions(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION update_ticket_availability(UUID, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_sales_summary(UUID, DATE, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION get_event_attendance(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION verify_admin_access(UUID) TO authenticated, anon;
