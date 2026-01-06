-- =============================================
-- COMPLETE SETUP & DATA POPULATION SCRIPT
-- =============================================
-- Run this AFTER migration 010_admin_system_complete.sql
-- Populates all tables with test data for demo
-- =============================================

-- =============================================
-- SECTION 1: CREATE ADMIN USERS
-- =============================================
-- NOTE: Replace these UUIDs with actual auth.users IDs from your Supabase
-- Get them from: Go to Supabase Dashboard → Auth → Users → Copy the ID

-- Example: If you have 3 test users in auth.users, replace these:
-- 'super-admin-user-id'
-- 'content-team-user-id'
-- 'ticketing-team-user-id'

-- For demo, we'll use placeholder UUIDs - REPLACE THESE WITH REAL USER IDs

-- Super Admin
INSERT INTO admin_staff (user_id, name, email, role, status)
VALUES (
  'dffffbf9-b5be-48ce-a563-760bb552c7a6'::uuid,
  'Super Admin',
  'admin@astrafilmfare.com',
  'super_admin',
  'active'
)
ON CONFLICT (user_id) DO UPDATE SET status = 'active';

-- Event Manager
INSERT INTO admin_staff (user_id, name, email, role, status)
VALUES (
  'abe89a7a-c3dd-4af3-a625-4c38e94d4da7'::uuid,
  'Event Manager',
  'events@astrafilmfare.com',
  'event_manager',
  'active'
)
ON CONFLICT (user_id) DO UPDATE SET status = 'active';

-- Content Team
INSERT INTO admin_staff (user_id, name, email, role, status)
VALUES (
  '10c77596-489f-425b-9ea5-fec0de843e7d'::uuid,
  'Content Editor',
  'content@astrafilmfare.com',
  'content_team',
  'active'
)
ON CONFLICT (user_id) DO UPDATE SET status = 'active';

-- Ticketing Team
INSERT INTO admin_staff (user_id, name, email, role, status)
VALUES (
  'f35fda94-82e7-4a41-911e-19e4fa95aa3d'::uuid,
  'Ticketing Manager',
  'tickets@astrafilmfare.com',
  'ticketing_team',
  'active'
)
ON CONFLICT (user_id) DO UPDATE SET status = 'active';

-- =============================================
-- SECTION 2: POPULATE MOVIES
-- =============================================
INSERT INTO movies (slug, title, description, synopsis, image_url, status, release_date, director, genre, duration, is_active)
VALUES
  (
    'astra-2025',
    'Astra 2025 Highlights',
    'The most prestigious film awards ceremony',
    'Join us for the biggest celebration of cinema as we honor the best films and talent of the year.',
    'https://via.placeholder.com/500x750?text=Astra+2025',
    'now-showing',
    '2025-01-15',
    'Astra Team',
    'Documentary',
    '3h 30m',
    true
  ),
  (
    'indie-masterpiece',
    'The Indie Masterpiece',
    'A stunning independent film',
    'An extraordinary journey through the creative process of modern filmmaking.',
    'https://via.placeholder.com/500x750?text=Indie',
    'coming-soon',
    '2025-02-01',
    'Alex Kumar',
    'Drama',
    '2h 15m',
    true
  ),
  (
    'action-blockbuster',
    'Action Blockbuster 2025',
    'High-octane action adventure',
    'Experience the ultimate action-packed adventure of the year.',
    'https://via.placeholder.com/500x750?text=Action',
    'now-showing',
    '2024-12-20',
    'Raj Patil',
    'Action',
    '2h 45m',
    true
  )
ON CONFLICT (slug) DO NOTHING;

-- =============================================
-- SECTION 3: POPULATE EVENTS
-- =============================================
INSERT INTO events (slug, title, description, full_description, image_url, date, time, duration, venue, location, type, badge, is_active, has_tickets)
VALUES
  (
    'astra-awards-2025',
    'Astra Filmfare Awards 2025',
    'The biggest night in Indian cinema',
    'Join us for the most prestigious film awards ceremony celebrating excellence in filmmaking, performances, and technical achievements.',
    'https://via.placeholder.com/1200x600?text=Astra+Awards+2025',
    '2025-02-01',
    '19:00',
    '4h',
    'Mumbai Convention Center',
    'Mumbai, Maharashtra',
    'awards',
    'LIVE',
    true,
    true
  ),
  (
    'film-festival-2025',
    'Astra Film Festival 2025',
    'Celebrating independent cinema',
    'A platform for independent filmmakers to showcase their work and celebrate the art of cinema.',
    'https://via.placeholder.com/1200x600?text=Film+Festival',
    '2025-02-15',
    '10:00',
    '8h',
    'IMAX Theater',
    'New Delhi',
    'festival',
    'UPCOMING',
    true,
    true
  ),
  (
    'premiere-screening',
    'Astra Premiere Screening',
    'Exclusive premiere screening',
    'Be the first to watch the most awaited films of the year at our exclusive premiere screening event.',
    'https://via.placeholder.com/1200x600?text=Premiere',
    '2025-01-25',
    '18:00',
    '3h',
    'PVR Cinemas',
    'Bangalore',
    'premiere',
    'SOLD OUT',
    true,
    true
  )
