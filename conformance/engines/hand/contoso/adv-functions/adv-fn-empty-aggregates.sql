-- Aggregates over no rows are blank.
WITH f AS (SELECT * FROM Sales WHERE Qty > 99)
SELECT (SELECT sum(Qty) IS NULL FROM f), (SELECT avg(Qty) IS NULL FROM f), (SELECT nullif(count(Qty), 0) IS NULL FROM f),
       (SELECT nullif(count(*), 0) IS NULL FROM f), (SELECT product(Qty) IS NULL FROM f),
       (SELECT CASE WHEN count(*) > 0 THEN count(*) FILTER (Qty IS NULL) END FROM f)
