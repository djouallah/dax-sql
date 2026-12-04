-- Fixed decimals divided by 7: ROUND of the measure, MAX of the column times 2, a VAR, an IF of two
-- fixed decimals, and the measure over 7 * its rank among colors (1: the top color is the total's).
WITH t AS (SELECT sum(Amount) AS amt, max(Amount) AS mx FROM Sales),
c AS (SELECT p.Color, sum(s.Amount) AS amt FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT round(round(amt, 2) / 7, 4)::DECIMAL(19, 4),
       round(round(amt, 0) / 7, 4)::DECIMAL(19, 4),
       round(mx * 2 / 7, 4)::DECIMAL(19, 4),
       round(amt / 7, 4)::DECIMAL(19, 4),
       round(mx / 7, 4)::DECIMAL(19, 4),
       round(amt / (7 * (1 + (SELECT count(*) FROM c WHERE c.amt > t.amt))), 4)::DECIMAL(19, 4)
FROM t
