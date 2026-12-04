-- Dates as serial numbers: days from 1899-12-30, the time a fraction of a day.
SELECT datediff('day', DATE '1899-12-30', DATE '1899-12-30'), datediff('day', DATE '1899-12-30', DATE '1900-01-01'),
       datediff('day', DATE '1899-12-30', DATE '2024-01-01') * 1,
       floor((epoch(TIMESTAMP '2024-03-05 18:00:00') - epoch(TIMESTAMP '1899-12-30')) / 86400)::BIGINT,
       DATE '2024-01-01' + 0, datediff('day', DATE '1899-12-30', DATE '1899-12-29'),
       (epoch(TIMESTAMP '1899-12-30 06:00:00') - epoch(TIMESTAMP '1899-12-30')) / 86400 * 1
