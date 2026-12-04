-- AVERAGE of a fixed decimal column is a fixed decimal: 4 places, half away from zero
-- blank compares as 0 / ''
SELECT DUID, (sign(sum(price)) * ((CAST(2 * abs(sum(price)) * 10000 AS HUGEINT) + count(price)) // (2 * count(price))) / 10000.0) AS v FROM fct_summary
WHERE coalesce(mw, 0) < 296.112 OR coalesce(DUID, '') <> 'LYA1' GROUP BY DUID
