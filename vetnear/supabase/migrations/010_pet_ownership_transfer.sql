-- VetNear 1.44 — handing a pet card over to a family member.
--
-- The owner offers the card to one of its members; nothing changes until that
-- member accepts. On acceptance, in one transaction:
--   * the member becomes the owner (members, invites and the passport follow
--     the card through ON UPDATE CASCADE);
--   * the former owner stays on as a family member (editor) and may leave;
--   * open invitation links made by the former owner are revoked;
--   * the public passport is switched off and the former owner's phone and
--     Telegram are erased — the new owner reviews it and switches it back on.
-- Fail closed: owner_id still cannot be changed by anyone else, and an offer
-- can only name a current member (it disappears with the membership).

create table if not exists pet_transfers (
  owner_id   uuid not null default auth.uid(),
  pet_id     text not null,
  to_user    uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  primary key (owner_id, pet_id),
  foreign key (owner_id, pet_id, to_user) references pet_members (owner_id, pet_id, user_id) on delete cascade on update cascade,
  check (expires_at <= created_at + interval '30 days')
);
create index if not exists pet_transfers_to_idx on pet_transfers (to_user);

alter table pet_transfers enable row level security;
revoke all on table pet_transfers from public, anon;
grant select, insert, delete on table pet_transfers to authenticated;

drop policy if exists pet_transfers_select on pet_transfers;
drop policy if exists pet_transfers_insert on pet_transfers;
drop policy if exists pet_transfers_delete on pet_transfers;
-- Seen by the owner and by the member it is offered to; nobody else.
create policy pet_transfers_select on pet_transfers for select to authenticated
  using (owner_id = (select auth.uid()) or to_user = (select auth.uid()));
-- Only the owner offers (the foreign key makes sure the recipient is a member).
create policy pet_transfers_insert on pet_transfers for insert to authenticated
  with check (owner_id = (select auth.uid()));
-- The owner cancels; the recipient declines.
create policy pet_transfers_delete on pet_transfers for delete to authenticated
  using (owner_id = (select auth.uid()) or to_user = (select auth.uid()));

-- ── Keys stay immutable — except inside accept_pet_transfer() ───────────────
-- The function marks its own transaction; a signed-in user's statement runs as
-- "authenticated" and is refused whatever settings it carries.
create or replace function pet_transfer_in_progress() returns boolean
language sql stable set search_path = public as $$
  select coalesce(current_setting('vetnear.pet_transfer', true), '') = 'on'
     and current_user not in ('authenticated', 'anon')
$$;

create or replace function pets_immutable_keys() returns trigger
language plpgsql as $$
begin
  if new.id <> old.id or (new.owner_id <> old.owner_id and not pet_transfer_in_progress()) then
    raise exception 'pet owner and id are immutable' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create or replace function pet_members_guard() returns trigger
language plpgsql as $$
begin
  if new.pet_id <> old.pet_id or new.user_id <> old.user_id
     or (new.owner_id <> old.owner_id and not pet_transfer_in_progress()) then
    raise exception 'membership keys are immutable' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create or replace function accept_pet_transfer(p_owner uuid, p_pet text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t pet_transfers;
  uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  select * into t from pet_transfers where owner_id = p_owner and pet_id = p_pet for update;
  if not found or t.to_user <> uid then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if t.expires_at < now() then return jsonb_build_object('ok', false, 'error', 'expired'); end if;
  if exists (select 1 from pets where owner_id = uid and id = p_pet) then
    return jsonb_build_object('ok', false, 'error', 'id_clash');
  end if;
  if (select count(*) from pets where owner_id = uid) >= 20 then
    return jsonb_build_object('ok', false, 'error', 'pet_limit');
  end if;

  perform set_config('vetnear.pet_transfer', 'on', true);
  delete from pet_transfers where owner_id = p_owner and pet_id = p_pet;
  delete from pet_members where owner_id = p_owner and pet_id = p_pet and user_id = uid;
  update pets set owner_id = uid where owner_id = p_owner and id = p_pet;
  insert into pet_members (owner_id, pet_id, user_id, role, email)
    values (uid, p_pet, p_owner, 'editor', (select lower(email) from auth.users where id = p_owner));
  update pet_invites set revoked_at = now()
    where owner_id = uid and pet_id = p_pet and accepted_at is null and revoked_at is null;
  update pet_passports
     set enabled = false,
         settings = (settings - 'phone' - 'telegram')
                    || jsonb_build_object('fields', coalesce(case when jsonb_typeof(settings -> 'fields') = 'object' then settings -> 'fields' end, '{}'::jsonb) || '{"contact": false}'::jsonb),
         snapshot = snapshot - 'phone' - 'telegram'
   where owner_id = uid and pet_id = p_pet;
  perform set_config('vetnear.pet_transfer', '', true);

  return jsonb_build_object('ok', true, 'ownerId', uid, 'petId', p_pet, 'formerOwner', p_owner);
end $$;

-- pet_transfer_in_progress() stays callable: the guards above run as the caller.
revoke all on function accept_pet_transfer(uuid, text) from public, anon;
grant execute on function accept_pet_transfer(uuid, text) to authenticated;

-- pet_access() now also tells the owner and the recipient about an open offer.
create or replace function pet_access(p_owner uuid, p_pet text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  offer pet_transfers;
begin
  if uid is null or not (uid = p_owner or is_pet_member(p_owner, p_pet)) then return null; end if;
  if not exists (select 1 from pets where owner_id = p_owner and id = p_pet) then return null; end if;
  select * into offer from pet_transfers
   where owner_id = p_owner and pet_id = p_pet and expires_at >= now() and (uid = p_owner or to_user = uid);
  return jsonb_build_object(
    'owner', jsonb_build_object('userId', p_owner, 'email', (select email from auth.users where id = p_owner)),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('userId', m.user_id, 'email', m.email, 'role', m.role, 'joinedAt', m.joined_at) order by m.joined_at)
      from pet_members m where m.owner_id = p_owner and m.pet_id = p_pet), '[]'::jsonb),
    'you', case when uid = p_owner then 'owner' else (select role from pet_members where owner_id = p_owner and pet_id = p_pet and user_id = uid) end,
    'transfer', case when offer.to_user is null then null else
      jsonb_build_object('toUserId', offer.to_user, 'createdAt', offer.created_at, 'expiresAt', offer.expires_at) end
  );
end $$;
revoke all on function pet_access(uuid, text) from public, anon;
grant execute on function pet_access(uuid, text) to authenticated;
