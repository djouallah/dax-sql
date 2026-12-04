-- MOD takes the divisor's sign (n - d * floor(n / d)), QUOTIENT truncates
WITH p AS (SELECT MAX("List Price") AS mx, MIN("List Price") AS mn FROM Product)
SELECT
  -7.5 - 2 * floor(-7.5 / 2),
  7.5 - (-2) * floor(7.5 / -2),
  trunc(-7.5 / 2),
  mx - 1000 * floor(mx / 1000),
  trunc(mx / -1000),
  mn - 0.00003 * floor(mn / 0.00003)
FROM p
