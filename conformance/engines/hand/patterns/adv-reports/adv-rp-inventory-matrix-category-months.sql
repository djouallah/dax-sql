-- Matrix Category x 2024 months: stock on the last date with a snapshot, and the sum over products of each product's last snapshot.
WITH d AS (SELECT * FROM "Date" WHERE Year = 2024),
inv AS (SELECT i."Date" AS dt, i.ProductKey AS pk, sc.CategoryKey AS ck, i."On Hand" AS q
        FROM Inventory i JOIN d ON d."Date" = i."Date" JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)),
cats AS (SELECT Category AS c, CategoryKey AS ck, false AS t0 FROM Category UNION ALL SELECT NULL, NULL, true),
mons AS (SELECT DISTINCT "Month Name" AS mn, Month AS m, false AS t1 FROM d UNION ALL SELECT NULL, NULL, true),
core AS (SELECT cats.c, cats.t0, mons.mn, mons.m, mons.t1,
   (WITH x AS (SELECT * FROM inv WHERE (cats.t0 OR inv.ck = cats.ck) AND (mons.t1 OR month(inv.dt) = mons.m))
    SELECT sum(q) FROM x WHERE dt = (SELECT max(dt) FROM x)) AS soh,
   (WITH x AS (SELECT * FROM inv WHERE (cats.t0 OR inv.ck = cats.ck) AND (mons.t1 OR month(inv.dt) = mons.m))
    SELECT sum(q) FROM x WHERE dt = (SELECT max(y.dt) FROM x y WHERE y.pk = x.pk)) AS lpp
  FROM cats CROSS JOIN mons),
c2 AS (SELECT * FROM core WHERE soh IS NOT NULL OR lpp IS NOT NULL),
sec AS (SELECT mn, m, t1, row_number() OVER (ORDER BY t1, m, mn) - 1 AS ix FROM (SELECT DISTINCT mn, m, t1 FROM c2))
SELECT mn, m, t1 FROM sec ORDER BY ix;
WITH d AS (SELECT * FROM "Date" WHERE Year = 2024),
inv AS (SELECT i."Date" AS dt, i.ProductKey AS pk, sc.CategoryKey AS ck, i."On Hand" AS q
        FROM Inventory i JOIN d ON d."Date" = i."Date" JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)),
cats AS (SELECT Category AS c, CategoryKey AS ck, false AS t0 FROM Category UNION ALL SELECT NULL, NULL, true),
mons AS (SELECT DISTINCT "Month Name" AS mn, Month AS m, false AS t1 FROM d UNION ALL SELECT NULL, NULL, true),
core AS (SELECT cats.c, cats.t0, mons.mn, mons.m, mons.t1,
   (WITH x AS (SELECT * FROM inv WHERE (cats.t0 OR inv.ck = cats.ck) AND (mons.t1 OR month(inv.dt) = mons.m))
    SELECT sum(q) FROM x WHERE dt = (SELECT max(dt) FROM x)) AS soh,
   (WITH x AS (SELECT * FROM inv WHERE (cats.t0 OR inv.ck = cats.ck) AND (mons.t1 OR month(inv.dt) = mons.m))
    SELECT sum(q) FROM x WHERE dt = (SELECT max(y.dt) FROM x y WHERE y.pk = x.pk)) AS lpp
  FROM cats CROSS JOIN mons),
c2 AS (SELECT * FROM core WHERE soh IS NOT NULL OR lpp IS NOT NULL),
sec AS (SELECT mn, m, t1, row_number() OVER (ORDER BY t1, m, mn) - 1 AS ix FROM (SELECT DISTINCT mn, m, t1 FROM c2))
SELECT c2.c, c2.t0, c2.soh, c2.lpp, sec.ix FROM c2 JOIN sec ON sec.m IS NOT DISTINCT FROM c2.m AND sec.t1 = c2.t1
ORDER BY c2.t0 DESC, c2.c, sec.ix
