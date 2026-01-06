#!/bin/bash

# =====================================================
# Database Schema Verification Script
# =====================================================
# Run this in Supabase SQL Editor to verify all tables
# Copy and execute each section separately
# =====================================================

# =====================================================
# SECTION 1: Verify Tables Exist
# =====================================================

-- Check all content tables
SELECT 
  table_name,
  column_count,
  row_count
FROM information_schema.tables t
LEFT JOIN (
  SELECT tablename FROM pg_tables WHERE schemaname = 'public'
) pt ON t.table_name = pt.tablename
WHERE table_schema = 'public'
AND table_name IN (
  'movies', 'events', 'ticket_categories', 'news', 'gallery', 'site_settings',
  'orders', 'order_items', 'tickets', 'refunds',
  'film_submissions', 'jury_members', 'jury_votes', 'contact_messages',
  'admin_staff', 'admin_permissions', 'admin_staff_activity'
)
ORDER BY table_name;

-- =====================================================
-- SECTION 2: Verify Key Indexes
-- =====================================================

SELECT 
  indexname,
  tablename,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename IN (
  'movies', 'events', 'orders', 'tickets', 'film_submissions', 'jury_votes'
)
ORDER BY tablename, indexname;

-- =====================================================
-- SECTION 3: Verify RPC Functions
-- =====================================================

SELECT 
  routine_name,
  routine_type,
  data_type as return_type
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_type = 'FUNCTION'
AND routine_name LIKE '%permission%' OR routine_name LIKE '%admin%' OR routine_name LIKE '%sales%'
ORDER BY routine_name;

-- =====================================================
-- SECTION 4: Test has_permission Function
-- =====================================================

-- Replace 'your-user-id' with an actual user ID from admin_staff
SELECT has_permission('your-user-id'::uuid, 'movies.read');

-- =====================================================
-- SECTION 5: Verify RLS Policies
-- =====================================================

SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN (
  'movies', 'events', 'orders', 'tickets', 'news', 'gallery', 'contact_messages'
)
ORDER BY tablename, policyname;

-- =====================================================
-- SECTION 6: Check Table Relationships
-- =====================================================

SELECT
  tc.table_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_schema = 'public'
ORDER BY tc.table_name;

-- =====================================================
-- SECTION 7: Verify Views
-- =====================================================

SELECT
  table_name,
  table_type
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'VIEW'
AND table_name IN ('film_submission_stats', 'jury_voting_progress');

-- =====================================================
-- SECTION 8: Test Sample Data Access
-- =====================================================

-- Check if we can insert test data
BEGIN;

-- Create test event
INSERT INTO events (slug, title, is_active)
VALUES ('test-event', 'Test Event', true)
RETURNING id, slug, title;

-- Create test category
INSERT INTO ticket_categories (event_id, name, price, total_seats, available_seats)
SELECT id, 'VIP', 1000.00, 100, 100
FROM events WHERE slug = 'test-event'
RETURNING id, name, price, available_seats;

ROLLBACK; -- Don't actually keep test data

-- =====================================================
-- SECTION 9: Verify Triggers
-- =====================================================

SELECT
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE trigger_schema = 'public'
AND event_object_table IN (
  'movies', 'events', 'news', 'gallery', 'orders', 'tickets', 'refunds',
  'film_submissions', 'jury_members', 'jury_votes', 'contact_messages'
)
ORDER BY event_object_table, trigger_name;

-- =====================================================
-- SECTION 10: Summary Check
-- =====================================================

SELECT
  'Tables' as item,
  COUNT(*)::text as count
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'

UNION ALL

SELECT
  'Functions',
  COUNT(*)::text
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_type = 'FUNCTION'

UNION ALL

SELECT
  'Views',
  COUNT(*)::text
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'VIEW'

UNION ALL

SELECT
  'Indexes',
  COUNT(*)::text
FROM pg_indexes
WHERE schemaname = 'public'

UNION ALL

SELECT
  'RLS Policies',
  COUNT(*)::text
FROM pg_policies
WHERE schemaname = 'public';

-- =====================================================
-- EXPECTED RESULTS
-- =====================================================

/*
EXPECTED RESULTS:

1. TABLES CREATED (14 core tables):
   ✓ movies
   ✓ events
   ✓ ticket_categories
   ✓ news
   ✓ gallery
   ✓ site_settings
   ✓ orders
   ✓ order_items
   ✓ tickets
   ✓ refunds
   ✓ film_submissions
   ✓ jury_members
   ✓ jury_votes
   ✓ contact_messages
   (+ admin_staff, admin_permissions, admin_staff_activity from previous migration)

2. INDEXES: 30+ performance indexes created

3. RPC FUNCTIONS: 10 core functions
   ✓ has_permission()
   ✓ get_admin_stats()
   ✓ log_admin_activity()
   ✓ get_recent_activity()
   ✓ check_user_role()
   ✓ get_role_permissions()
   ✓ update_ticket_availability()
   ✓ get_sales_summary()
   ✓ get_event_attendance()
   ✓ verify_admin_access()

4. RLS POLICIES: 15+ policies for data access control

5. VIEWS: 2 computed views
   ✓ film_submission_stats
   ✓ jury_voting_progress

6. TRIGGERS: 10+ automatic update triggers for timestamps

If all above pass, your database is ready for production!
*/
