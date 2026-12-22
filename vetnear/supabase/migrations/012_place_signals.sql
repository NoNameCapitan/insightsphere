-- 1.67 · Visitor signals about a place "right now".
--
-- «Зараз не працює», «Не беруть пацієнтів», «Велика черга», «Підтверджую, що
-- працює». A signal is a visitor's word, not a verification: it is shown only
-- after a moderator approves it, only for 12 hours, and it never changes a
-- record's verification status (docs/PRODUCT_CHARTER_UK.md, AGENTS.md).

create table if not exists place_signals (
  id           text primary key,
  place_id     text not null check (char_length(place_id) between 1 and 120),
  kind         text not null check (kind in ('closed_now','not_admitting','long_queue','working')),
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at   timestamptz not null default now(),
  moderated_at timestamptz,
  moderated_by text check (moderated_by is null or char_length(moderated_by) <= 120)
);

create index if not exists place_signals_place_idx  on place_signals (place_id, status, created_at desc);
create index if not exists place_signals_status_idx on place_signals (status, created_at desc);

-- RLS on, zero policies: anon and authenticated roles get nothing; only the
-- server API (service role) reads and writes, so a visitor's IP or device
-- never reaches another visitor.
alter table place_signals enable row level security;
