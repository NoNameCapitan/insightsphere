-- VetNear migration 008 (v1.43): family access to a pet card + public QR passport.
-- Apply after 001–007. Idempotent.
--
-- Sharing
--   • The owner stays pets.owner_id; other people are rows in pet_members with
--     role 'editor' (family: edit data and records) or 'viewer' (read only).
--   • People join only through an invite: a single-use, 7-day link whose token
--     is stored as a SHA-256 hash, optionally bound to one e-mail address.
--   • Editors can update a card but never delete it, never change its owner or
--     id, never manage access or the public passport.
--
-- Passport
--   • A passport is a SNAPSHOT of fields the owner chose to publish, kept in its
--     own table. The public function reads only that snapshot and never touches
--     pets, so a chip number, vaccinations or an address cannot leak through it.
--   • A trigger keeps only allow-listed keys in the snapshot (fail closed).
--
-- All helper functions are plpgsql, SECURITY DEFINER with a fixed search_path.

-- ── Members ──────────────────────────────────────────────────────────────────
create table if not exists pet_members (
  owner_id  uuid not null,
  pet_id    text not null,
  user_id   uuid not null references auth.users (id) on delete cascade,
  role      text not null check (role in ('editor', 'viewer')),
  email     text check (email is null or char_length(email) <= 320),
  joined_at timestamptz not null default now(),
  primary key (owner_id, pet_id, user_id),
  foreign key (owner_id, pet_id) references pets (owner_id, id) on delete cascade on update cascade,
  check (user_id <> owner_id)
);
create index if not exists pet_members_user_idx on pet_members (user_id);

