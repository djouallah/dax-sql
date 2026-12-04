-- Matrix Category x Fiscal Quarter for fiscal 2024: budget (by YearMonth, many-to-many), sales, budget at valid grain.
WITH d AS (SELECT * FROM "Date" WHERE "Fiscal Year" = 2024),
cats AS (SELECT Category AS c, CategoryKey AS ck, false AS t0 FROM Category UNION ALL SELECT NULL, NULL, true),
qs AS (SELECT DISTINCT "Fiscal Quarter" AS q, false AS t1 FROM d UNION ALL SELECT NULL, true),
s AS (SELECT sc.CategoryKey AS ck, d."Fiscal Quarter" AS q, s.Quantity * s."Net Price" AS amt
      FROM Sales s JOIN d ON d."Date" = s."Order Date" JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)),
core AS (
  SELECT cats.c, cats.t0, qs.q, qs.t1,
    (SELECT sum(b.Budget) FROM Budget b WHERE (cats.t0 OR b.CategoryKey = cats.ck)
       AND b.YearMonth IN (SELECT YearMonth FROM d WHERE qs.t1 OR d."Fiscal Quarter" = qs.q)) AS bud,
    (SELECT sum(amt) FROM s WHERE (cats.t0 OR s.ck = cats.ck) AND (qs.t1 OR s.q = qs.q)) AS sales,
    (SELECT count(*) FROM d WHERE qs.t1 OR d."Fiscal Quarter" = qs.q) =
      (SELECT count(*) FROM "Date" x WHERE x.YearMonth IN (SELECT YearMonth FROM d WHERE qs.t1 OR d."Fiscal Quarter" = qs.q)) AS ok
  FROM cats CROSS JOIN qs),
c2 AS (SELECT c, t0, q, t1, bud, sales, CASE WHEN ok THEN bud END AS valid FROM core
       WHERE bud IS NOT NULL OR sales IS NOT NULL),
sec AS (SELECT q, t1, row_number() OVER (ORDER BY t1, q) - 1 AS ix FROM (SELECT DISTINCT q, t1 FROM c2))
SELECT q, t1 FROM sec ORDER BY ix;
WITH d AS (SELECT * FROM "Date" WHERE "Fiscal Year" = 2024),
cats AS (SELECT Category AS c, CategoryKey AS ck, false AS t0 FROM Category UNION ALL SELECT NULL, NULL, true),
qs AS (SELECT DISTINCT "Fiscal Quarter" AS q, false AS t1 FROM d UNION ALL SELECT NULL, true),
s AS (SELECT sc.CategoryKey AS ck, d."Fiscal Quarter" AS q, s.Quantity * s."Net Price" AS amt
      FROM Sales s JOIN d ON d."Date" = s."Order Date" JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)),
core AS (
  SELECT cats.c, cats.t0, qs.q, qs.t1,
    (SELECT sum(b.Budget) FROM Budget b WHERE (cats.t0 OR b.CategoryKey = cats.ck)
       AND b.YearMonth IN (SELECT YearMonth FROM d WHERE qs.t1 OR d."Fiscal Quarter" = qs.q)) AS bud,
    (SELECT sum(amt) FROM s WHERE (cats.t0 OR s.ck = cats.ck) AND (qs.t1 OR s.q = qs.q)) AS sales,
    (SELECT count(*) FROM d WHERE qs.t1 OR d."Fiscal Quarter" = qs.q) =
      (SELECT count(*) FROM "Date" x WHERE x.YearMonth IN (SELECT YearMonth FROM d WHERE qs.t1 OR d."Fiscal Quarter" = qs.q)) AS ok
  FROM cats CROSS JOIN qs),
c2 AS (SELECT c, t0, q, t1, bud, sales, CASE WHEN ok THEN bud END AS valid FROM core
       WHERE bud IS NOT NULL OR sales IS NOT NULL),
sec AS (SELECT q, t1, row_number() OVER (ORDER BY t1, q) - 1 AS ix FROM (SELECT DISTINCT q, t1 FROM c2))
SELECT c2.c, c2.t0, c2.bud, c2.sales, c2.valid, sec.ix
FROM c2 JOIN sec ON sec.q IS NOT DISTINCT FROM c2.q AND sec.t1 = c2.t1
ORDER BY c2.t0 DESC, c2.c, sec.ix
