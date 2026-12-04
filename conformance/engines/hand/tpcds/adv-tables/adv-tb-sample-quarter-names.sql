-- SAMPLE(5) of the distinct quarter names sorted descending: rows spread evenly (positions g*(n-1)/4 rounded), first and last included.
WITH q AS (SELECT d_quarter_name, row_number() OVER (ORDER BY d_quarter_name DESC) - 1 AS i, count(*) OVER () AS n
  FROM (SELECT DISTINCT d_quarter_name FROM date_dim))
SELECT d_quarter_name FROM q
WHERE i IN (SELECT round(g * (n - 1) / 4) FROM range(5) t(g))
ORDER BY d_quarter_name
