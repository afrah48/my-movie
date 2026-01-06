# Database Migration Execution Guide

## Quick Start

Follow these steps to apply all database migrations to your Supabase project:

## Prerequisites

- Supabase project created
- Access to Supabase dashboard
- Authentication configured
- Existing migrations already applied (001-005)

## Step-by-Step Execution

### Step 1: Navigate to Supabase SQL Editor

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Click "SQL Editor" in the left sidebar
4. Click "New Query"

### Step 2: Execute Migration 006 (Content Management)

1. Copy entire contents of `supabase/migrations/006_content_management.sql`
2. Paste into SQL Editor
3. Click "Run" button (or Ctrl+Enter)
4. Wait for "Success" message
5. Verify: Go to "Tables" section - should see:
   - movies
   - events
   - ticket_categories
   - news
   - gallery
   - site_settings

**Estimated Time**: 5-10 seconds

### Step 3: Execute Migration 007 (Sales & Tickets)

1. Create new query in SQL Editor
2. Copy entire contents of `supabase/migrations/007_sales_tickets.sql`
3. Paste and execute
4. Verify in Tables section:
   - orders
   - order_items
   - tickets
   - refunds

⚠️ **Note**: This migration references `events` and `auth.users` tables from previous migrations

**Estimated Time**: 5-10 seconds

### Step 4: Execute Migration 008 (Submissions & Jury)

1. Create new query
2. Copy entire contents of `supabase/migrations/008_submissions_jury.sql`
3. Paste and execute
4. Verify tables:
   - film_submissions
   - jury_members
   - jury_votes
   - contact_messages

**Estimated Time**: 5-10 seconds

### Step 5: Execute Migration 009 (RPC Functions) ⭐ CRITICAL

1. Create new query
2. Copy entire contents of `supabase/migrations/009_admin_rpc_functions.sql`
3. Paste and execute
4. **This must run LAST** - depends on all tables existing
5. Verify in SQL Editor by running:

```sql
-- Test the RPC functions exist
SELECT routine_name 
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name IN (
  'has_permission',
  'get_admin_stats',
  'log_admin_activity',
  'get_recent_activity',
  'check_user_role',
  'get_role_permissions',
  'update_ticket_availability',
  'get_sales_summary',
  'get_event_attendance',
  'verify_admin_access'
)
ORDER BY routine_name;
```

Should return 10 functions.

**Estimated Time**: 5-10 seconds

## Verification Checklist

After all migrations execute, verify everything:

### ✅ Check 1: Tables Created

```sql
SELECT COUNT(*) as table_count
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
AND table_name NOT LIKE 'pg_%';
```

Expected: **20+ tables** (including admin tables from previous migrations)

### ✅ Check 2: RPC Functions

```sql
SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_type = 'FUNCTION'
ORDER BY routine_name;
```

Should list all 10 new functions plus any existing ones.

### ✅ Check 3: RLS Policies

```sql
SELECT COUNT(*) as policy_count
FROM pg_policies
WHERE schemaname = 'public';
```

Expected: **15+ policies**

### ✅ Check 4: Sample Table Structure

```sql
-- Check movies table columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'movies'
ORDER BY ordinal_position;
```

### ✅ Check 5: Test Key RPC Function

```sql
-- This should return 1 row if function exists and is callable
SELECT has_permission('00000000-0000-0000-0000-000000000000'::uuid, 'movies.read') as result;
```

