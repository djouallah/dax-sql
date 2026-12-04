-- currency (fixed decimal) values hold 4 decimals, rounded half away from zero; a currency over a
-- whole number stays currency. "Currency": $n,nnn.nn, negatives in parentheses
WITH s AS (SELECT sum(Amount) AS amt FROM Sales)
SELECT
  printf('%.6f', round(1.23456::DECIMAL(38, 10), 4)),
  CASE WHEN amt < 0 THEN '(' ELSE '' END || '$' || format('{:,.2f}', abs(round(amt::DECIMAL(38, 4), 2))) || CASE WHEN amt < 0 THEN ')' ELSE '' END,
  CAST(round(-0.00005::DECIMAL(38, 10), 4)::DOUBLE AS VARCHAR),
  CAST(round(1.5::DECIMAL(38, 10), 4)::DOUBLE AS VARCHAR),
  printf('%.6f', round(amt::DECIMAL(38, 10) / 7, 4)),
  CASE WHEN -1234.5 < 0 THEN '(' ELSE '' END || '$' || format('{:,.2f}', abs(round(-1234.5::DECIMAL(38, 4), 2))) || CASE WHEN -1234.5 < 0 THEN ')' ELSE '' END
FROM s
