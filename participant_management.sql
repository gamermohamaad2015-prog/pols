-- M7MD Polls: إدارة المشاركين وإعادة المحاولة
-- شغّل هذا الملف مرة واحدة في Supabase SQL Editor.
-- لا يحذف أي بيانات عند تشغيله؛ الحذف يحدث فقط عند ضغط المشرف على زر الحذف داخل الموقع.

create or replace function public.admin_reset_participant_attempt(p_participant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant public.participants%rowtype;
  v_deleted integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_participant from public.participants where id = p_participant_id;
  if not found then raise exception 'Participant not found'; end if;
  if not exists (
    select 1 from public.activities a
    join public.admins ad on ad.user_id = auth.uid()
    where a.id = v_participant.activity_id and a.owner_id = auth.uid()
  ) then raise exception 'Not authorized'; end if;

  delete from public.submissions
  where participant_id = v_participant.id;
  get diagnostics v_deleted = row_count;

  -- دعم التسليمات القديمة التي لم يكن لديها participant_id، بشرط وجود تطابق واحد فقط.
  if v_deleted = 0 and (
    select count(*) from public.submissions s
    where s.activity_id = v_participant.activity_id
      and s.participant_name = v_participant.display_name
  ) = 1 then
    delete from public.submissions s
    where s.activity_id = v_participant.activity_id
      and s.participant_name = v_participant.display_name;
    get diagnostics v_deleted = row_count;
  end if;

  return jsonb_build_object('success', true, 'deleted_submissions', v_deleted);
end;
$$;

create or replace function public.admin_remove_participant(p_participant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant public.participants%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_participant from public.participants where id = p_participant_id;
  if not found then raise exception 'Participant not found'; end if;
  if not exists (
    select 1 from public.activities a
    join public.admins ad on ad.user_id = auth.uid()
    where a.id = v_participant.activity_id and a.owner_id = auth.uid()
  ) then raise exception 'Not authorized'; end if;

  delete from public.submissions where participant_id = v_participant.id;
  if (
    select count(*) from public.submissions s
    where s.activity_id = v_participant.activity_id
      and s.participant_name = v_participant.display_name
  ) = 1 then
    delete from public.submissions s
    where s.activity_id = v_participant.activity_id
      and s.participant_name = v_participant.display_name;
  end if;
  delete from public.participants where id = v_participant.id;
  return jsonb_build_object('success', true);
end;
$$;

revoke all on function public.admin_reset_participant_attempt(uuid) from public;
revoke all on function public.admin_remove_participant(uuid) from public;
grant execute on function public.admin_reset_participant_attempt(uuid) to authenticated;
grant execute on function public.admin_remove_participant(uuid) to authenticated;

notify pgrst, 'reload schema';
