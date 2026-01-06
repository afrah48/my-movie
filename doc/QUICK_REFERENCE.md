# ⚡ Quick Reference Card

## 🚀 Quick Start (5 minutes)

### 1. Execute Migrations
```bash
# In Supabase SQL Editor, run in order:
1. supabase/migrations/006_content_management.sql
2. supabase/migrations/007_sales_tickets.sql
3. supabase/migrations/008_submissions_jury.sql
4. supabase/migrations/009_admin_rpc_functions.sql
```

### 2. Verify Success
```sql
-- In Supabase SQL Editor, run:
SELECT COUNT(*) as table_count FROM information_schema.tables 
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
-- Expected: 17+ tables

SELECT routine_name FROM information_schema.routines
WHERE routine_schema = 'public' AND routine_type = 'FUNCTION'
LIMIT 10;
-- Expected: 10+ functions
```

### 3. Create Test Admin
```sql
-- Add admin staff member
INSERT INTO admin_staff (user_id, name, email, role, status)
VALUES (
  'YOUR-USER-ID-HERE',
  'Admin Name',
  'admin@example.com',
  'super_admin',
  'active'
);

-- Verify
SELECT has_permission('YOUR-USER-ID-HERE'::uuid, 'movies.read');
-- Expected: true
```

### 4. Test API
```bash
# Test movie creation with curl:
curl -X POST http://localhost:3000/api/admin/movies \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "test-movie",
    "title": "Test Movie",
    "status": "now-showing"
  }'
```

---

## 📊 File Map

```
supabase/migrations/
├── 006_content_management.sql    ← Movies, Events, News, Gallery
├── 007_sales_tickets.sql         ← Orders, Tickets, Refunds
├── 008_submissions_jury.sql      ← Films, Jury, Contact
└── 009_admin_rpc_functions.sql   ← RPC Functions (RUN LAST)

app/admin/
├── page.tsx                      ← Dashboard
├── movies/page.tsx               ← Movies Management
├── events/page.tsx               ← Events Management
├── news/page.tsx                 ← News Management
├── gallery/page.tsx              ← Gallery Management
├── awards/page.tsx               ← Awards Management
├── tickets/page.tsx              ← Tickets View
├── orders/page.tsx               ← Orders Management
├── refunds/page.tsx              ← Refunds Management
├── submissions/page.tsx          ← Film Submissions
├── jury/page.tsx                 ← Jury Management
├── reports/page.tsx              ← Sales Reports
├── staff/page.tsx                ← Staff Management
├── users/page.tsx                ← Users Management
├── messages/page.tsx             ← Support Messages
├── activity/page.tsx             ← Activity Logs
├── settings/page.tsx             ← Settings
└── layout.tsx                    ← Admin Layout

app/api/admin/
├── movies/route.ts               ← Movie CRUD
├── events/route.ts               ← Event CRUD
├── news/route.ts                 ← News CRUD
├── gallery/route.ts              ← Gallery CRUD
├── tickets/route.ts              ← Ticket CRUD
├── orders/route.ts               ← Order CRUD
├── refunds/route.ts              ← Refund CRUD
├── awards/{categories,nominations}/route.ts
├── submissions/route.ts          ← Submission CRUD
├── jury/{members,votes}/route.ts ← Jury CRUD
├── reports/{sales,daily,events}/route.ts
├── staff/route.ts                ← Staff Management
├── settings/route.ts             ← Settings CRUD
└── activity/route.ts             ← Activity Logs

doc/
├── DATABASE_SCHEMA_COMPLETE.md           ← Details
├── DATABASE_SCHEMA_REFERENCE.md          ← Full Reference
├── DATABASE_ARCHITECTURE_DIAGRAMS.md     ← Diagrams
├── DATABASE_VERIFICATION.sql             ← Verification
├── MIGRATION_EXECUTION_GUIDE.md          ← Deployment Steps
└── ADMIN_PANEL_AND_DATABASE_COMPLETE.md  ← Summary
```

---

## 🔑 Key Concepts

### Permission Checking
```typescript
// Every admin API route checks permission:
const { data: hasPermission } = await adminClient.rpc('has_permission', {
  staff_user_id: user.id,
  required_permission: 'movies.create'  // or any other resource.action
});

if (!hasPermission) return new Response('Forbidden', { status: 403 });
```

### Activity Logging
```typescript
// After every mutation, log activity:
await adminClient.rpc('log_admin_activity', {
  staff_user_id: user.id,
  action: 'create',  // or 'update', 'delete'
  entity_type: 'movie',
  entity_id: resource.id,
  changes: { title: 'New Movie' }  // what was changed
});
```

### Roles & Permissions
```typescript
// Available roles:
'super_admin'        // Full access
'event_manager'      // Events + reporting
'content_team'       // Content management
'ticketing_team'     // Tickets + orders
'jury'               // Film voting
'submission_team'    // Film reviews

// Permission format: 'resource.action'
'movies.create'      // Create movies
'movies.read'        // View movies
'movies.update'      // Edit movies
'movies.delete'      // Delete movies
```

---

## 💾 Database Tables at a Glance

