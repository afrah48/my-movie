# 🎬 Astra Filmfare Awards - Admin Panel Plan

> **Version**: 3.0 (Team-Based)  
> **Date**: January 3, 2026  
> **Project**: Astra Filmfare Awards Admin Panel

---

## 🎯 Overview

Admin panel for **Astra Filmfare Awards** with team-based staff management.

---

## 👥 Teams & Roles

```
┌─────────────────────────────────────────────────────────────────────┐
│  ROLE              │  ACCESS                                        │
├─────────────────────────────────────────────────────────────────────┤
│  🔴 super_admin    │  Everything + manage staff + settings          │
│     (Owner)        │  Can add/remove any team member                │
├─────────────────────────────────────────────────────────────────────┤
│  🟠 event_manager  │  Events, media, news, awards                   │
│                    │  View sales (no refunds)                       │
├─────────────────────────────────────────────────────────────────────┤
│  🟡 content_team   │  Upload trailers, create news                  │
│                    │  Manage gallery (no delete)                    │
├─────────────────────────────────────────────────────────────────────┤
│  🟢 ticketing_team │  Tickets, orders, refunds                      │
│                    │  Sales reports, verify tickets                 │
├─────────────────────────────────────────────────────────────────────┤
│  🔵 jury           │  View film submissions                         │
│                    │  Vote and score films                          │
├─────────────────────────────────────────────────────────────────────┤
│  🟣 submission_team│  Review film submissions                       │
│                    │  Accept/reject entries                         │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 📊 Permission Matrix

| Permission | super_admin | event_manager | content_team | ticketing_team | jury | submission_team |
|------------|:-----------:|:-------------:|:------------:|:--------------:|:----:|:---------------:|
| **Dashboard** | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| **Movies/Trailers** |
| └ View | ✔ | ✔ | ✔ | - | - | - |
| └ Create/Edit | ✔ | ✔ | ✔ | - | - | - |
| └ Delete | ✔ | - | - | - | - | - |
| **Events** |
| └ View | ✔ | ✔ | - | - | - | - |
| └ Create/Edit | ✔ | ✔ | - | - | - | - |
| └ Manage Tickets | ✔ | ✔ | - | - | - | - |
| └ Delete | ✔ | ✔ | - | - | - | - |
| **News** |
| └ View | ✔ | ✔ | ✔ | - | - | - |
| └ Create/Edit | ✔ | ✔ | ✔ | - | - | - |
| └ Delete | ✔ | ✔ | - | - | - | - |
| **Awards** |
| └ View | ✔ | ✔ | ✔ | - | - | - |
| └ Create/Edit | ✔ | ✔ | - | - | - | - |
| **Gallery** |
| └ View | ✔ | ✔ | ✔ | - | - | - |
| └ Upload | ✔ | ✔ | ✔ | - | - | - |
| └ Delete | ✔ | ✔ | - | - | - | - |
| **Tickets** |
| └ View | ✔ | ✔ | - | ✔ | - | - |
| └ Cancel | ✔ | - | - | ✔ | - | - |
| └ Verify (scan) | ✔ | - | - | ✔ | - | - |
| └ Export | ✔ | - | - | ✔ | - | - |
| **Orders** |
| └ View | ✔ | ✔ | - | ✔ | - | - |
| └ Export | ✔ | - | - | ✔ | - | - |
| **Refunds** |
| └ View | ✔ | - | - | ✔ | - | - |
| └ Process/Reject | ✔ | - | - | ✔ | - | - |
| **Reports** |
| └ View | ✔ | ✔ | - | ✔ | - | - |
| └ Export | ✔ | - | - | ✔ | - | - |
| **Users** |
| └ View | ✔ | - | - | ✔ | - | - |
| └ Ban | ✔ | - | - | - | - | - |
| **Messages** |
| └ View | ✔ | ✔ | - | - | - | ✔ |
| └ Reply | ✔ | ✔ | - | - | - | ✔ |
| **Submissions** |
| └ View | ✔ | - | - | - | ✔ | ✔ |
| └ Review | ✔ | - | - | - | - | ✔ |
| └ Export | ✔ | - | - | - | - | ✔ |
| **Jury Voting** |
| └ View | ✔ | - | - | - | ✔ | - |
| └ Vote | ✔ | - | - | - | ✔ | - |
| **Staff** |
| └ View | ✔ | - | - | - | - | - |
| └ Add/Remove | ✔ | - | - | - | - | - |
| **Settings** | ✔ | - | - | - | - | - |
| **Activity Logs** | ✔ | - | - | - | - | - |

---

## 🔄 Staff Management Flow

```
Afifa (super_admin)
│
├── Adds Liya as event_manager
│   └── Liya can: Create events, manage media
│
├── Adds Rahul as ticketing_team  
│   └── Rahul can: View tickets, process refunds
│
├── Adds Afra as content_team
│   └── Afra can: Upload trailers, create news
│
├── Adds Jury Members as jury
│   └── They can: View submissions, vote
│
└── Custom Permission Example:
    └── Give Liya extra "tickets.view" 
        (she can now also see tickets)