ON CONFLICT (slug) DO NOTHING;

-- =============================================
-- SECTION 4: POPULATE TICKET CATEGORIES
-- =============================================
-- For Astra Awards Event
INSERT INTO ticket_categories (event_id, name, price, total_seats, available_seats, description, sort_order)
SELECT id, 'VIP Premium', 5000, 100, 100, 'Front row premium seating with meet & greet', 1
FROM events WHERE slug = 'astra-awards-2025'
ON CONFLICT DO NOTHING;

INSERT INTO ticket_categories (event_id, name, price, total_seats, available_seats, description, sort_order)
SELECT id, 'VIP', 3500, 200, 200, 'Premium seating with backstage access', 2
FROM events WHERE slug = 'astra-awards-2025'
ON CONFLICT DO NOTHING;

INSERT INTO ticket_categories (event_id, name, price, total_seats, available_seats, description, sort_order)
SELECT id, 'Standard', 1500, 500, 500, 'General admission seating', 3
FROM events WHERE slug = 'astra-awards-2025'
ON CONFLICT DO NOTHING;

-- For Film Festival Event
INSERT INTO ticket_categories (event_id, name, price, total_seats, available_seats, description, sort_order)
SELECT id, 'Day Pass', 500, 200, 200, 'Access to all screenings for one day', 1
FROM events WHERE slug = 'film-festival-2025'
ON CONFLICT DO NOTHING;

INSERT INTO ticket_categories (event_id, name, price, total_seats, available_seats, description, sort_order)
SELECT id, 'Festival Pass', 2000, 150, 150, 'Access to all 5 days of the festival', 2
FROM events WHERE slug = 'film-festival-2025'
ON CONFLICT DO NOTHING;

-- For Premiere Screening Event
INSERT INTO ticket_categories (event_id, name, price, total_seats, available_seats, description, sort_order)
SELECT id, 'Premium Seat', 800, 80, 80, 'Premium recliner seating', 1
FROM events WHERE slug = 'premiere-screening'
ON CONFLICT DO NOTHING;

INSERT INTO ticket_categories (event_id, name, price, total_seats, available_seats, description, sort_order)
SELECT id, 'Standard Seat', 500, 120, 120, 'Standard theater seating', 2
FROM events WHERE slug = 'premiere-screening'
ON CONFLICT DO NOTHING;

-- =============================================
-- SECTION 5: POPULATE NEWS
-- =============================================
INSERT INTO news (slug, title, description, content, image_url, is_active)
VALUES
  (
    'astra-2025-announcement',
    'Astra Awards 2025 Announced',
    'The dates and venue for Astra Filmfare Awards 2025 have been officially announced.',
    'The Astra Filmfare Awards ceremony will take place on February 1st, 2025 at the Mumbai Convention Center. This year promises to be the biggest celebration of Indian cinema with performances from leading actors and directors.',
    'https://via.placeholder.com/800x400?text=Astra+2025+Announcement',
    true
  ),
  (
    'nominees-announcement',
    'Nominees Announcement 2025',
    'The complete list of nominees for Astra Awards 2025 is here!',
    'We are excited to announce the nominees for the Astra Filmfare Awards 2025. This year features some outstanding performances and filmmaking across all categories.',
    'https://via.placeholder.com/800x400?text=Nominees+2025',
    true
  ),
  (
    'early-bird-tickets',
    'Early Bird Tickets Now Available',
    'Get exclusive early bird discounts on Astra Awards tickets',
    'Early bird tickets for the Astra Awards 2025 are now available at special discounted rates. Book now and save up to 30% on premium tickets.',
    'https://via.placeholder.com/800x400?text=Early+Bird+Tickets',
    true
  )
ON CONFLICT (slug) DO NOTHING;

-- =============================================
-- SECTION 6: POPULATE TEST ORDERS & TICKETS
-- =============================================
-- Get a test user UUID from auth.users or use placeholder
-- This creates sample orders for reporting/analytics