```
CONTENT      SALES           ADMIN
─────────    ─────────       ─────────
movies       orders          admin_staff
events       order_items     admin_permissions
news         tickets         admin_staff_activity
gallery      refunds
             
SUBMISSIONS  SETTINGS
──────────   ────────
submissions  site_settings
jury_members
jury_votes
film_submissions
contact_messages
```

---

## 🔍 Common Queries

### Get user's role
```sql
SELECT role FROM admin_staff WHERE user_id = 'YOUR-USER-ID';
```

### Check permission
```sql
SELECT has_permission('USER-ID'::uuid, 'movies.create');
```

### Get dashboard stats
```sql
SELECT * FROM get_admin_stats('USER-ID'::uuid);
```

### List movies
```sql
SELECT * FROM movies WHERE is_active = true ORDER BY created_at DESC;
```

### Get orders for period
```sql
SELECT * FROM get_sales_summary(
  'USER-ID'::uuid,
  CURRENT_DATE - INTERVAL '30 days',
  CURRENT_DATE
);
```

### Check jury voting progress
```sql
SELECT * FROM jury_voting_progress;
```

### Get activity logs
```sql
SELECT * FROM get_recent_activity('USER-ID'::uuid, 20);
```

---

## 🛠️ Troubleshooting Quick Fixes

| Issue | Solution |
|-------|----------|
| **Table not found** | Run migrations in order: 006 → 007 → 008 → 009 |
| **Function not found** | Run migration 009 last (depends on tables) |
| **Permission denied** | Check user is in admin_staff with active status |
| **Query returns empty** | Check RLS policies match your user's role |
| **Foreign key error** | Delete dependent records first (check CASCADE rules) |
| **API returns 403** | User role doesn't have required permission |
| **Seats not updating** | Check trigger on tickets table exists |

---

## 📈 Performance Tips

- All frequently-queried fields have indexes
- Use pagination in list endpoints (LIMIT 50)
- Filter by category, status to use indexes
- Computed views cache aggregations
- RLS policies evaluated per-request (no caching)

---

## 🔐 Security Checklist

Before going to production:

- ✅ All migrations executed in order
- ✅ RLS policies enabled on sensitive tables
- ✅ JWT tokens required for all admin routes
- ✅ Permission checks in place (has_permission)
- ✅ Activity logging enabled
- ✅ Razorpay credentials in environment variables
- ✅ Database backups configured
- ✅ Monitoring/alerting set up

---

## 📞 Support Resources

### Documentation
- `DATABASE_SCHEMA_REFERENCE.md` - Table structures
- `DATABASE_ARCHITECTURE_DIAGRAMS.md` - Visual guides
- `MIGRATION_EXECUTION_GUIDE.md` - Deployment steps
- `DATABASE_VERIFICATION.sql` - Verify setup

### Verification
Run `DATABASE_VERIFICATION.sql` queries to verify:
1. All tables exist
2. All indexes created
3. All RPC functions available
4. All RLS policies in place
5. All triggers active

### Common Issues
See "Troubleshooting Quick Fixes" section above

---

## ⏱️ Timeline

| Task | Time | Status |
|------|------|--------|
| Execute Migrations | 30s | Ready |
| Verify Setup | 2m | Ready |
| Create Test User | 1m | Ready |
| Test API | 5m | Ready |
| **Total** | **8-10m** | ✅ Ready |

---

## 🚀 Deployment Checklist

- [ ] Read MIGRATION_EXECUTION_GUIDE.md
- [ ] Backup production database
- [ ] Execute migrations 006-009
- [ ] Run DATABASE_VERIFICATION.sql
- [ ] Create admin staff records
- [ ] Test API endpoints
- [ ] Verify RLS policies work
- [ ] Enable activity logging
- [ ] Configure Razorpay webhooks
- [ ] Set up monitoring
- [ ] Launch admin panel

---

## 💡 Pro Tips

1. **Use super_admin for testing** - Bypasses all permission checks
2. **Check activity_logs regularly** - Know what admins are doing
3. **Monitor query performance** - Use database logs in Supabase
4. **Keep admin staff list small** - Security best practice
5. **Back up regularly** - Don't lose important data
6. **Test refund flow** - Most complex workflow
7. **Verify RLS policies** - Don't expose sensitive data

---

## 📚 Documentation Index

| Doc | Purpose | Use When |
|-----|---------|----------|
| MIGRATION_EXECUTION_GUIDE.md | Deploy migrations | Running migrations |
| DATABASE_SCHEMA_REFERENCE.md | Table structures | Building features |
| DATABASE_ARCHITECTURE_DIAGRAMS.md | Visual guides | Understanding design |
| DATABASE_VERIFICATION.sql | Test setup | Verifying installation |
| DATABASE_IMPLEMENTATION_COMPLETE.md | Full summary | Project overview |
| This file | Quick reference | Quick lookup |

---

**Everything is ready. Time to deploy! 🚀**

```
1. Execute migrations (30s)
2. Verify setup (2m)
3. Create test user (1m)
4. Test endpoints (5m)
= Ready in 8-10 minutes!
```
