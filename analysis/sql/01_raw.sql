-- Raw layer: both sources as received, every column as text.
-- build.py re-saves the log from Windows-1252 to UTF-8 first; no value is changed.
create schema raw;
create table raw.events as
select row_number() over () as row_no, *
from read_csv(getvariable('log_path'), all_varchar = true);
-- raw.supplier_owners is loaded from the Excel by build.py, also untouched.
