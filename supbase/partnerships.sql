-- NXT partnership and sponsorship CRM
-- Run after platform-v2.sql. All application data access goes through the
-- server-side superadmin API; no public database policies are created.

CREATE TABLE IF NOT EXISTS public.partnership_enquiries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_type    text NOT NULL CHECK (enquiry_type IN ('collab', 'sponsor')),
  name            text NOT NULL,
  email           text,
  brand           text,
  interest        text,
  title           text,
  details         text NOT NULL,
  status          text NOT NULL DEFAULT 'new'
                  CHECK (status IN ('new', 'contacted', 'qualified', 'closed', 'declined')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_partnership_enquiries_status_created
  ON public.partnership_enquiries (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.partnership_contact_history (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id      uuid NOT NULL REFERENCES public.partnership_enquiries(id) ON DELETE CASCADE,
  actor_id        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  note            text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_partnership_history_enquiry_created
  ON public.partnership_contact_history (enquiry_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_partnership_enquiries_updated ON public.partnership_enquiries;
CREATE TRIGGER trg_partnership_enquiries_updated
  BEFORE UPDATE ON public.partnership_enquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.partnership_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partnership_contact_history ENABLE ROW LEVEL SECURITY;