### ✅ Check 6: Views Created

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'VIEW'
ORDER BY table_name;
```

Should include:
- film_submission_stats
- jury_voting_progress

## Troubleshooting

### Issue: "Relation does not exist"

**Cause**: Running migrations out of order or skipping one.

**Solution**: 
- Check that migrations 001-005 were already executed
- Execute migrations 006-009 in exact order
- Check for any error messages in the SQL Editor

### Issue: "Function has_permission does not exist"

**Cause**: Migration 009 was run before tables from 006-008 were created.

**Solution**:
1. Delete migration 009 content from database (or create new query)
2. Run migrations 006, 007, 008 first
3. Run migration 009 last

### Issue: RLS Policies blocking access

**Cause**: Row Level Security is enabled and preventing queries.

**Solution**: 
- All policies are set to allow authenticated users (permission checked in API layer)
- Check that user is authenticated
- Check that user has proper role in `admin_staff` table

### Issue: Foreign key constraint violations

**Cause**: Trying to delete a referenced record.

**Solution**:
- Delete dependent records first (e.g., delete order_items before deleting ticket_categories)
- Check CASCADE rules defined in migrations

## After Migration Success

1. **Update your API routes** - They should now be able to query tables:
   ```typescript
   const { data } = await adminClient
     .from('movies')
     .select('*')
     .limit(10);
   ```

2. **Seed initial data** (optional):
   ```sql
   INSERT INTO site_settings (key, value) VALUES
     ('site_name', 'My Platform'),
     ('booking_enabled', 'true');
   
   INSERT INTO movies (slug, title, is_active) VALUES
     ('test-movie', 'Test Movie', true);
   ```

3. **Set up admin staff** - Assign roles to test users:
   ```sql
   -- Check admin_staff table structure (from migration 005)
   SELECT * FROM admin_staff LIMIT 5;
   
   -- Verify permissions exist
   SELECT * FROM admin_permissions LIMIT 5;
   ```

4. **Test API routes** - Call your admin endpoints:
   ```bash
   curl -H "Authorization: Bearer <YOUR_JWT>" \
     http://localhost:3000/api/admin/movies
   ```

## Rollback (If Needed)

To rollback all migrations (⚠️ **This deletes all data**):

```sql
-- Rollback 009
DROP FUNCTION IF EXISTS has_permission(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS get_admin_stats(UUID) CASCADE;
DROP FUNCTION IF EXISTS log_admin_activity(UUID, TEXT, TEXT, UUID, JSONB) CASCADE;
DROP FUNCTION IF EXISTS get_recent_activity(UUID, INT) CASCADE;
DROP FUNCTION IF EXISTS check_user_role(UUID) CASCADE;
DROP FUNCTION IF EXISTS get_role_permissions(TEXT) CASCADE;
DROP FUNCTION IF EXISTS update_ticket_availability(UUID, INT) CASCADE;
DROP FUNCTION IF EXISTS get_sales_summary(UUID, DATE, DATE) CASCADE;
DROP FUNCTION IF EXISTS get_event_attendance(UUID) CASCADE;
DROP FUNCTION IF EXISTS verify_admin_access(UUID) CASCADE;

-- Rollback 008
DROP TABLE IF EXISTS contact_messages CASCADE;
DROP TABLE IF EXISTS jury_votes CASCADE;
DROP TABLE IF EXISTS jury_members CASCADE;
DROP TABLE IF EXISTS film_submissions CASCADE;
DROP VIEW IF EXISTS jury_voting_progress CASCADE;
DROP VIEW IF EXISTS film_submission_stats CASCADE;

-- Rollback 007
DROP TABLE IF EXISTS refunds CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS tickets CASCADE;
DROP TABLE IF EXISTS orders CASCADE;

-- Rollback 006
DROP TABLE IF EXISTS site_settings CASCADE;
DROP TABLE IF EXISTS gallery CASCADE;
DROP TABLE IF EXISTS news CASCADE;
DROP TABLE IF EXISTS ticket_categories CASCADE;
DROP TABLE IF EXISTS events CASCADE;
DROP TABLE IF EXISTS movies CASCADE;
```

## Migration Files Reference

| File | Tables | Functions | Views | Status |
|------|--------|-----------|-------|--------|
| 006_content_management.sql | 6 | 4 triggers | 0 | ✅ Ready |
| 007_sales_tickets.sql | 4 | 3 triggers | 0 | ✅ Ready |
| 008_submissions_jury.sql | 4 | 4 triggers | 2 | ✅ Ready |
| 009_admin_rpc_functions.sql | 0 | 10 RPC | 0 | ✅ Ready |

## Support

If migrations fail:

1. Check error message carefully
2. Copy error message
3. Look at the SQL causing the error
4. Check if dependent tables exist
5. Run verification queries to identify missing objects

**Common Issues Resolved:**
- Tables already exist? → USE `IF NOT EXISTS` clauses ✅
- Foreign keys failing? → Check referenced tables exist ✅
- Triggers not firing? → Check table exists before creating trigger ✅
- RPC functions not found? → Run migration 009 last ✅

## Next Steps After Migration

Once all migrations are successfully executed:

1. ✅ Database schema complete
2. ✅ API routes can execute queries
3. ✅ RLS policies protect data
4. ✅ RPC functions enable admin operations
5. Next: Test admin panel endpoints with actual data

Your database is now ready for the admin panel! 🚀
