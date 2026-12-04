-- IF with a constant test takes its branch: DIVIDE of the fixed decimal measure by 7.
WITH t AS (SELECT sum(Amount) AS amt FROM Sales)
SELECT round(amt / 7, 4)::DECIMAL(19, 4), round(amt / 7, 4)::DECIMAL(19, 4) FROM t
