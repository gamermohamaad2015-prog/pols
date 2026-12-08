-- M7MD Polls: شغّل هذا الملف كاملاً في Supabase > SQL Editor
create extension if not exists pgcrypto;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  title text not null,
  description text default '',
  kind text not null check (kind in ('poll','quiz','exam')),
  access_code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  position int not null,
  prompt text not null,
  options jsonb not null,
  correct_index int,
  unique(activity_id, position)
);
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  participant_name text default '',
  answers jsonb not null,
  score int,
  total int not null,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
alter table public.activities enable row level security;
alter table public.questions enable row level security;
alter table public.submissions enable row level security;

drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins for select to authenticated using (user_id = auth.uid());

drop policy if exists "admin manage own activities" on public.activities;
create policy "admin manage own activities" on public.activities for all to authenticated
using (exists(select 1 from public.admins a where a.user_id=auth.uid()) and owner_id=auth.uid())
with check (exists(select 1 from public.admins a where a.user_id=auth.uid()) and owner_id=auth.uid());

drop policy if exists "admin manage questions for own activities" on public.questions;
create policy "admin manage questions for own activities" on public.questions for all to authenticated
using (exists(select 1 from public.activities x join public.admins a on a.user_id=auth.uid() where x.id=activity_id and x.owner_id=auth.uid()))
with check (exists(select 1 from public.activities x join public.admins a on a.user_id=auth.uid() where x.id=activity_id and x.owner_id=auth.uid()));

drop policy if exists "admin read submissions" on public.submissions;
create policy "admin read submissions" on public.submissions for select to authenticated
using (exists(select 1 from public.activities x join public.admins a on a.user_id=auth.uid() where x.id=activity_id and x.owner_id=auth.uid()));

-- المشاركون يستعملون هاتين الدالتين فقط؛ لا يحصلون على الإجابات الصحيحة.
create or replace function public.get_activity_by_code(p_code text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.activities%rowtype; q jsonb;
begin
 select * into a from public.activities where access_code=upper(trim(p_code)) and is_active=true;
 if not found then return null; end if;
 select coalesce(jsonb_agg(jsonb_build_object('prompt',prompt,'options',options) order by position),'[]'::jsonb)
 into q from public.questions where activity_id=a.id;
 return jsonb_build_object('id',a.id,'title',a.title,'description',a.description,'kind',a.kind,'questions',q);
end; $$;

create or replace function public.submit_activity_answers(p_code text,p_name text,p_answers jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.activities%rowtype; total_count int; score_count int; answer_count int;
begin
 select * into a from public.activities where access_code=upper(trim(p_code)) and is_active=true;
 if not found then raise exception 'Activity unavailable'; end if;
 select count(*) into total_count from public.questions where activity_id=a.id;
 if jsonb_typeof(p_answers)<>'array' or jsonb_array_length(p_answers)<>total_count then raise exception 'Invalid answers'; end if;
 select count(*) into answer_count from public.questions q
 where q.activity_id=a.id and (p_answers->(q.position-1))::text ~ '^-?[0-9]+$'
 and ((p_answers->>(q.position-1))::int >= 0)
 and ((p_answers->>(q.position-1))::int < jsonb_array_length(q.options));
 if answer_count<>total_count then raise exception 'Invalid choice'; end if;
 if a.kind='poll' then score_count:=null;
 else
  select count(*) into score_count from public.questions q
  where q.activity_id=a.id and q.correct_index=(p_answers->>(q.position-1))::int;
 end if;
 insert into public.submissions(activity_id,participant_name,answers,score,total)
 values(a.id,left(coalesce(p_name,''),60),p_answers,score_count,total_count);
 return jsonb_build_object('score',score_count,'total',total_count);
end; $$;

revoke all on function public.get_activity_by_code(text) from public;
revoke all on function public.submit_activity_answers(text,text,jsonb) from public;
grant execute on function public.get_activity_by_code(text) to anon,authenticated;
grant execute on function public.submit_activity_answers(text,text,jsonb) to anon,authenticated;

-- ملاحظة: لا تمنح anon أي صلاحيات مباشرة على الجداول.
revoke all on public.admins, public.activities, public.questions, public.submissions from anon;
grant select on public.admins to authenticated;
grant select,insert,update,delete on public.activities,public.questions to authenticated;
grant select on public.submissions to authenticated;

-- إضافة نظام المشاركين والتصحيح الكتابي للإنشاء الجديد:
-- M7MD Polls: ترقية آمنة للمشروع الحالي إلى أسئلة اختيارية وكتابية مع تصحيح يدوي
-- شغّل هذا الملف مرة واحدة فقط من Supabase > SQL Editor.
-- لا يحذف أي نشاط أو مشارك أو إجابة موجودة.

begin;

create extension if not exists pgcrypto;

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  display_name text not null,
  access_code text not null unique,
  created_at timestamptz not null default now()
);

alter table public.questions
  add column if not exists question_type text not null default 'choice',
  add column if not exists model_answer text;

update public.questions
set question_type = 'choice'
where question_type is null or question_type not in ('choice','written');

alter table public.submissions
  add column if not exists participant_id uuid,
  add column if not exists written_grades jsonb not null default '{}'::jsonb,
  add column if not exists reviewed boolean not null default true;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'submissions_participant_id_fkey'
      and conrelid = 'public.submissions'::regclass
  ) then
    alter table public.submissions
      add constraint submissions_participant_id_fkey
      foreign key (participant_id) references public.participants(id) on delete set null;
  end if;
