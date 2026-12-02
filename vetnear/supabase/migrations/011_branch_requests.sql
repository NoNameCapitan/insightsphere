-- A claim is a private request for a human review, never an ownership grant.
-- Seed branches do not have a published_places row, so IDs are validated
-- against the merged public directory by the server at intake.
alter table partner_interest add column if not exists place_id text;
alter table partner_interest drop constraint if exists partner_interest_plan_check;
alter table partner_interest add constraint partner_interest_plan_check check (
  plan in ('verified','promoted','network') or (plan = 'free' and place_id is not null)
);
