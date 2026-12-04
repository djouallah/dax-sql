-- Sales[Amount] is a fixed decimal: divided by a number, each value is rounded to 4 places (so a
-- SUMX of it sums rounded values), as are SUM, AVERAGE and AVERAGEX results divided or averaged.
WITH s AS (SELECT "Amount"::DECIMAL(38, 10) AS a FROM Sales)
SELECT sum(round(a / 3, 4))::DOUBLE, round(sum(a) / 3, 4)::DOUBLE, sum(round(a / 7, 4))::DOUBLE,
       round(round(avg(a), 4) / 7, 4)::DOUBLE, sum(round(a * 0.33333, 4))::DOUBLE, round(avg(round(a / 3, 4)), 4)::DOUBLE
FROM s