end $$;

alter table public.participants enable row level security;

drop policy if exists "admin manage participants for own activities" on public.participants;
create policy "admin manage participants for own activities"
on public.participants for all to authenticated
using (
  exists (
    select 1 from public.activities x
    join public.admins a on a.user_id = auth.uid()
    where x.id = activity_id and x.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.activities x
    join public.admins a on a.user_id = auth.uid()
    where x.id = activity_id and x.owner_id = auth.uid()
  )
);

grant select, insert, update, delete on public.participants to authenticated;
revoke all on public.participants from anon;
grant select, insert, update, delete on public.activities, public.questions to authenticated;
grant select on public.submissions to authenticated;

create or replace function public.get_activity_by_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant public.participants%rowtype;
  v_activity public.activities%rowtype;
  v_questions jsonb;
begin
  select * into v_participant
  from public.participants
  where access_code = upper(trim(coalesce(p_code,'')));

  if not found then return null; end if;

  select * into v_activity
  from public.activities
  where id = v_participant.activity_id and is_active = true;

  if not found then return null; end if;

  if exists (
    select 1 from public.submissions s
    where s.participant_id = v_participant.id
  ) then
    return jsonb_build_object('already_submitted', true);
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'prompt', q.prompt,
        'options', q.options,
        'question_type', coalesce(q.question_type,'choice')
      ) order by q.position
    ),
    '[]'::jsonb
  )
  into v_questions
  from public.questions q
  where q.activity_id = v_activity.id;

  return jsonb_build_object(
    'id', v_activity.id,
    'title', v_activity.title,
    'description', v_activity.description,
    'kind', v_activity.kind,
    'participant_name', v_participant.display_name,
    'participant_id', v_participant.id,
    'questions', v_questions
  );
end;
$$;

