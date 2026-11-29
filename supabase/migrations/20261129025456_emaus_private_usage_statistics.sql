begin;
create schema emaus_metrics_private;
revoke all on schema emaus_metrics_private from public, anon, authenticated;
create table emaus_metrics_private.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table emaus_metrics_private.daily_events (
 day date not null, platform text not null check(platform in ('web','android')),
 metric text not null check(metric in ('visit','download','today','journey','pray','memories','journal','me','formation')),
 nonce uuid not null, primary key(day,platform,metric,nonce)
);
alter table emaus_metrics_private.admins enable row level security;
alter table emaus_metrics_private.daily_events enable row level security;
revoke all on all tables in schema emaus_metrics_private from public, anon, authenticated;
create function emaus_metrics_private.record_event(p_platform text,p_metric text,p_nonce uuid) returns void language plpgsql security definer set search_path='' as $$
declare d date := (now() at time zone 'America/Bogota')::date;
begin
 if p_platform not in ('web','android') or p_metric not in ('visit','download','today','journey','pray','memories','journal','me','formation') or p_nonce is null or (p_metric='download' and p_platform<>'web') then raise exception 'Invalid metric' using errcode='22023'; end if;
 insert into emaus_metrics_private.daily_events(day,platform,metric,nonce) values(d,p_platform,p_metric,p_nonce) on conflict do nothing;
end $$;
create function emaus_metrics_private.summary(p_days integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare d date := (now() at time zone 'America/Bogota')::date; n integer := greatest(1,least(coalesce(p_days,30),90)); since_date date; output jsonb;
begin
 if auth.uid() is null or not exists(select 1 from emaus_metrics_private.admins a join auth.users u on u.id=a.user_id where a.user_id=auth.uid() and u.email_confirmed_at is not null and not u.is_anonymous) then raise exception 'Access denied' using errcode='42501'; end if;
 since_date := d-n+1;
 delete from emaus_metrics_private.daily_events where day<d-89;
 select jsonb_build_object(
 'as_of',now(),'days',n,
 'confirmed',(select count(*) from auth.users where not is_anonymous and email_confirmed_at is not null and coalesce(email,'') not like '%+emausqa%'),
 'pending',(select count(*) from auth.users where not is_anonymous and email_confirmed_at is null and coalesce(email,'')<>'' and email not like '%+emausqa%'),
 'new_accounts',(select count(*) from auth.users where not is_anonymous and email_confirmed_at is not null and coalesce(email,'') not like '%+emausqa%' and (created_at at time zone 'America/Bogota')::date>=since_date),
 'recent_signins',(select count(*) from auth.users where not is_anonymous and email_confirmed_at is not null and coalesce(email,'') not like '%+emausqa%' and (last_sign_in_at at time zone 'America/Bogota')::date>=since_date),
 'daily',coalesce((select jsonb_agg(to_jsonb(x) order by x.day,x.platform,x.metric) from (select day,platform,metric,count(*) as total from emaus_metrics_private.daily_events where day>=since_date group by day,platform,metric)x),'[]'::jsonb),
 'registrations',coalesce((select jsonb_agg(to_jsonb(x) order by x.day) from (select (created_at at time zone 'America/Bogota')::date AS day,count(*) AS total from auth.users where not is_anonymous and email_confirmed_at is not null and coalesce(email,'') not like '%+emausqa%' and (created_at at time zone 'America/Bogota')::date>=since_date group by 1)x),'[]'::jsonb)
 ) into output;
 return output;
end $$;
revoke all on function emaus_metrics_private.record_event(text,text,uuid) from public,anon,authenticated;
revoke all on function emaus_metrics_private.summary(integer) from public,anon,authenticated;
grant usage on schema emaus_metrics_private to anon,authenticated;
grant execute on function emaus_metrics_private.record_event(text,text,uuid) to anon,authenticated;
grant execute on function emaus_metrics_private.summary(integer) to authenticated;
create function public.emaus_usage_event(p_platform text,p_metric text,p_nonce uuid) returns void language sql security invoker set search_path='' as $$select emaus_metrics_private.record_event(p_platform,p_metric,p_nonce)$$;
create function public.emaus_admin_statistics(p_days integer default 30) returns jsonb language sql security invoker set search_path='' as $$select emaus_metrics_private.summary(p_days)$$;
revoke all on function public.emaus_usage_event(text,text,uuid) from public,anon,authenticated;
revoke all on function public.emaus_admin_statistics(integer) from public,anon,authenticated;
grant execute on function public.emaus_usage_event(text,text,uuid) to anon,authenticated;
grant execute on function public.emaus_admin_statistics(integer) to authenticated;
commit;
