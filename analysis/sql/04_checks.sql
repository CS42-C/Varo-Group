-- Every row must return ok = true or the build stops.
select 'Every raw row reaches the clean table' as check_name,
       (select count(*) from raw.events) as expected, (select count(*) from clean.events) as actual
union all select 'Every date could be read', 0, (select count(*) from clean.events where event_at is null)
union all select 'Every item appears once',
       (select count(distinct "case concept:name") from raw.events), (select count(*) from clean.items)
union all select 'Every event is counted on an item',
       (select count(*) from raw.events), (select sum(events) from clean.items)
union all select 'Every invoice posting is on an item',
       (select count(*) from raw.events where "event concept:name" = 'Record Invoice Receipt'), (select sum(invoices) from clean.items)
union all select 'Invoiced items = live + cancelled',
       (select count(distinct "case concept:name") from raw.events where "event concept:name" = 'Record Invoice Receipt'),
       (select count(*) from clean.items where status in ('live', 'cancelled'))
union all select 'Adding owners neither drops nor repeats a supplier',
       (select count(distinct "case Vendor") from raw.events), (select count(*) from clean.suppliers)
union all select 'Open + cleared = live invoiced items',
       (select count(*) from clean.items where status = 'live'),
       (select count(*) from report.open_invoices) + (select count(*) from clean.items where status = 'live' and cleared_at is not null)
union all select 'Early + after = items in scope',
       (select count(*) from report.scope), (select sum(items) from report.block_wait);
