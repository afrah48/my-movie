-- RUN THIS FIRST to get your actual auth.users IDs
-- Execute in Supabase SQL Editor

SELECT id, email, created_at 
FROM auth.users 
ORDER BY created_at DESC 
LIMIT 10;

-- You'll see output like:
-- id                                   | email              | created_at
-- xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx | user1@example.com  | 2024-01-15
-- xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx | user2@example.com  | 2024-01-10

-- Copy the IDs (4 of them) and replace in the setup script:
-- Replace these in 011_complete_setup_and_data.sql:
-- '00000000-0000-0000-0000-000000000001' → your actual ID
-- '00000000-0000-0000-0000-000000000002' → your actual ID
-- '00000000-0000-0000-0000-000000000003' → your actual ID
-- '00000000-0000-0000-0000-000000000004' → your actual ID