-- Sample Order 1
INSERT INTO orders (user_id, event_id, razorpay_order_id, amount, status, payment_method, created_at)
SELECT 
  'a53a6af9-c531-45af-8fee-5229db72e20c'::uuid,
  id,
  'order_' || floor(random()*1000000)::text,
  5000,
  'paid',
  'card',
  NOW() - INTERVAL '5 days'
FROM events WHERE slug = 'astra-awards-2025'
ON CONFLICT DO NOTHING;

-- Sample Order 2
INSERT INTO orders (user_id, event_id, razorpay_order_id, amount, status, payment_method, created_at)
SELECT 
  'cb51d5ef-640d-4154-985b-0ad71e2c3e16'::uuid,
  id,
  'order_' || floor(random()*1000000)::text,
  3500,
  'paid',
  'upi',
  NOW() - INTERVAL '3 days'
FROM events WHERE slug = 'astra-awards-2025'
ON CONFLICT DO NOTHING;

-- Sample Order 3 (Pending)
INSERT INTO orders (user_id, event_id, razorpay_order_id, amount, status, payment_method, created_at)
SELECT 
  'dffffbf9-b5be-48ce-a563-760bb552c7a6'::uuid,
  id,
  'order_' || floor(random()*1000000)::text,
  1500,
  'created',
  'card',
  NOW() - INTERVAL '1 day'
FROM events WHERE slug = 'astra-awards-2025'
ON CONFLICT DO NOTHING;

-- Create tickets for completed orders
WITH completed_orders AS (
  SELECT o.id, tc.id as category_id, e.id as event_id
  FROM orders o
  JOIN events e ON e.id = o.event_id::uuid
  JOIN ticket_categories tc ON tc.event_id = e.id
  WHERE o.status = 'paid'
  LIMIT 3
)
INSERT INTO tickets (
  user_id, 
  event_id, 
  category_id, 
  ticket_number, 
  quantity, 
  unit_price, 
  total_price, 
  status, 
  order_id, 
  payment_status
)
SELECT 
  'a53a6af9-c531-45af-8fee-5229db72e20c'::uuid,
  event_id,
  category_id,
  'AST-' || floor(random()*9000000 + 1000000)::text,
  1,
  5000,
  5000,
  'confirmed',
  id,
  'captured'
FROM completed_orders
ON CONFLICT (ticket_number) DO NOTHING;

-- =============================================
-- SECTION 7: POPULATE CONTACT MESSAGES
-- =============================================
INSERT INTO contact_messages (name, email, subject, message, is_read)
VALUES
  (
    'John Doe',
    'john@example.com',
    'Ticket Query',
    'I want to know more about the VIP package for the Astra Awards 2025.',
    false
  ),
  (
    'Sarah Singh',
    'sarah@example.com',
    'Event Sponsorship',
    'Our company is interested in sponsoring the Astra Film Festival.',
    false
  ),
  (
    'Raj Kumar',
    'raj@example.com',
    'General Inquiry',
    'When will next year''s awards ceremony be announced?',
    true
  )
ON CONFLICT DO NOTHING;

-- =============================================
-- SECTION 8: VERIFY SETUP
-- =============================================
-- Check what was created:

SELECT '=== ADMIN STAFF ===' as section;
SELECT user_id, name, email, role FROM admin_staff ORDER BY role;

SELECT '=== MOVIES ===' as section;
SELECT COUNT(*) as total_movies FROM movies WHERE is_active = true;

SELECT '=== EVENTS ===' as section;
SELECT COUNT(*) as total_events FROM events WHERE is_active = true;

SELECT '=== TICKETS ===' as section;
SELECT COUNT(*) as total_tickets FROM tickets;

SELECT '=== ORDERS ===' as section;
SELECT COUNT(*) as total_orders, status FROM orders GROUP BY status;

SELECT '=== CONTACT MESSAGES ===' as section;
SELECT COUNT(*) as total_messages FROM contact_messages;

-- =============================================
-- COMPLETION
-- =============================================
-- 
-- Setup Complete! You now have:
-- ✅ 4 Admin users with different roles
-- ✅ 3 Sample movies
-- ✅ 3 Sample events with ticket categories
-- ✅ 3 News articles
-- ✅ 3 Sample orders (2 paid, 1 pending)
-- ✅ 3 Sample tickets
-- ✅ 3 Contact messages
--
-- Test with these admin accounts:
-- - super_admin: dffffbf9-b5be-48ce-a563-760bb552c7a6
-- - event_manager: abe89a7a-c3dd-4af3-a625-4c38e94d4da7
-- - content_team: 10c77596-489f-425b-9ea5-fec0de843e7d
-- - ticketing_team: f35fda94-82e7-4a41-911e-19e4fa95aa3d
--
-- NOTE: Replace the placeholder UUIDs with real auth.users IDs!
-- =============================================
