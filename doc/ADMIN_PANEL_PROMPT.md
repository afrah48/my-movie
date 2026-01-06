# 🎬 ADMIN PANEL IMPLEMENTATION PROMPT

> **Copy this entire prompt and give it to the AI to build the admin panel**

---

## 📋 TASK

Build a complete **Admin Panel** for the **Astra Filmfare Awards** website. This is a Next.js 15 project with Supabase backend.

---

## 📁 REFERENCE FILES (READ THESE FIRST)

Before starting, read and understand these files:

### 1. Database Schema
**Path:** `c:\Users\AFIFA\Downloads\JSquare\movie two\supabase\migrations\005_astra_admin_staff.sql`

This contains:
- All admin tables (admin_staff, admin_permissions, admin_role_permissions, etc.)
- 6 staff roles (super_admin, event_manager, content_team, ticketing_team, jury, submission_team)
- 50+ permissions with role assignments
- Helper functions (is_staff, has_permission, get_user_permissions)
- Row Level Security policies
- Film submissions & jury voting tables

### 2. TypeScript Types
**Path:** `c:\Users\AFIFA\Downloads\JSquare\movie two\src\types\admin.ts`

This contains:
- StaffRole, StaffStatus types
- ROLE_CONFIG with labels, colors, icons
- AdminStaff, StaffPermission, StaffActivity interfaces
- AwardSubmission, JuryVote interfaces
- AdminMovie, AdminEvent, AdminNews, AdminAward interfaces
- AdminTicket, AdminOrder, AdminRefund interfaces
- Dashboard, API response, filter types
- ADMIN_NAV navigation structure

### 3. Implementation Plan
**Path:** `c:\Users\AFIFA\Downloads\JSquare\movie two\doc\ASTRA_ADMIN_PLAN.md`

This contains:
- Team/role breakdown with permissions matrix
- Staff management flow
- File structure to create
- Implementation phases

---

## 🛠️ TECH STACK (Already Installed)

- **Framework:** Next.js 15 (App Router)
- **Database:** Supabase (PostgreSQL + Auth + Storage + RLS)
- **UI:** shadcn/ui + Radix UI + Tailwind CSS
- **State:** TanStack React Query
- **Forms:** React Hook Form + Zod
- **Charts:** Recharts
- **Icons:** Lucide React
- **Notifications:** Sonner (toast)
- **Theme:** next-themes (dark mode)

---

## 🎯 WHAT TO BUILD

### Phase 1: Foundation

1. **Run the migration** in Supabase SQL Editor
   - Execute `supabase/migrations/005_astra_admin_staff.sql`

2. **Create admin Supabase client**
   - Path: `src/lib/supabase/admin.ts`
   - Use service role key for admin operations

3. **Create permission utilities**
   - Path: `src/lib/permissions.ts`
   - Functions: checkPermission, hasAnyPermission, filterNavByPermissions

4. **Create AdminGuard component**
   - Path: `src/components/admin/AdminGuard.tsx`
   - Check if user is staff with active status
   - Redirect to /auth/signin if not authenticated
   - Show forbidden if not staff

5. **Create useAdminAuth hook**
   - Path: `src/hooks/admin/useAdminAuth.ts`
   - Get current staff member with role
   - Get all permissions for current user

6. **Create usePermissions hook**
   - Path: `src/hooks/admin/usePermissions.ts`
   - Check if user has specific permission
   - Use with PermissionGate component

7. **Create AdminContext**
   - Path: `src/contexts/AdminContext.tsx`
   - Provide current staff, permissions, loading state

8. **Create Admin Layout**
   - Path: `app/admin/layout.tsx`
   - Wrap with AdminGuard
   - Include AdminSidebar, AdminHeader
   - Filter navigation by permissions

9. **Create AdminSidebar**
   - Path: `src/components/admin/AdminSidebar.tsx`
   - Use ADMIN_NAV from types
   - Show/hide items based on permissions
   - Collapsible on mobile

10. **Create AdminHeader**
    - Path: `src/components/admin/AdminHeader.tsx`
    - Show current user name/avatar
    - Notifications dropdown
    - Logout button

### Phase 2: Dashboard

11. **Dashboard Stats API**
    - Path: `app/api/admin/stats/route.ts`
    - Return totals, charts data, recent items
    - Check `dashboard.view` permission

12. **Dashboard Page**
    - Path: `app/admin/page.tsx`
    - Stats cards (users, revenue, tickets, etc.)
    - Revenue chart (30 days)
    - Recent orders table
    - Staff activity feed
    - Pending submissions (if jury/submission team)

### Phase 3: Content Management

13. **Movies CRUD**
    - API: `app/api/admin/movies/route.ts` (GET, POST)
    - API: `app/api/admin/movies/[id]/route.ts` (GET, PATCH, DELETE)
    - Page: `app/admin/movies/page.tsx` (list)
    - Page: `app/admin/movies/new/page.tsx` (create)
    - Page: `app/admin/movies/[id]/page.tsx` (edit)
    - Check `movies.view`, `movies.create`, `movies.update`, `movies.delete`

14. **Events CRUD** (similar pattern)
    - Include ticket category management
    - Check `events.*` and `events.manage_tickets`

15. **News CRUD** (similar pattern)

16. **Awards CRUD** (similar pattern)
    - Include categories, hosts, gallery sub-management

17. **Gallery Management**
    - Upload images to Supabase Storage
    - Check `gallery.upload`, `gallery.delete`