-- Membership checks bypass RLS on purpose: a policy on pet_members that read
-- pet_members would recurse. They only answer yes/no for the calling user.
create or replace function is_pet_member(p_owner uuid, p_pet text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (select 1 from pet_members m where m.owner_id = p_owner and m.pet_id = p_pet and m.user_id = auth.uid());
end $$;

create or replace function is_pet_editor(p_owner uuid, p_pet text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (select 1 from pet_members m where m.owner_id = p_owner and m.pet_id = p_pet and m.user_id = auth.uid() and m.role = 'editor');
end $$;

revoke all on function is_pet_member(uuid, text) from public, anon;
revoke all on function is_pet_editor(uuid, text) from public, anon;
grant execute on function is_pet_member(uuid, text) to authenticated;
grant execute on function is_pet_editor(uuid, text) to authenticated;

alter table pet_members enable row level security;
revoke all on table pet_members from public, anon;
grant select, update, delete on table pet_members to authenticated;

drop policy if exists pet_members_select on pet_members;
drop policy if exists pet_members_update_owner on pet_members;
drop policy if exists pet_members_delete on pet_members;
-- The owner and every member see who shares the card.
create policy pet_members_select on pet_members for select to authenticated
  using (owner_id = (select auth.uid()) or is_pet_member(owner_id, pet_id));
-- Only the owner changes roles.
create policy pet_members_update_owner on pet_members for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
-- The owner removes anyone; a member can leave.
create policy pet_members_delete on pet_members for delete to authenticated
  using (owner_id = (select auth.uid()) or user_id = (select auth.uid()));

-- Role changes may touch only the role.
create or replace function pet_members_guard() returns trigger
language plpgsql as $$
begin
  if new.owner_id <> old.owner_id or new.pet_id <> old.pet_id or new.user_id <> old.user_id then
    raise exception 'membership keys are immutable' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists pet_members_guard on pet_members;
create trigger pet_members_guard before update on pet_members
  for each row execute function pet_members_guard();

-- ── Pets: members can read, editors can update, only the owner deletes ──────
drop policy if exists pets_select_own on pets;
drop policy if exists pets_update_own on pets;
drop policy if exists pets_select_shared on pets;
drop policy if exists pets_update_shared on pets;
create policy pets_select_shared on pets for select to authenticated
  using (owner_id = (select auth.uid()) or is_pet_member(owner_id, id));
create policy pets_update_shared on pets for update to authenticated
  using (owner_id = (select auth.uid()) or is_pet_editor(owner_id, id))
  with check (owner_id = (select auth.uid()) or is_pet_editor(owner_id, id));

-- An editor must never move a card to themselves (or anyone): keys are fixed.
create or replace function pets_immutable_keys() returns trigger
language plpgsql as $$
begin
  if new.owner_id <> old.owner_id or new.id <> old.id then
    raise exception 'pet owner and id are immutable' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists pets_keys on pets;
create trigger pets_keys before update on pets
  for each row execute function pets_immutable_keys();

-- ── Invites ──────────────────────────────────────────────────────────────────
create table if not exists pet_invites (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid(),
  pet_id      text not null,
  token_hash  text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  role        text not null check (role in ('editor', 'viewer')),
  email       text check (email is null or (char_length(email) <= 320 and email = lower(email))),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days',
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  revoked_at  timestamptz,
  foreign key (owner_id, pet_id) references pets (owner_id, id) on delete cascade on update cascade,
  check (expires_at <= created_at + interval '30 days')
);
create index if not exists pet_invites_pet_idx on pet_invites (owner_id, pet_id, created_at desc);

alter table pet_invites enable row level security;
revoke all on table pet_invites from public, anon;
grant select, insert, update, delete on table pet_invites to authenticated;

drop policy if exists pet_invites_owner on pet_invites;
create policy pet_invites_owner on pet_invites for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- A handful of open invites per card is plenty; it also bounds abuse.
create or replace function pet_invites_limit() returns trigger
language plpgsql as $$
begin
  if (select count(*) from pet_invites
      where owner_id = new.owner_id and pet_id = new.pet_id
        and accepted_at is null and revoked_at is null and expires_at > now()) >= 10 then
    raise exception 'invite limit reached' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists pet_invites_limit on pet_invites;
create trigger pet_invites_limit before insert on pet_invites
  for each row execute function pet_invites_limit();

-- What the invited person sees before accepting: the pet, the role, the state.
-- Never the owner's or the bound e-mail address.
create or replace function pet_invite_preview(p_token_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  inv pet_invites;
  pet_name text;
  pet_species text;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  select * into inv from pet_invites where token_hash = p_token_hash;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  select name, species into pet_name, pet_species from pets where owner_id = inv.owner_id and id = inv.pet_id;
  return jsonb_build_object(
    'ok', true,
    'petName', pet_name,
    'species', pet_species,
    'role', inv.role,
    'emailBound', inv.email is not null,
    'status', case
      when inv.revoked_at is not null then 'revoked'
      when inv.accepted_at is not null then case when inv.accepted_by = auth.uid() then 'accepted' else 'used' end
      when inv.expires_at < now() then 'expired'
      when inv.owner_id = auth.uid() then 'own'
      else 'open' end
  );
end $$;

create or replace function accept_pet_invite(p_token_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  inv pet_invites;
  uid uuid := auth.uid();
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  select * into inv from pet_invites where token_hash = p_token_hash for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if inv.revoked_at is not null then return jsonb_build_object('ok', false, 'error', 'revoked'); end if;
  if inv.accepted_at is not null then
    if inv.accepted_by = uid then
      return jsonb_build_object('ok', true, 'ownerId', inv.owner_id, 'petId', inv.pet_id, 'role', inv.role, 'already', true);
    end if;
    return jsonb_build_object('ok', false, 'error', 'used');
  end if;
  if inv.expires_at < now() then return jsonb_build_object('ok', false, 'error', 'expired'); end if;
  if inv.owner_id = uid then return jsonb_build_object('ok', false, 'error', 'own'); end if;
  if inv.email is not null and inv.email <> mail then return jsonb_build_object('ok', false, 'error', 'email_mismatch'); end if;
  if (select count(*) from pet_members where owner_id = inv.owner_id and pet_id = inv.pet_id) >= 10 then
    return jsonb_build_object('ok', false, 'error', 'member_limit');
  end if;
  insert into pet_members (owner_id, pet_id, user_id, role, email)
    values (inv.owner_id, inv.pet_id, uid, inv.role, nullif(mail, ''))
    on conflict (owner_id, pet_id, user_id) do update set role = excluded.role;
  update pet_invites set accepted_by = uid, accepted_at = now() where id = inv.id;
  return jsonb_build_object('ok', true, 'ownerId', inv.owner_id, 'petId', inv.pet_id, 'role', inv.role, 'already', false);
end $$;

-- Who has access: the owner's address and every member, for the owner and members only.
create or replace function pet_access(p_owner uuid, p_pet text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or not (uid = p_owner or is_pet_member(p_owner, p_pet)) then return null; end if;
  if not exists (select 1 from pets where owner_id = p_owner and id = p_pet) then return null; end if;
  return jsonb_build_object(
    'owner', jsonb_build_object('userId', p_owner, 'email', (select email from auth.users where id = p_owner)),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('userId', m.user_id, 'email', m.email, 'role', m.role, 'joinedAt', m.joined_at) order by m.joined_at)
      from pet_members m where m.owner_id = p_owner and m.pet_id = p_pet), '[]'::jsonb),
    'you', case when uid = p_owner then 'owner' else (select role from pet_members where owner_id = p_owner and pet_id = p_pet and user_id = uid) end
  );
end $$;

revoke all on function pet_invite_preview(text) from public, anon;
revoke all on function accept_pet_invite(text) from public, anon;
revoke all on function pet_access(uuid, text) from public, anon;
grant execute on function pet_invite_preview(text) to authenticated;
grant execute on function accept_pet_invite(text) to authenticated;
grant execute on function pet_access(uuid, text) to authenticated;

-- ── Public passport ─────────────────────────────────────────────────────────
create table if not exists pet_passports (
  owner_id   uuid not null default auth.uid(),
  pet_id     text not null,
  slug       text not null unique check (slug ~ '^[a-z0-9]{16}$'),
  enabled    boolean not null default false,
  snapshot   jsonb not null default '{}'::jsonb check (jsonb_typeof(snapshot) = 'object' and pg_column_size(snapshot) <= 200000),
  -- The owner's choices (which fields, contact, message). Never public; the
  -- snapshot is rebuilt from the card and these settings on the server.
  settings   jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 8000),
  updated_at timestamptz not null default now(),
  primary key (owner_id, pet_id),
  foreign key (owner_id, pet_id) references pets (owner_id, id) on delete cascade on update cascade
);

alter table pet_passports add column if not exists settings jsonb not null default '{}'::jsonb;

alter table pet_passports enable row level security;
revoke all on table pet_passports from public, anon;
grant select, insert, update, delete on table pet_passports to authenticated;

drop policy if exists pet_passports_owner on pet_passports;
create policy pet_passports_owner on pet_passports for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Fail closed: whatever the application sends, only these keys are stored.
create or replace function pet_passports_allowlist() returns trigger
language plpgsql as $$
begin
  new.snapshot := coalesce((
    select jsonb_object_agg(key, value) from jsonb_each(new.snapshot)
    where key in ('name', 'species', 'breed', 'photo', 'chipped', 'marks', 'phone', 'telegram', 'message')
  ), '{}'::jsonb);
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists pet_passports_allowlist on pet_passports;
create trigger pet_passports_allowlist before insert or update on pet_passports
  for each row execute function pet_passports_allowlist();

-- The only door for strangers: an enabled passport by its slug, snapshot only.
create or replace function public_passport(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
begin
  if p_slug !~ '^[a-z0-9]{16}$' then return null; end if;
  select jsonb_build_object('snapshot', snapshot, 'updatedAt', updated_at) into result
    from pet_passports where slug = p_slug and enabled;
  return result;
end $$;
revoke all on function public_passport(text) from public;
grant execute on function public_passport(text) to anon, authenticated;