create or replace function public.submit_activity_answers(
  p_code text,
  p_name text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant public.participants%rowtype;
  v_activity public.activities%rowtype;
  v_question record;
  v_answer jsonb;
  v_choice integer;
  v_total integer := 0;
  v_auto_score integer := 0;
  v_has_written boolean := false;
begin
  -- قفل سجل المشارك يمنع إرسال الرمز مرتين حتى لو حدث طلبان بنفس اللحظة.
  select * into v_participant
  from public.participants
  where access_code = upper(trim(coalesce(p_code,'')))
  for update;

  if not found then raise exception 'Invalid participant code'; end if;

  if exists (
    select 1 from public.submissions s
    where s.participant_id = v_participant.id
  ) then
    raise exception 'Already submitted';
  end if;

  select * into v_activity
  from public.activities
  where id = v_participant.activity_id and is_active = true;

  if not found then raise exception 'Activity unavailable'; end if;

  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'Invalid answers';
  end if;

  select count(*) into v_total
  from public.questions q
  where q.activity_id = v_activity.id;

  if jsonb_array_length(p_answers) <> v_total then
    raise exception 'Invalid answers count';
  end if;

  for v_question in
    select q.* from public.questions q
    where q.activity_id = v_activity.id
    order by q.position
  loop
    v_answer := p_answers -> (v_question.position - 1);

    if coalesce(v_question.question_type,'choice') = 'written' then
      v_has_written := true;
      if jsonb_typeof(v_answer) is distinct from 'string' then
        raise exception 'Written answer must be text';
      end if;
      if length(coalesce(v_answer #>> '{}','')) > 5000 then
        raise exception 'Written answer is too long';
      end if;
    else
      if jsonb_typeof(v_answer) is distinct from 'number'
         or (v_answer #>> '{}') !~ '^-?[0-9]+$' then
        raise exception 'Choice answer must be an integer';
      end if;

      v_choice := (v_answer #>> '{}')::integer;
      if v_choice < -1 or v_choice >= jsonb_array_length(coalesce(v_question.options,'[]'::jsonb)) then
        raise exception 'Invalid choice';
      end if;

      if v_activity.kind <> 'poll'
         and v_question.correct_index is not null
         and v_choice = v_question.correct_index then
        v_auto_score := v_auto_score + 1;
      end if;
    end if;
  end loop;

  insert into public.submissions(
    activity_id, participant_id, participant_name, answers,
    score, total, written_grades, reviewed
  )
  values (
    v_activity.id, v_participant.id, v_participant.display_name,
    p_answers,
    case when v_activity.kind = 'poll' then null else v_auto_score end,
    v_total,
    '{}'::jsonb,
    (v_activity.kind = 'poll' or not v_has_written)
  );

  return jsonb_build_object(
    'score', case when v_activity.kind = 'poll' then null else v_auto_score end,
    'total', v_total,
    'awaiting_written_review', (v_activity.kind <> 'poll' and v_has_written)
  );
end;
$$;

create or replace function public.grade_written_submission(
  p_submission_id uuid,
  p_grades jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_submission public.submissions%rowtype;
  v_activity public.activities%rowtype;
  v_question record;
  v_auto_score integer := 0;
  v_written_score integer := 0;
  v_written_count integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_grades is null or jsonb_typeof(p_grades) <> 'object' then
    raise exception 'Invalid grades';
  end if;

  select * into v_submission
  from public.submissions
  where id = p_submission_id;

  if not found then raise exception 'Submission not found'; end if;

  select * into v_activity
  from public.activities
  where id = v_submission.activity_id;

  if not found or not exists (
    select 1 from public.admins a
    where a.user_id = auth.uid()
  ) or v_activity.owner_id <> auth.uid() then
    raise exception 'Not authorized';
  end if;

  for v_question in
    select q.* from public.questions q
    where q.activity_id = v_activity.id
    order by q.position
  loop
    if coalesce(v_question.question_type,'choice') = 'written' then
      v_written_count := v_written_count + 1;
      if not (p_grades ? v_question.position::text)
         or jsonb_typeof(p_grades -> v_question.position::text) <> 'boolean' then
        raise exception 'Please grade every written answer';
      end if;
      if (p_grades ->> v_question.position::text)::boolean then
        v_written_score := v_written_score + 1;
      end if;
    elsif v_activity.kind <> 'poll' and v_question.correct_index is not null then
      if (v_submission.answers ->> (v_question.position - 1)) ~ '^-?[0-9]+$'
         and (v_submission.answers ->> (v_question.position - 1))::integer = v_question.correct_index then
        v_auto_score := v_auto_score + 1;
      end if;
    end if;
  end loop;

  if v_written_count = 0 then
    raise exception 'This submission has no written questions';
  end if;

  update public.submissions
  set written_grades = p_grades,
      reviewed = true,
      score = v_auto_score + v_written_score
  where id = p_submission_id;

  return jsonb_build_object(
    'score', v_auto_score + v_written_score,
    'total', v_submission.total,
    'reviewed', true
  );
end;
$$;

create or replace function public.get_submission_review_by_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant public.participants%rowtype;
  v_submission public.submissions%rowtype;
  v_activity public.activities%rowtype;
  v_questions jsonb;
begin
  select * into v_participant
  from public.participants
  where access_code = upper(trim(coalesce(p_code,'')));

  if not found then return null; end if;

  select * into v_submission
  from public.submissions s
  where s.participant_id = v_participant.id
  order by s.created_at desc
  limit 1;

  if not found then return null; end if;

  select * into v_activity
  from public.activities
  where id = v_submission.activity_id;

  if not found then return null; end if;

  if v_activity.kind = 'poll' then
    return jsonb_build_object('is_poll', true);
  end if;

  if not coalesce(v_submission.reviewed,false) then
    return jsonb_build_object(
      'is_poll', false,
      'reviewed', false,
      'participant_name', v_submission.participant_name,
      'activity_title', v_activity.title
    );
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'prompt', q.prompt,
        'question_type', coalesce(q.question_type,'choice'),
        'answer',
          case
            when coalesce(q.question_type,'choice') = 'written'
              then to_jsonb(coalesce(v_submission.answers ->> (q.position - 1),''))
            when ((v_submission.answers ->> (q.position - 1)) ~ '^[0-9]+$')
              then to_jsonb(coalesce(q.options ->> ((v_submission.answers ->> (q.position - 1))::integer),'لم تجب'))
            else to_jsonb('لم تجب'::text)
          end,
        'is_correct',
          case
            when coalesce(q.question_type,'choice') = 'written'
              then coalesce((v_submission.written_grades ->> q.position::text)::boolean,false)
            else
              ((v_submission.answers ->> (q.position - 1)) ~ '^[0-9]+$')
              and (v_submission.answers ->> (q.position - 1))::integer = coalesce(q.correct_index,-999)
          end,
        'model_answer', q.model_answer,
        'correct_answer',
          case
            when coalesce(q.question_type,'choice') = 'choice'
              then q.options ->> q.correct_index
            else null
          end
      ) order by q.position
    ),
    '[]'::jsonb
  )
  into v_questions
  from public.questions q
  where q.activity_id = v_activity.id;

  return jsonb_build_object(
    'is_poll', false,
    'reviewed', true,
    'participant_name', v_submission.participant_name,
    'activity_title', v_activity.title,
    'score', v_submission.score,
    'total', v_submission.total,
    'questions', v_questions
  );
end;
$$;

revoke all on function public.get_activity_by_code(text) from public;
revoke all on function public.submit_activity_answers(text,text,jsonb) from public;
revoke all on function public.grade_written_submission(uuid,jsonb) from public;
revoke all on function public.get_submission_review_by_code(text) from public;

grant execute on function public.get_activity_by_code(text) to anon, authenticated;
grant execute on function public.submit_activity_answers(text,text,jsonb) to anon, authenticated;
grant execute on function public.get_submission_review_by_code(text) to anon, authenticated;
grant execute on function public.grade_written_submission(uuid,jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
