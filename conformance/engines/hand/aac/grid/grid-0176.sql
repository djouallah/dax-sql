-- AVERAGE of a fixed decimal column is a fixed decimal: 4 places, half away from zero
SELECT DUID, (sign(sum(mw)) * ((CAST(2 * abs(sum(mw)) * 10000 AS HUGEINT) + count(mw)) // (2 * count(mw))) / 10000.0) AS v FROM fct_summary GROUP BY DUID HAVING (sign(sum(price)) * ((CAST(2 * abs(sum(price)) * 10000 AS HUGEINT) + count(price)) // (2 * count(price))) / 10000.0) IS NOT NULL
