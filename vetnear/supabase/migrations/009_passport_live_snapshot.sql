-- VetNear 1.43.1 — the public passport is built from the LIVE card.
--
-- Until now the public page showed a snapshot saved when the owner last saved
-- the card or the passport. A family member's edit (they may edit the card,
-- not the passport) did not reach it. Now public_passport() builds the
-- snapshot on every read from the current card and the owner's settings,
-- with exactly the rules of buildSnapshot() in src/lib/pets/passport.ts
-- (a parity test runs both on the same rows).
--
-- Still fail closed: only these nine keys can ever be produced; the chip
-- NUMBER, health records, notes and addresses are never read into it.

create or replace function passport_text(p_value text, p_max int) returns text
language sql immutable set search_path = public as $$
  select nullif(left(btrim(regexp_replace(coalesce(p_value, ''), '\s+', ' ', 'g')), p_max), '')
$$;

create or replace function passport_snapshot(p_settings jsonb, p_pet pets) returns jsonb
language plpgsql stable set search_path = public as $$
declare
  f jsonb := case when jsonb_typeof(p_settings -> 'fields') = 'object' then p_settings -> 'fields' else '{}'::jsonb end;
  s jsonb := case when jsonb_typeof(p_settings) = 'object' then p_settings else '{}'::jsonb end;
  photo text := p_pet.record ->> 'photoUrl';
  phone text := s ->> 'phone';
  telegram text := s ->> 'telegram';
  out jsonb := '{}'::jsonb;
begin
  if (f ->> 'name') = 'true' and passport_text(p_pet.name, 60) is not null then
    out := out || jsonb_build_object('name', passport_text(p_pet.name, 60));
  end if;
  if (f ->> 'species') = 'true' and p_pet.species in ('cat','dog','bird','rodent','reptile','exotic','other') then
    out := out || jsonb_build_object('species', p_pet.species);
  end if;
  if (f ->> 'breed') = 'true' and passport_text(p_pet.breed, 80) is not null then
    out := out || jsonb_build_object('breed', passport_text(p_pet.breed, 80));
  end if;
  if (f ->> 'photo') = 'true' and photo ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' and length(photo) <= 120000 then
    out := out || jsonb_build_object('photo', photo);
  end if;
  -- Only the fact, never the number.
  if (f ->> 'chipped') = 'true' then
    out := out || jsonb_build_object('chipped', coalesce(btrim(p_pet.record ->> 'microchipNumber'), '') <> '');
  end if;
  if (f ->> 'marks') = 'true' and passport_text(s ->> 'marks', 300) is not null then
    out := out || jsonb_build_object('marks', passport_text(s ->> 'marks', 300));
  end if;
  if (f ->> 'contact') = 'true' and phone ~ '^\+380[0-9]{9}$' then
    out := out || jsonb_build_object('phone', phone);
  end if;
  if (f ->> 'contact') = 'true' and telegram ~ '^[A-Za-z][A-Za-z0-9_]{4,31}$' then
    out := out || jsonb_build_object('telegram', telegram);
  end if;
  if (f ->> 'message') = 'true' and passport_text(s ->> 'message', 200) is not null then
    out := out || jsonb_build_object('message', passport_text(s ->> 'message', 200));
  end if;
  return out;
end $$;

-- Internal helpers: strangers reach them only through public_passport().
revoke all on function passport_text(text, int) from public, anon, authenticated;
revoke all on function passport_snapshot(jsonb, pets) from public, anon, authenticated;

create or replace function public_passport(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
begin
  if p_slug !~ '^[a-z0-9]{16}$' then return null; end if;
  select jsonb_build_object(
           'snapshot', passport_snapshot(pp.settings, p),
           'updatedAt', greatest(pp.updated_at, p.updated_at))
    into result
    from pet_passports pp
    join pets p on p.owner_id = pp.owner_id and p.id = pp.pet_id
   where pp.slug = p_slug and pp.enabled;
  return result;
end $$;
revoke all on function public_passport(text) from public;
grant execute on function public_passport(text) to anon, authenticated;
