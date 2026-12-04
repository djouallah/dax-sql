-- CONVERT to INTEGER rounds half away from zero; dates are day numbers from 1899-12-30.
SELECT CAST('12' AS BIGINT), CAST(round(1.7) AS BIGINT), CAST(round(2.5) AS BIGINT), CAST(round(3.5) AS BIGINT), CAST(round(-2.5) AS BIGINT),
       CAST(date_diff('day', DATE '1899-12-30', DATE '2024-01-01') AS DOUBLE),
       TIMESTAMP '1899-12-30' + to_microseconds(CAST(45000.5 * 86400e6 AS BIGINT)),
       1, '1.5', coalesce(TRY_CAST('abc' AS BIGINT), -1)