```

---

## 📁 Database Tables

```sql
admin_staff              -- Staff members
admin_permissions        -- All available permissions (50+)
admin_role_permissions   -- Default permissions per role
admin_staff_permissions  -- Custom per-person overrides
admin_staff_activity     -- Who did what when
admin_staff_sessions     -- Login tracking
admin_notifications      -- Alerts
admin_settings           -- Site config

-- Astra specific:
award_submissions        -- Film entries
jury_votes              -- Voting scores
```

---

## 📂 Files to Create

### Pages (app/admin/)
```
app/admin/
├── layout.tsx              # Admin shell
├── page.tsx                # Dashboard
├── movies/                 # Trailers management
├── events/                 # Events + ticket types
├── news/                   # News articles
├── awards/                 # Awards management
├── gallery/                # Media gallery
├── tickets/                # Ticket sales
├── orders/                 # Orders
├── refunds/                # Refunds
├── reports/                # Analytics
├── users/                  # User management
├── messages/               # Contact messages
├── submissions/            # Film submissions (NEW)
├── jury/                   # Jury voting (NEW)
├── staff/                  # Staff management
├── activity/               # Activity logs
└── settings/               # Site settings
```

### API Routes (app/api/admin/)
```
app/api/admin/
├── stats/                  # Dashboard stats
├── movies/                 # Movie CRUD
├── events/                 # Event CRUD
├── news/                   # News CRUD
├── awards/                 # Awards CRUD
├── tickets/                # Tickets
├── orders/                 # Orders
├── refunds/                # Refunds
├── users/                  # Users
├── messages/               # Messages
├── submissions/            # Submissions (NEW)
├── jury/                   # Voting (NEW)
├── staff/                  # Staff management
└── settings/               # Settings
```

### Components (src/components/admin/)
```
src/components/admin/
├── AdminGuard.tsx          # Auth check
├── AdminSidebar.tsx        # Navigation
├── AdminHeader.tsx         # Header
├── PermissionGate.tsx      # Show/hide by permission
├── dashboard/              # Dashboard widgets
├── forms/                  # Forms for each entity
├── tables/                 # Data tables
└── staff/                  # Staff components
```

### Hooks (src/hooks/admin/)
```
src/hooks/admin/
├── useAdminAuth.ts         # Get current staff
├── usePermissions.ts       # Check permissions
├── useAdminStaff.ts        # Staff CRUD
├── useAdminMovies.ts       # Movies CRUD
├── useSubmissions.ts       # Submissions (NEW)
├── useJuryVoting.ts        # Voting (NEW)
└── ...
```

---

## 🚀 Implementation Order

### Phase 1: Foundation (3-4 days)
1. ✅ Migration file (005_astra_admin_staff.sql)
2. ✅ Types file (src/types/admin.ts)
3. ⏳ AdminGuard component
4. ⏳ Admin layout + sidebar
5. ⏳ useAdminAuth hook
6. ⏳ usePermissions hook

### Phase 2: Dashboard (2 days)
7. Dashboard page
8. Stats API
9. Dashboard widgets

### Phase 3: Content (5-6 days)
10. Movies CRUD
11. Events + Ticket categories
12. News CRUD
13. Awards CRUD
14. Gallery

### Phase 4: Sales (3-4 days)
15. Tickets (view, cancel, verify)
16. Orders (view, export)
17. Refunds (process, reject)
18. Reports

### Phase 5: Submissions (3 days) ⭐ NEW
19. Submissions list + review
20. Jury voting interface
21. Results dashboard

### Phase 6: Staff & Settings (2-3 days)
22. Staff management UI
23. Custom permissions editor
24. Activity logs
25. Settings

**Total: ~18-22 days**

---

## 🔧 Setup

```bash
# 1. Run migration in Supabase SQL Editor
# Paste contents of: supabase/migrations/005_astra_admin_staff.sql

# 2. Add yourself as super_admin
INSERT INTO admin_staff (user_id, role, status, added_by, added_notes)
SELECT id, 'super_admin', 'active', id, 'Owner - Afifa'
FROM auth.users WHERE email = 'your-email@example.com';

# 3. Verify
SELECT s.role, u.email 
FROM admin_staff s 
JOIN auth.users u ON s.user_id = u.id;
```

---

## ✅ Done!

Files created:
- `supabase/migrations/005_astra_admin_staff.sql` - Database schema
- `src/types/admin.ts` - TypeScript types
- `doc/ASTRA_ADMIN_PLAN.md` - This document

Ready to implement! 🎬
