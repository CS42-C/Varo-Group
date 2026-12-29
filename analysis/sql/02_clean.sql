-- Clean layer: typed, standardised, one row per event / item / supplier.
create schema clean;

-- Identical rows are kept (decision 8). User accounts are classified (decision 3).
create table clean.events as
select row_no,
       "case concept:name"       as item_id,
       "case Vendor"             as supplier_id,
       "case Name"               as supplier_name,
       "case Item Category"      as match_type,
       "event concept:name"      as activity,
       "event User"              as user_id,
       case when "event User" like 'batch%' then 'automatic'
            when "event User" like 'user%'  then 'named'
            else 'none recorded' end as user_type,
       strptime("event time:timestamp", '%d-%m-%Y %H:%M:%S.%f') as event_at
from raw.events;

-- One row per purchase order item.
create table clean.item_dates as
select item_id, any_value(supplier_id) as supplier_id, any_value(supplier_name) as supplier_name,
       any_value(match_type) as match_type, count(*) as events,
       min(event_at) filter (activity = 'Record Invoice Receipt') as posted_at,
       min(event_at) filter (activity = 'Record Goods Receipt')   as received_at,
       min(event_at) filter (activity = 'Remove Payment Block')   as released_at,
       min(event_at) filter (activity = 'Clear Invoice')          as cleared_at,
       count(*) filter (activity = 'Record Invoice Receipt')      as invoices,
       count(*) filter (activity = 'Cancel Invoice Receipt')      as cancellations,
       count(*) filter (activity in ('Remove Payment Block', 'Change Price', 'Cancel Invoice Receipt')) as exceptions,
       bool_and(user_type = 'automatic') filter (activity = 'Remove Payment Block') as released_automatically
from clean.events group by item_id;

-- Timing and status are separate facts (decision 1): cancelling an invoice does not undo a delivery.
create table clean.items as
select *,
       case when posted_at is null then null
            when match_type = '2-way match' then 'not applicable'
            when received_at is null then 'no receipt'
            when posted_at < received_at then 'early'
            else 'after' end as timing,
       case when posted_at is null then 'not invoiced'
            when cancellations >= invoices then 'cancelled'
            else 'live' end as status
from clean.item_dates;

-- Supplier document dates (decision 7). Only dates over a year before posting are touched.
-- The year is replaced when that lands 0 to 60 days before posting; otherwise blank. The original stays.
create table clean.document_dates as
with d as (
  select e.row_no, e.item_id, e.supplier_id, e.event_at::date as original_date, i.posted_at::date as posted
  from clean.events e join clean.items i using (item_id)
  where e.activity in ('Vendor creates invoice', 'Vendor creates debit memo') and i.posted_at is not null
), c as (
  select *, posted - original_date > 365 as impossible,
         try_cast(year(posted)     || strftime(original_date, '-%m-%d') as date) as same_year,
         try_cast(year(posted) - 1 || strftime(original_date, '-%m-%d') as date) as year_before
  from d
)
select row_no, item_id, supplier_id, original_date, impossible,
       case when not impossible then original_date
            when posted - same_year   between 0 and 60 then same_year
            when posted - year_before between 0 and 60 then year_before end as document_date
from c;

-- Supplier groups (decision 9): original IDs stay, one internal ID sits above each name.
create table clean.supplier_owners as
with s as (
  select replace(replace(lower(trim("Supplier ID")), ' ', '_'), 'vendorid', 'vendorID') as supplier_id,
         nullif(regexp_replace(lower(trim("Owner")), '\s+', ' ', 'g'), '') as owner_key,
         cast("Last updated" as date) as updated
  from raw.supplier_owners
)
select supplier_id,
       array_to_string(list_transform(string_split(owner_key, ' '), lambda w: upper(w[1]) || w[2:]), ' ') as owner
from s qualify row_number() over (partition by supplier_id order by updated desc) = 1;

create table clean.suppliers as
with n as (select distinct supplier_id, supplier_name from clean.events),
     g as (select supplier_name, 'G' || lpad(row_number() over (order by supplier_name)::varchar, 4, '0') as group_id
           from (select distinct supplier_name from n))
select n.supplier_id, n.supplier_name, g.group_id, coalesce(o.owner, 'No owner') as owner
from n join g using (supplier_name) left join clean.supplier_owners o using (supplier_id);
