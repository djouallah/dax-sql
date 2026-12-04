-- TOPN 1 and TOPN 3 of ALL(Customer[Customer]) (the blank name: the NULL name plus Customer's blank
-- row) ordered by the name ascending: the blank name sorts before "" (TOPN 1 keeps only it); every
-- row tied with the last kept.
WITH n AS (SELECT Customer FROM Customer UNION SELECT NULL),
r AS (SELECT Customer, RANK() OVER (ORDER BY Customer COLLATE en_us NULLS FIRST) AS rk FROM n),
u AS (
  SELECT 1 AS n, Customer FROM r WHERE rk <= 1
  UNION ALL
  SELECT 3, Customer FROM r WHERE rk <= 3)
SELECT n, Customer, Customer IS NULL FROM u
ORDER BY n, Customer COLLATE en_us NULLS FIRST, Customer IS NULL
