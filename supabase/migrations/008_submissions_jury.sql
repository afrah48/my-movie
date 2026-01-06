-- =============================================
-- Migration 008: Film Submissions & Jury System
-- =============================================
-- Purpose: Film submissions, jury members, voting system
-- Date: January 4, 2026
-- Features: Film submission workflow, jury voting
-- =============================================

-- =============================================
-- 1. FILM SUBMISSIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS film_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  director_name TEXT NOT NULL,
  director_email TEXT NOT NULL,
  director_phone TEXT,
  category TEXT NOT NULL,
  duration_minutes INTEGER,
  language TEXT,
  release_year INTEGER,
  production_country TEXT,
  synopsys TEXT,
  video_url TEXT,
  poster_url TEXT,
  submission_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
  review_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_film_submissions_status ON film_submissions(status);
CREATE INDEX IF NOT EXISTS idx_film_submissions_category ON film_submissions(category);
CREATE INDEX IF NOT EXISTS idx_film_submissions_director_email ON film_submissions(director_email);
CREATE INDEX IF NOT EXISTS idx_film_submissions_created_at ON film_submissions(created_at DESC);

-- =============================================
-- 2. JURY MEMBERS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS jury_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  category TEXT NOT NULL,
  expertise TEXT,
  is_active BOOLEAN DEFAULT true,
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jury_members_user_id ON jury_members(user_id);
CREATE INDEX IF NOT EXISTS idx_jury_members_category ON jury_members(category);
CREATE INDEX IF NOT EXISTS idx_jury_members_is_active ON jury_members(is_active);
CREATE UNIQUE INDEX IF NOT EXISTS idx_jury_members_user_category ON jury_members(user_id, category);

-- =============================================
-- 3. JURY VOTES TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS jury_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jury_member_id UUID NOT NULL REFERENCES jury_members(id) ON DELETE CASCADE,
  submission_id UUID NOT NULL REFERENCES film_submissions(id) ON DELETE CASCADE,
  score DECIMAL(3, 1) NOT NULL CHECK (score >= 0 AND score <= 10),
  comments TEXT,
  voted_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_jury_vote UNIQUE (jury_member_id, submission_id)
);

CREATE INDEX IF NOT EXISTS idx_jury_votes_jury_member_id ON jury_votes(jury_member_id);
CREATE INDEX IF NOT EXISTS idx_jury_votes_submission_id ON jury_votes(submission_id);
CREATE INDEX IF NOT EXISTS idx_jury_votes_score ON jury_votes(score DESC);

-- =============================================
-- 4. CONTACT MESSAGES TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'read', 'in_progress', 'resolved', 'spam')),
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  response_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON contact_messages(status);
CREATE INDEX IF NOT EXISTS idx_contact_messages_email ON contact_messages(email);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON contact_messages(created_at DESC);

-- =============================================
-- UPDATED_AT TRIGGERS
-- =============================================

CREATE OR REPLACE FUNCTION update_film_submissions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_film_submissions_updated_at ON film_submissions;
CREATE TRIGGER trigger_film_submissions_updated_at
  BEFORE UPDATE ON film_submissions
  FOR EACH ROW EXECUTE FUNCTION update_film_submissions_updated_at();

CREATE OR REPLACE FUNCTION update_jury_members_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_jury_members_updated_at ON jury_members;
CREATE TRIGGER trigger_jury_members_updated_at
  BEFORE UPDATE ON jury_members
  FOR EACH ROW EXECUTE FUNCTION update_jury_members_updated_at();

CREATE OR REPLACE FUNCTION update_jury_votes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_jury_votes_updated_at ON jury_votes;
CREATE TRIGGER trigger_jury_votes_updated_at
  BEFORE UPDATE ON jury_votes
  FOR EACH ROW EXECUTE FUNCTION update_jury_votes_updated_at();

CREATE OR REPLACE FUNCTION update_contact_messages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_contact_messages_updated_at ON contact_messages;
CREATE TRIGGER trigger_contact_messages_updated_at
  BEFORE UPDATE ON contact_messages
  FOR EACH ROW EXECUTE FUNCTION update_contact_messages_updated_at();

-- =============================================
-- COMPUTED VIEWS FOR STATS
-- =============================================

-- Film statistics for jury dashboard
CREATE OR REPLACE VIEW film_submission_stats AS
SELECT
  fs.category,
  COUNT(*) as total_submissions,
  COUNT(CASE WHEN fs.status = 'pending' THEN 1 END) as pending_count,
  COUNT(CASE WHEN fs.status = 'under_review' THEN 1 END) as under_review_count,
  COUNT(CASE WHEN fs.status = 'approved' THEN 1 END) as approved_count,
  COUNT(CASE WHEN fs.status = 'rejected' THEN 1 END) as rejected_count,
  ROUND(AVG(COALESCE(jv.score, 0))::numeric, 2) as avg_score
FROM film_submissions fs
LEFT JOIN jury_votes jv ON fs.id = jv.submission_id
GROUP BY fs.category;

-- Jury voting progress
CREATE OR REPLACE VIEW jury_voting_progress AS
SELECT
  jm.category,
  COUNT(DISTINCT jm.id) as total_jury_members,
  COUNT(DISTINCT jv.jury_member_id) as jurors_who_voted,
  COUNT(DISTINCT fs.id) as films_in_category,
  COUNT(jv.id) as total_votes_cast,
  ROUND((COUNT(DISTINCT jv.jury_member_id)::numeric / COUNT(DISTINCT jm.id) * 100), 2) as voting_completion_percentage
FROM jury_members jm
LEFT JOIN jury_votes jv ON jm.id = jv.jury_member_id
LEFT JOIN film_submissions fs ON fs.category = jm.category
WHERE jm.is_active = true
GROUP BY jm.category;

-- =============================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================

ALTER TABLE film_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE jury_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE jury_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

-- Anyone can view approved submissions
CREATE POLICY IF NOT EXISTS "Approved submissions are viewable by everyone"
  ON film_submissions FOR SELECT
  USING (status = 'approved');

-- Jury members can view submissions in their category for voting
CREATE POLICY IF NOT EXISTS "Jury can view submissions in their category"
  ON film_submissions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM jury_members
    WHERE jury_members.user_id = auth.uid()
    AND jury_members.category = film_submissions.category
    AND jury_members.is_active = true
  ));

-- Jury members can create their own votes
CREATE POLICY IF NOT EXISTS "Jury members can vote"
  ON jury_votes FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM jury_members
    WHERE jury_members.id = jury_votes.jury_member_id
    AND jury_members.user_id = auth.uid()
  ));

-- Jury members can view their own votes
CREATE POLICY IF NOT EXISTS "Jury members can view their votes"
  ON jury_votes FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM jury_members
    WHERE jury_members.id = jury_votes.jury_member_id
    AND jury_members.user_id = auth.uid()
  ));

-- Public can create contact messages
CREATE POLICY IF NOT EXISTS "Anyone can create contact messages"
  ON contact_messages FOR INSERT
  WITH CHECK (true);

-- Users can view their own contact messages
CREATE POLICY IF NOT EXISTS "Users can view their contact messages"
  ON contact_messages FOR SELECT
  USING (email = current_user_email() OR auth.uid() IS NULL);

-- Authenticated users can manage jury members (permission check in API)
CREATE POLICY IF NOT EXISTS "Admins can manage jury members"
  ON jury_members FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Authenticated users can manage submissions (permission check in API)
CREATE POLICY IF NOT EXISTS "Admins can manage submissions"
  ON film_submissions FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
