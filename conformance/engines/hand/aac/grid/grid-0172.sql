-- AVERAGE of a fixed decimal column is a fixed decimal: 4 places, half away from zero
SELECT DUID, (sign(sum(mw)) * ((CAST(2 * abs(sum(mw)) * 10000 AS HUGEINT) + count(mw)) // (2 * count(mw))) / 10000.0) AS v FROM fct_summary
WHERE cutoff >= TIMESTAMP '2026-08-06 04:00:00' AND cutoff >= TIMESTAMP '2026-08-12 19:00:00' GROUP BY DUID
