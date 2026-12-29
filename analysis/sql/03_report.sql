-- Report layer: only what the page and the two reports show.
create schema report;

-- Live invoices where the system allows posting before receipt.
create view report.scope as
select *, timing in ('early', 'no receipt') as is_early, released_at is not null as was_blocked,
       date_diff('second', greatest(posted_at, received_at), released_at) / 86400.0 as wait_days,
       date_diff('second', posted_at, released_at) / 86400.0 as wait_from_posting
from clean.items
where match_type = '3-way match, invoice before GR' and status = 'live';

create table report.block_wait as
select is_early, count(*) as items, count(*) filter (was_blocked) as blocked,
       avg(was_blocked::int) as block_rate,
       count(*) filter (was_blocked and received_at is not null) as blocked_with_receipt,
       median(wait_days) filter (was_blocked and received_at is not null) as median_wait,
       median(wait_from_posting) filter (was_blocked) as median_from_posting,
       avg((wait_days <= 1)::int) filter (was_blocked and received_at is not null) as within_a_day,
       avg(released_automatically::int) filter (was_blocked) as automatic_share
from report.scope group by is_early;

create table report.release_curve as
select d.day, s.is_early, avg((s.wait_days <= d.day)::int) as released
from range(0, 61) d(day), report.scope s
where s.was_blocked and s.received_at is not null
group by all;

create table report.open_invoices as
select i.item_id, s.group_id, s.supplier_id, s.owner, i.posted_at::date as posted,
       greatest(0, date '2019-01-17' - i.posted_at::date) as age_days,
       case when i.match_type = '2-way match' then 'Check with the buyer'
            when i.received_at is null then 'Goods receipt missing'
            when i.released_at is not null then 'Block released, not cleared'
            else 'No block release recorded' end as situation
from clean.items i join clean.suppliers s using (supplier_id)
where i.status = 'live' and i.cleared_at is null;
