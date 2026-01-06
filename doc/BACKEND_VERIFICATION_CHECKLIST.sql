-- =============================================
-- BACKEND VERIFICATION CHECKLIST
-- =============================================
-- Run these commands to verify everything is set up correctly

-- STEP 1: Verify Admin System
SELECT '=== ADMIN STAFF ===' as section;
SELECT user_id, name, email, role, status FROM admin_staff ORDER BY role;

SELECT '=== ADMIN PERMISSIONS LOADED ===' as section;
SELECT role, COUNT(*) as permission_count FROM admin_permissions GROUP BY role;

SELECT '=== SAMPLE PERMISSIONS ===' as section;
SELECT role, permission FROM admin_permissions LIMIT 10;

-- STEP 2: Test Permission System
SELECT '=== TEST PERMISSION CHECK ===' as section;
-- Replace with actual super_admin ID from admin_staff
SELECT has_permission('dffffbf9-b5be-48ce-a563-760bb552c7a6'::uuid, 'movies.create') as can_create_movies;
SELECT has_permission('dffffbf9-b5be-48ce-a563-760bb552c7a6'::uuid, 'movies.edit') as can_edit_movies;
SELECT has_permission('dffffbf9-b5be-48ce-a563-760bb552c7a6'::uuid, 'movies.delete') as can_delete_movies;

-- STEP 3: Test RPC Functions
SELECT '=== GET ADMIN STATS ===' as section;
SELECT * FROM get_admin_stats('dffffbf9-b5be-48ce-a563-760bb552c7a6'::uuid);

SELECT '=== GET SALES SUMMARY ===' as section;
SELECT * FROM get_sales_summary('dffffbf9-b5be-48ce-a563-760bb552c7a6'::uuid);

SELECT '=== GET ROLE PERMISSIONS ===' as section;
SELECT * FROM get_role_permissions('super_admin');

-- STEP 4: Test Activity Logging
SELECT '=== LOG ACTIVITY ===' as section;
SELECT log_admin_activity('dffffbf9-b5be-48ce-a563-760bb552c7a6'::uuid, 'create', 'test', null::uuid, '{"test": "data"}'::jsonb);

SELECT '=== CHECK ACTIVITY LOG ===' as section;
SELECT staff_id, action, entity_type, created_at FROM admin_staff_activity ORDER BY created_at DESC LIMIT 5;

-- STEP 5: Verify Data Population
SELECT '=== DATA SUMMARY ===' as section;
SELECT 'Movies' as table_name, COUNT(*) as total FROM movies WHERE is_active = true
UNION ALL
SELECT 'Events', COUNT(*) FROM events WHERE is_active = true
UNION ALL
SELECT 'News', COUNT(*) FROM news WHERE is_active = true
UNION ALL
SELECT 'Orders', COUNT(*) FROM orders
UNION ALL
SELECT 'Tickets', COUNT(*) FROM tickets
UNION ALL
SELECT 'Admin Staff', COUNT(*) FROM admin_staff;

-- STEP 6: Check API Routes are Ready
-- Your API routes are in: app/api/admin/*
-- They should have these patterns:
-- 
-- POST   /api/admin/movies           → Create movie (needs movies.create)
-- GET    /api/admin/movies           → List movies (needs movies.view)
-- PUT    /api/admin/movies/[id]      → Edit movie (needs movies.edit)
-- DELETE /api/admin/movies/[id]      → Delete movie (needs movies.delete)
-- 
-- GET    /api/admin/dashboard        → Admin dashboard (needs any permission)
-- GET    /api/admin/activity         → Activity log (needs activity.view)
-- GET    /api/admin/staff            → Staff list (needs super_admin role)
-- POST   /api/admin/staff            → Create staff (needs super_admin role)

-- =============================================
-- NEXT: BACKEND SETUP COMPLETE ✅
-- =============================================
--
-- You now have:
-- ✅ Database: 3 admin tables + 7 RPC functions
-- ✅ Permissions: 40+ predefined permissions
-- ✅ Data: Movies, Events, News, Orders, Tickets, Orders
-- ✅ Admin Users: 4 users with different roles
-- ✅ Security: RLS policies + Permission checks
--
-- WHAT TO DO NEXT:
-- 1. Deploy the Next.js app (18 admin pages already exist)
-- 2. Test API routes with the permission system
-- 3. Set environment variables (if needed)
-- 4. Connect frontend to backend via Supabase client
--
-- API ROUTE SETUP NEEDED:
-- Every API route should:
-- 1. Get user from Supabase Auth
-- 2. Check permission using has_permission() RPC
-- 3. If authorized → Perform operation
-- 4. If unauthorized → Return 403
-- 5. Log activity using log_admin_activity() RPC
--
-- Example API Route Pattern:
-- 
-- import { supabase } from '@/lib/supabase';
-- 
-- export async function POST(request: Request) {
--   const { data: { user } } = await supabase.auth.getUser();
--   
--   if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
--   
--   const { data: hasPermission } = await supabase.rpc('has_permission', {
--     staff_user_id: user.id,
--     required_permission: 'movies.create'
--   });
--   
--   if (!hasPermission) return Response.json({ error: 'Forbidden' }, { status: 403 });
--   
--   // Do operation here...
--   
--   await supabase.rpc('log_admin_activity', {
--     staff_user_id: user.id,
--     action: 'create',
--     entity_type: 'movie',
--     entity_id: movieId,
--     changes: { title: 'New Movie' }
--   });
--   
--   return Response.json({ success: true });
-- }
--
-- =============================================
