-- The chain over the brands of the products of the colors Black, Blue and Red, for each year (the
-- Date table's blank row too, sk 0: no sales) and over all years (sk -1).
-- D1: margin; D2: D1 over all the brands' D1; D3: dense descending rank of D2 among the brands
-- (blank = 0); D4: the sum over the brand's colors of the brand's D2 in the color; D5 = D4 / D3.
WITH p AS (SELECT * FROM Product WHERE Color IN ('Black', 'Blue', 'Red')),
brands AS (SELECT DISTINCT Brand FROM p),
bc AS (SELECT DISTINCT Brand, Color FROM p),
sk(sk) AS (SELECT DISTINCT Year FROM "Date" UNION ALL VALUES (0), (-1)),
f AS (SELECT p.Brand, p.Color, d.Year, sa.Quantity * sa."Net Price" AS amt, sa.Quantity * sa."Unit Cost" AS cost
      FROM Sales sa JOIN p USING (ProductKey) JOIN "Date" d ON d."Date" = sa."Order Date"),
fs AS (SELECT sk.sk, f.* FROM sk JOIN f ON f.Year = sk.sk OR sk.sk = -1),
mbc AS (SELECT sk, Brand, Color, sum(amt) - sum(cost) AS m FROM fs GROUP BY ALL),
mc AS (SELECT sk, Color, sum(amt) - sum(cost) AS m FROM fs GROUP BY ALL),
mb AS (SELECT sk, Brand, sum(amt) - sum(cost) AS m FROM fs GROUP BY ALL),
mt AS (SELECT sk, sum(amt) - sum(cost) AS m FROM fs GROUP BY ALL),
d2 AS (SELECT sk.sk, b.Brand, mb.m / NULLIF(mt.m, 0) AS d2
       FROM sk CROSS JOIN brands b LEFT JOIN mb ON mb.sk = sk.sk AND mb.Brand = b.Brand LEFT JOIN mt ON mt.sk = sk.sk),
d3 AS (SELECT *, dense_rank() OVER (PARTITION BY sk ORDER BY coalesce(d2, 0) DESC) AS d3 FROM d2),
d4 AS (SELECT bc.Brand, mbc.sk, sum(mbc.m / NULLIF(mc.m, 0)) AS d4
       FROM bc JOIN mbc USING (Brand, Color) JOIN mc USING (sk, Color) GROUP BY ALL),
ch AS (SELECT d3.sk, d3.Brand, d3.d2, d3.d3, d4.d4, d4.d4 / d3.d3 AS d5
       FROM d3 LEFT JOIN d4 USING (sk, Brand))
-- For each year in order (the blank year first, as ''): year=D3, year=D4 and year=D5 to 6 places.
SELECT Brand,
  string_agg(CASE WHEN sk = 0 THEN '' ELSE sk::VARCHAR END || '=' || d3::VARCHAR, ';' ORDER BY sk),
  string_agg(CASE WHEN sk = 0 THEN '' ELSE sk::VARCHAR END || '=' || coalesce(printf('%.6f', d4), ''), ';' ORDER BY sk),
  string_agg(CASE WHEN sk = 0 THEN '' ELSE sk::VARCHAR END || '=' || coalesce(printf('%.6f', d5), ''), ';' ORDER BY sk)
FROM ch WHERE sk >= 0 GROUP BY Brand ORDER BY Brand