### Phase 4: Sales Management

18. **Tickets**
    - List with filters (event, status, date)
    - View ticket details
    - Cancel ticket (with reason)
    - Verify ticket (mark as used)
    - Export to CSV
    - Check `tickets.*` permissions

19. **Orders**
    - List with filters
    - View order details with tickets
    - Export to CSV
    - Check `orders.*` permissions

20. **Refunds**
    - List pending refunds
    - Process refund (call Razorpay API)
    - Reject with reason
    - Check `refunds.*` permissions

21. **Reports**
    - Revenue by date range
    - Tickets by event
    - Export analytics
    - Check `reports.*` permissions

### Phase 5: Submissions & Jury (Astra Specific)

22. **Film Submissions**
    - List submissions with status filter
    - View submission details
    - Accept/Reject with notes
    - Check `submissions.*` permissions

23. **Jury Voting**
    - List submissions assigned to jury
    - Vote interface (scores 1-10)
    - Submit vote with comments
    - View aggregated scores (if permitted)
    - Check `jury.*` permissions

### Phase 6: User & Message Management

24. **Users**
    - List users with search
    - View user details + order history
    - Ban/unban user
    - Check `users.*` permissions

25. **Messages**
    - Inbox view
    - Mark read/unread
    - Reply (send email)
    - Delete
    - Check `messages.*` permissions

### Phase 7: Staff Management

26. **Staff List**
    - Tabs: Active, Pending, Suspended, Removed
    - Filter by role
    - Search by name/email
    - Check `staff.view` permission

27. **Add Staff**
    - Search existing users by email
    - Select role
    - Add notes
    - Check `staff.create` permission
    - super_admin can add any role
    - Others cannot add super_admin

28. **Edit Staff**
    - Change role
    - Update details
    - Check `staff.update` permission

29. **Remove/Suspend Staff**
    - Require reason
    - Soft delete (is_removed = true)
    - Check `staff.remove`, `staff.suspend` permissions

30. **Custom Permissions**
    - Grant extra permissions to specific staff
    - Revoke permissions (override role default)
    - Set expiry date for temporary access
    - Check `staff.manage_permissions` permission

31. **Activity Log**
    - View all staff actions
    - Filter by staff, action type, date
    - Check `activity.view_all` permission

### Phase 8: Settings

32. **Settings Page**
    - Group by category (general, booking, payment, etc.)
    - Edit values
    - Check `settings.view`, `settings.update` permissions

---

## 🔐 SECURITY RULES

1. **Every API route must:**
   - Verify user is logged in (getServerSession)
   - Check user is staff (is_staff function)
   - Check specific permission (has_permission function)
   - Log action to admin_staff_activity

2. **Use RLS:** The migration already has RLS policies

3. **Audit Trail:** Log all create/update/delete actions

---

## 📝 EXAMPLE API ROUTE PATTERN

```typescript
// app/api/admin/movies/route.ts
import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  const supabase = await createClient();
  
  // 1. Check auth
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  
  // 2. Check is staff
  const { data: staff } = await supabase
    .from('admin_staff')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .eq('is_removed', false)
    .single();
  
  if (!staff) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  
  // 3. Check permission
  const { data: hasPermission } = await supabase
    .rpc('has_permission', { check_user_id: user.id, permission_needed: 'movies.view' });
  
  if (!hasPermission) return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
  
  // 4. Get data
  const { data, error } = await supabase
    .from('movies')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  
  // 5. Log activity (optional for reads)
  
  return NextResponse.json({ data });
}
```

---

## 🎨 UI COMPONENTS TO USE

- `@/components/ui/button`
- `@/components/ui/card`
- `@/components/ui/table`
- `@/components/ui/input`
- `@/components/ui/select`
- `@/components/ui/dialog`
- `@/components/ui/tabs`
- `@/components/ui/badge`
- `@/components/ui/avatar`
- `@/components/ui/dropdown-menu`
- `@/components/ui/form`
- `@/components/ui/skeleton`

---

## ⚡ START WITH

1. First, run the SQL migration in Supabase
2. Create the foundation files (AdminGuard, useAdminAuth, AdminContext, layout)
3. Build the dashboard
4. Then content management
5. Then sales
6. Then staff management

---

## 📂 EXISTING PROJECT STRUCTURE

```
c:\Users\AFIFA\Downloads\JSquare\movie two\
├── app/
│   ├── admin/              # CREATE THIS
│   ├── api/
│   │   └── admin/          # CREATE THIS
│   ├── auth/
│   ├── awards/
│   ├── checkout/
│   ├── events/
│   ├── movies/
│   └── ...
├── src/
│   ├── components/
│   │   ├── admin/          # CREATE THIS
│   │   └── ui/             # Already exists (shadcn)
│   ├── contexts/
│   │   └── AuthContext.tsx # Already exists
│   ├── hooks/
│   │   ├── admin/          # CREATE THIS
│   │   └── useEvents.ts    # Already exists
│   ├── lib/
│   │   └── supabase.ts     # Already exists
│   └── types/
│       └── admin.ts        # Already created
└── supabase/
    └── migrations/
        └── 005_astra_admin_staff.sql  # Already created
```

---

## 🚀 GO!

Start building the admin panel. Follow the phases in order. Create production-quality code with:
- Error handling
- Loading states
- TypeScript types
- Responsive design
- Dark mode support

Begin with Phase 1: Foundation.
