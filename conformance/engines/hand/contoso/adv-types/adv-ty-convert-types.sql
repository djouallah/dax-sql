-- CONVERT: a number to DATETIME is the day of that serial (days from 1899-12-30, the integer part
-- toward zero, the fraction's size the time of day); a datetime to DOUBLE its serial; CURRENCY rounds
-- to 4 places; BOOLEAN is TRUE for a non-zero number; a number to STRING to 15 significant digits; a
-- date to STRING in M/D/YYYY; a text to DATETIME the date it reads.
WITH s(x) AS (VALUES (-1.5::DOUBLE)),
f AS (SELECT 0.1::DOUBLE + 0.2::DOUBLE AS y)
SELECT DATE '1899-12-30' + 45292,
       (epoch(TIMESTAMP '2024-01-01 12:00:00') - epoch(TIMESTAMP '1899-12-30')) / 86400,
       round(1.23456789::DECIMAL(38, 10), 4)::DOUBLE,
       0 <> 0,
       12::VARCHAR,
       (SELECT rtrim(rtrim(printf('%.*f', greatest(0, 14 - floor(log10(abs(y))))::INTEGER, y), '0'), '.') FROM f),
       strftime(DATE '2024-01-05', '%-m/%-d/%Y'),
       '2024-02-29'::DATE,
       (SELECT TIMESTAMP '1899-12-30' + to_days(trunc(x)::INTEGER) + to_microseconds(round(abs(x - trunc(x)) * 86400e6)::BIGINT) FROM s),
       0.25 <> 0
