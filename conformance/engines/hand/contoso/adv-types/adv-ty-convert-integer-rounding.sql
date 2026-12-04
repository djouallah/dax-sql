-- CONVERT of a number to INTEGER rounds half away from zero; of a text rounds half to even; TRUE is
-- 1; a datetime is its serial (days from 1899-12-30) rounded.
SELECT round(2.5)::BIGINT, round(-2.5)::BIGINT, round(3.5)::BIGINT, round(2.4999)::BIGINT, round(-0.5)::BIGINT,
       round_even('7.6'::DECIMAL(38, 10), 0)::BIGINT, true::BIGINT,
       round((epoch(TIMESTAMP '2024-01-01 18:00:00') - epoch(TIMESTAMP '1899-12-30')) / 86400)::BIGINT
