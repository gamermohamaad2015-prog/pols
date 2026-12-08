-- M7MD Polls 2.0 - إضافة آمنة للميزات الجديدة
-- شغّل هذا الملف مرة واحدة في Supabase > SQL Editor.
-- لا يحذف أو يعدّل بيانات الأنشطة أو المشاركين أو التسليمات القديمة.
begin;
create extension if not exists pgcrypto;

create table if not exists public.question_bank (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 prompt text not null,
 options jsonb not null default '[]'::jsonb,
 correct_index integer not null default 0,
 subject text not null default 'عام',
 created_at timestamptz not null default now()
);
create table if not exists public.notifications (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 title text not null,
 body text not null,
 created_at timestamptz not null default now()
);
create table if not exists public.daily_challenges (
 challenge_date date primary key default (now() at time zone 'utc')::date,
 bank_question_id uuid not null references public.question_bank(id) on delete restrict,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create table if not exists public.daily_challenge_attempts (
 id uuid primary key default gen_random_uuid(),
 challenge_date date not null references public.daily_challenges(challenge_date) on delete cascade,
 participant_id uuid not null references public.participants(id) on delete cascade,
 answer_index integer not null,
 is_correct boolean not null,
 points integer not null default 0,
 created_at timestamptz not null default now(),
 unique(challenge_date, participant_id)
);

alter table public.question_bank enable row level security;
alter table public.notifications enable row level security;
alter table public.daily_challenges enable row level security;
alter table public.daily_challenge_attempts enable row level security;

drop policy if exists "admins manage own question bank" on public.question_bank;
create policy "admins manage own question bank" on public.question_bank for all to authenticated
using (owner_id = auth.uid() and exists(select 1 from public.admins a where a.user_id=auth.uid()))
with check (owner_id = auth.uid() and exists(select 1 from public.admins a where a.user_id=auth.uid()));
drop policy if exists "admins manage own notifications" on public.notifications;
create policy "admins manage own notifications" on public.notifications for all to authenticated
using (owner_id = auth.uid() and exists(select 1 from public.admins a where a.user_id=auth.uid()))
with check (owner_id = auth.uid() and exists(select 1 from public.admins a where a.user_id=auth.uid()));
drop policy if exists "admins manage daily challenges" on public.daily_challenges;
create policy "admins manage daily challenges" on public.daily_challenges for all to authenticated
using (exists(select 1 from public.admins a where a.user_id=auth.uid()) and created_by=auth.uid())
with check (exists(select 1 from public.admins a where a.user_id=auth.uid()) and created_by=auth.uid());

grant select, insert, update, delete on public.question_bank, public.notifications, public.daily_challenges to authenticated;
grant select on public.notifications to anon, authenticated;
revoke all on public.daily_challenge_attempts from anon, authenticated;

create or replace function public.get_student_dashboard(p_code text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.participants%rowtype; v_points integer; v_rank integer; v_total integer; v_submissions integer; v_badges jsonb; v_recent jsonb; v_notices jsonb;
begin
 select * into p from public.participants where access_code=upper(trim(coalesce(p_code,'')));
 if not found then return null; end if;
 select coalesce(sum(case when a.kind='poll' then 0 else greatest(coalesce(s.score,0),0)*10 end),0)
   + coalesce((select sum(dca.points) from public.daily_challenge_attempts dca where dca.participant_id=p.id),0)
 into v_points from public.submissions s join public.activities a on a.id=s.activity_id where s.participant_id=p.id;
 select count(*) into v_submissions from public.submissions where participant_id=p.id;
 with scores as (
  select pp.id, coalesce(sum(case when aa.kind='poll' then 0 else greatest(coalesce(ss.score,0),0)*10 end),0)
   + coalesce((select sum(da.points) from public.daily_challenge_attempts da where da.participant_id=pp.id),0) points
  from public.participants pp left join public.submissions ss on ss.participant_id=pp.id left join public.activities aa on aa.id=ss.activity_id group by pp.id
 ), ranked as (select id, dense_rank() over(order by points desc) r from scores)
 select r into v_rank from ranked where id=p.id;
 select count(*) into v_total from public.participants;
 select coalesce(jsonb_agg(jsonb_build_object('title',x.title,'score',x.score,'total',x.total,'kind',x.kind,'created_at',x.created_at) order by x.created_at desc),'[]'::jsonb)
 into v_recent from (select a.title,s.score,s.total,a.kind,s.created_at from public.submissions s join public.activities a on a.id=s.activity_id where s.participant_id=p.id order by s.created_at desc limit 8) x;
 select coalesce(jsonb_agg(jsonb_build_object('title',n.title,'body',n.body,'created_at',n.created_at) order by n.created_at desc),'[]'::jsonb)
 into v_notices from (select title,body,created_at from public.notifications order by created_at desc limit 10) n;
 v_badges := jsonb_build_array();
 if v_submissions>=1 then v_badges:=v_badges||jsonb_build_array(jsonb_build_object('name','أول مشاركة','icon','🌟')); end if;
 if v_submissions>=5 then v_badges:=v_badges||jsonb_build_array(jsonb_build_object('name','مشارك نشيط','icon','🔥')); end if;
 if v_points>=100 then v_badges:=v_badges||jsonb_build_array(jsonb_build_object('name','جامع النقاط','icon','🏆')); end if;
 if v_rank=1 and v_points>0 then v_badges:=v_badges||jsonb_build_array(jsonb_build_object('name','المركز الأول','icon','🥇')); end if;
 return jsonb_build_object('participant_id',p.id,'name',p.display_name,'points',v_points,'rank',coalesce(v_rank,0),'participants_count',v_total,'submissions_count',v_submissions,'badges',v_badges,'recent',v_recent,'notifications',v_notices);
end; $$;


create or replace function public.get_student_leaderboard(p_code text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.participants%rowtype; out_rows jsonb;
begin
 select * into p from public.participants where access_code=upper(trim(coalesce(p_code,'')));
 if not found then return null; end if;
 with scores as (
  select pp.id, pp.display_name,
   coalesce((select sum(case when aa.kind='poll' then 0 else greatest(coalesce(ss.score,0),0)*10 end) from public.submissions ss join public.activities aa on aa.id=ss.activity_id where ss.participant_id=pp.id),0)
   + coalesce((select sum(da.points) from public.daily_challenge_attempts da where da.participant_id=pp.id),0) points
  from public.participants pp
 ), ranked as (select *,dense_rank() over(order by points desc) as rnk from scores)
 select coalesce(jsonb_agg(jsonb_build_object('name',display_name,'points',points,'rank',rnk,'is_me',id=p.id) order by points desc,display_name),'[]'::jsonb)
 into out_rows from (select * from ranked order by points desc,display_name limit 10) top10;
 return out_rows;
end; $$;

create or replace function public.get_daily_challenge(p_code text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.participants%rowtype; c public.daily_challenges%rowtype; q public.question_bank%rowtype; prior public.daily_challenge_attempts%rowtype; today_utc date := (now() at time zone 'utc')::date;
begin
 select * into p from public.participants where access_code=upper(trim(coalesce(p_code,'')));
 if not found then return null; end if;
 select * into c from public.daily_challenges where challenge_date=today_utc;
 if not found then return jsonb_build_object('available',false,'message','لم يتم نشر تحدي اليوم بعد.'); end if;
 select * into q from public.question_bank where id=c.bank_question_id;
 select * into prior from public.daily_challenge_attempts where challenge_date=today_utc and participant_id=p.id;
 return jsonb_build_object('available',true,'date',today_utc,'prompt',q.prompt,'options',q.options,'attempted',found,'is_correct',prior.is_correct,'points',prior.points);
end; $$;

create or replace function public.submit_daily_challenge(p_code text,p_answer integer)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.participants%rowtype; c public.daily_challenges%rowtype; q public.question_bank%rowtype; ok boolean; pts integer; today_utc date := (now() at time zone 'utc')::date;
begin
 select * into p from public.participants where access_code=upper(trim(coalesce(p_code,'')));
 if not found then raise exception 'Invalid participant code'; end if;
 select * into c from public.daily_challenges where challenge_date=today_utc;
 if not found then raise exception 'Daily challenge unavailable'; end if;
 select * into q from public.question_bank where id=c.bank_question_id;
 if p_answer<0 or p_answer>=jsonb_array_length(q.options) then raise exception 'Invalid answer'; end if;
 ok := p_answer=q.correct_index; pts := case when ok then 5 else 0 end;
 insert into public.daily_challenge_attempts(challenge_date,participant_id,answer_index,is_correct,points)
 values(today_utc,p.id,p_answer,ok,pts) on conflict(challenge_date,participant_id) do nothing;
 if not found then return jsonb_build_object('already_attempted',true); end if;
 return jsonb_build_object('already_attempted',false,'is_correct',ok,'points',pts,'correct_answer',q.options->>q.correct_index);
end; $$;

revoke all on function public.get_student_dashboard(text) from public;
revoke all on function public.get_daily_challenge(text) from public;
revoke all on function public.get_student_leaderboard(text) from public;
revoke all on function public.submit_daily_challenge(text,integer) from public;
grant execute on function public.get_student_dashboard(text) to anon,authenticated;
grant execute on function public.get_daily_challenge(text) to anon,authenticated;
grant execute on function public.get_student_leaderboard(text) to anon,authenticated;
grant execute on function public.submit_daily_challenge(text,integer) to anon,authenticated;
notify pgrst,'reload schema';
commit;
