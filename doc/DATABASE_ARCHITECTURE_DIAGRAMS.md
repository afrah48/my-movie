# Database Architecture Diagrams

## System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                         FRONTEND LAYER                               │
│  Admin Dashboard (React) - Movie Two Platform                        │
└──────────────────────────────────────────────────────────────────────┘
                                  ↓
┌──────────────────────────────────────────────────────────────────────┐
│                         API LAYER (Next.js)                          │
│  /api/admin/* (22+ routes with auth & permission checks)             │
│  ├─ /movies, /events, /news, /gallery                               │
│  ├─ /orders, /tickets, /refunds                                     │
│  ├─ /awards, /submissions                                           │
│  ├─ /jury/members, /jury/votes, /jury/stats                         │
│  ├─ /reports/sales, /reports/daily, /reports/events                 │
│  └─ /staff, /settings, /activity                                    │
└──────────────────────────────────────────────────────────────────────┘
                                  ↓
         ┌────────────────────────────────────────┐
         │  Authentication & Permission Checks    │
         ├────────────────────────────────────────┤
         │ • JWT Token (Supabase Auth)            │
         │ • has_permission() RPC function        │
         │ • Activity logging                     │
         └────────────────────────────────────────┘
                                  ↓
┌──────────────────────────────────────────────────────────────────────┐
│                      DATABASE LAYER (Supabase)                       │
│                                                                      │
│  Row Level Security (RLS) ↓                                          │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                     Public Tables                            │   │
│  │  ├─ movies (is_active=true)                                  │   │
│  │  ├─ events (is_active=true)                                  │   │
│  │  ├─ news (is_published=true)                                 │   │
│  │  ├─ gallery (is_published=true)                              │   │
│  │  └─ site_settings (all keys readable)                        │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │               User-Scoped Tables                             │   │
│  │  ├─ orders (owned by user)                                   │   │
│  │  ├─ tickets (owned by user)                                  │   │
│  │  ├─ refunds (tied to user's order)                           │   │
│  │  └─ contact_messages (created by user)                       │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │            Admin-Only Tables (RLS + RPC)                     │   │
│  │  ├─ admin_staff (team members)                               │   │
│  │  ├─ admin_permissions (role definitions)                     │   │
│  │  ├─ admin_staff_activity (audit log)                         │   │
│  │  └─ jury_members (assigned by admin)                         │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │              RPC Functions (10 total)                        │   │
│  │  ├─ has_permission() - Permission check (CRITICAL)           │   │
│  │  ├─ get_admin_stats() - Dashboard data                       │   │
│  │  ├─ log_admin_activity() - Audit trail                       │   │
│  │  ├─ get_sales_summary() - Revenue report                     │   │
│  │  ├─ get_event_attendance() - Event performance               │   │
│  │  └─ 5 more utility functions...                              │   │
│  └──────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow Diagrams

### 1. User Booking Flow
```
┌─────────────┐
│ User        │
└──────┬──────┘
       │
       ↓ Browse Events
┌──────────────────┐
│ events (public)  │
│ ticket_categories│
└──────────────────┘
       │
       ↓ Create Order
┌──────────────────┐
│ orders           │ ← Payment via Razorpay
│ order_items      │   (razorpay_payment_id, etc.)
└──────┬───────────┘
       │
       ↓ Generate Tickets
┌──────────────────────────────┐
│ tickets                       │
│ ├─ ticket_number (unique)    │
│ ├─ qr_code                   │
│ └─ trigger: decrement seats  │
└──────────────────────────────┘
       │
       ↓ [Optional] Request Refund
┌──────────────────┐
│ refunds          │
│ ├─ pending state │
│ └─ admin review  │
└──────────────────┘
```

### 2. Admin Content Management Flow
```
┌────────────────────┐
│ Admin User         │
│ (admin_staff)      │
└─────────┬──────────┘
          │
          ↓ Verify Permission
    ┌─────────────────┐
    │ has_permission()│ ← RPC function
    │ 'movies.create' │
    └────────┬────────┘
             │
    YES ↓    └─→ NO → 403 Forbidden
             │
      ┌──────↓───────────┐
      │ Perform Action   │
      │ (CREATE/UPDATE)  │
      └──────┬───────────┘
             │
      ┌──────↓────────────────┐
      │ movies (or other      │
      │  content table)       │
      │ + trigger: update_at  │
      └──────┬────────────────┘
             │
      ┌──────↓────────────────────────┐
      │ log_admin_activity()           │
      │ → admin_staff_activity        │
      │   (for audit trail)           │
      └────────────────────────────────┘
```

### 3. Permission System Flow
```
User Request to Admin Endpoint
         ↓
   Get JWT Token
   (auth.user_id)
         ↓
   Query admin_staff
   for role & status
         ↓
    ┌────────────────────┐
    │ has_permission()   │
    │ function called    │
    └─────────┬──────────┘
              │
    ┌─────────↓─────────┐
    │ Is super_admin?   │
    └─────────┬─────────┘
        YES ↓ └→ NO
        │       │
   ALLOW ↓       ↓ Check role
        │    Query admin_permissions
        │       │
        └→──┬───┘
            ↓
       Permission EXISTS?
            │
    YES ↓   └→ NO
    │       └→ DENY
   ALLOW    
```

### 4. Jury Voting Flow
```
┌────────────────────────┐
│ Film Submission        │
│ (pending review)       │
└────────────┬───────────┘
             │
      ┌──────↓──────────────┐
      │ film_submissions    │
      │ table (status field)│
      └──────┬──────────────┘
             │
      ┌──────↓──────────────┐
      │ Jury Members        │
      │ (assigned by        │
      │  category)          │
      └──────┬──────────────┘
             │
      ┌──────↓────────────────┐
      │ jury_members         │
      │ (user_id, category)  │
      └──────┬────────────────┘
             │
      ┌──────↓──────────────────┐
      │ Cast Votes (0-10)       │
      │ jury_votes table        │
      │ (jury_member_id,        │
      │  submission_id, score)  │
      └──────┬──────────────────┘
             │
      ┌──────↓────────────────────┐
      │ Views Calculate Stats     │
      │ film_submission_stats     │
      │ jury_voting_progress      │
      └──────┬────────────────────┘
             │
      ┌──────↓────────────────┐
      │ Update Submission     │
      │ Status → approved/    │
      │ rejected              │
      └───────────────────────┘
```

### 5. Sales Report Generation Flow
```
┌──────────────────────────┐
│ Admin Requests Report    │
│ with date range          │
└───────────┬──────────────┘
            │
     ┌──────↓────────────────────┐
     │ has_permission()          │
     │ 'reports.view'            │
     └───────┬────────────────────┘
             │
      ┌──────↓──────────────────┐
      │ get_sales_summary()      │
      │ RPC function             │
      └───────┬──────────────────┘
              │
      ┌───────↓────────────────────────┐
      │ Query JOINs:                   │
      │ orders × refunds               │
      │ WHERE date in range            │
      │                                │
      │ Calculates:                    │
      │ • total_orders                 │
      │ • total_revenue                │
      │ • completed vs failed          │
      │ • avg order value              │
      │ • total refunds                │
      └───────┬────────────────────────┘
              │
      ┌───────↓────────────────────────┐
      │ Return Results to Frontend      │
      │ Display in Dashboard            │
      └────────────────────────────────┘
```

---

## Table Relationship Map

```
auth.users
  │
  ├─── admin_staff (1:1 relationship for admins)
  │     │
  │     └─── admin_staff_activity (1:many - audit logs)
  │
  ├─── orders (1:many - user's purchases)
  │     ├─── order_items (1:many - line items)
  │     │     └─── ticket_categories (many:1)
  │     │           └─── events (many:1)
  │     │                 └─── ticket_categories (1:many)
  │     │                       └─── tickets (1:many)
  │     │
  │     └─── refunds (1:many - associated refunds)
  │
  ├─── tickets (1:many - tickets owned by user)
  │     └─── events (many:1 - event being attended)
  │           └─── gallery (1:many - event photos)
  │
  ├─── jury_members (1:many - jury assignments)
  │     └─── jury_votes (1:many - their votes)
  │           └─── film_submissions (many:1 - which film)
  │
  └─── contact_messages (1:many - their support tickets)

film_submissions
  │
  └─── jury_votes (1:many - votes on this film)
         └─── jury_members (many:1 - which juror)

events
  ├─── ticket_categories (1:many - seat types & prices)
  │     └─── tickets (1:many - actual sold tickets)
  │
  └─── gallery (1:many - event photos)

movies
  │
  └─── (no FK - independent content)

news
  │
  └─── (no FK - independent content)

site_settings
  │
  └─── (config key-value store)
```

---

## Permission Hierarchy

```
┌─────────────────────────────────────┐
│      SUPER ADMIN (root)             │
│  • All permissions granted          │
│  • Bypass all permission checks     │
│  • Full audit trail access          │
└─────────────────────────────────────┘
          ↓
┌────────────────────────────────────────────────────────┐
│                 ROLE-BASED PERMISSIONS                 │
├────────────────────────────────────────────────────────┤
│                                                        │
│  Event Manager          Content Team      Ticketing   │
│  ├─ events.* (full)   ├─ movies.*      ├─ tickets.*  │
│  ├─ gallery.read      ├─ news.*        ├─ orders.*   │
│  └─ reports.view      ├─ gallery.*     └─ refunds.*  │
│                       └─ awards.*                     │
│                                                        │
│  Jury                 Submission Team                  │
│  ├─ jury.read         ├─ submissions.*                │
│  ├─ jury.vote         ├─ films.review                │
│  └─ reports.view      └─ staff.read                   │
│                                                        │
└────────────────────────────────────────────────────────┘
          ↓
┌─────────────────────────────────────┐
│   PUBLIC USERS (no permissions)     │
│  • Read public content              │
│  • Create orders & contact messages │
│  • View own tickets/orders          │
└─────────────────────────────────────┘
```

---

## RLS Policy Enforcement

```
Request to Protected Endpoint
         ↓
┌────────────────────────────────┐
│ Check RLS Policies             │
│ (Database Level)               │
└────────┬──────────────────────┘
         │
    ┌────↓──────┐
    │ Allowed?  │
    └─┬──────┬──┘
    YES│      │NO
      │      └─→ 403 Forbidden
      │
      ↓
┌─────────────────────────────┐
│ Execute Query               │
│ (Only accessible rows)      │
└────────┬────────────────────┘
         │
         ↓
   ┌─────────────────┐
   │ Return Results  │
   │ (Filtered by    │
   │  RLS policies)  │
   └─────────────────┘
```

---

## Data Integrity Triggers

```
INSERT into tickets
  ↓
┌──────────────────────────────────────┐
│ Trigger: update_available_seats()    │
│                                      │
│ IF new.status = 'active' THEN       │
│   UPDATE ticket_categories          │
│   SET available_seats = available_  │
│       seats - 1                      │
│   WHERE id = new.ticket_category_id │
│ END IF                               │
└──────────────────────────────────────┘

UPDATE tickets SET status = 'refunded'
  ↓
┌────────────────────────────────────────┐
│ Trigger: restore_available_seats()     │
│                                        │
│ IF OLD.status = 'active' AND           │
│    NEW.status IN ('cancelled',         │
│                   'refunded')          │
│ THEN                                   │
│   UPDATE ticket_categories             │
│   SET available_seats = available_     │
│       seats + 1                        │
│   WHERE id = OLD.ticket_category_id    │
│ END IF                                 │
└────────────────────────────────────────┘

ANY UPDATE to content table
  ↓
┌──────────────────────────────────┐
│ Trigger: update_*_updated_at()   │
│                                  │
│ NEW.updated_at = NOW()           │
│ RETURN NEW                       │
└──────────────────────────────────┘
```

---

## Query Performance Paths

```
Popular Queries (all indexed):

1. GET /admin/movies
   movie[] ← INDEX(is_active)

2. GET /admin/orders?status=completed
   order[] ← INDEX(payment_status, created_at)

3. GET /admin/reports?event_id=X
   SELECT SUM(revenue) FROM tickets
   ← INDEX(event_id, status)

4. GET /admin/jury/votes
   jury_votes[] ← INDEX(jury_member_id, submission_id)

5. GET /admin/gallery?category=X&published=true
   gallery[] ← INDEX(category, is_published)

All major WHERE clauses are indexed for sub-ms query times.
```

---

## Migration Execution Timeline

```
t=0s   Run 006_content_management.sql
       └─ Creates: movies, events, news, gallery
       └─ Time: 2-3 seconds
       └─ Status: ✓ Complete

t=3s   Run 007_sales_tickets.sql
       └─ Creates: orders, tickets, refunds
       └─ Creates: order_items (with FKs)
       └─ Creates: ticket triggers
       └─ Time: 2-3 seconds
       └─ Status: ✓ Complete

t=6s   Run 008_submissions_jury.sql
       └─ Creates: film_submissions
       └─ Creates: jury_members, jury_votes
       └─ Creates: contact_messages
       └─ Creates: views & triggers
       └─ Time: 2-3 seconds
       └─ Status: ✓ Complete

t=9s   Run 009_admin_rpc_functions.sql
       └─ Creates: has_permission() [CRITICAL]
       └─ Creates: get_admin_stats()
       └─ Creates: 8 more RPC functions
       └─ Grants: execute permissions
       └─ Time: 2-3 seconds
       └─ Status: ✓ Complete

t=12s  All migrations complete
       Database ready for use
```

---

*Database Architecture - Complete and Ready for Deployment*
