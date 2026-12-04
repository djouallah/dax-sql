-- matrix Region rows (and a total), Year columns (and a total): sales, target, sales over target;
-- the sales and targets of a blank or unknown store key in the blank region
WITH reg AS (  -- Region's rows, its blank row, the total
  SELECT DISTINCT Region, false AS t0 FROM Region UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true
),
yr AS (SELECT DISTINCT Year, false AS t1 FROM "Date" UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true),
fs AS (  -- sales by the store's region and the order date's year
  SELECT r.Region, d.Year, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
  LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
),
ft AS (  -- targets by the store's region and the date's year (Product does not filter here)
  SELECT r.Region, d.Year, t.Target
  FROM Target AS t
  LEFT JOIN Store AS st ON st.StoreKey = t.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
  LEFT JOIN "Date" AS d ON d."Date" = t."Date"
),
m AS (
  SELECT reg.Region, reg.t0, yr.Year, yr.t1,
    (SELECT SUM(amt) FROM fs WHERE (reg.t0 OR fs.Region IS NOT DISTINCT FROM reg.Region) AND (yr.t1 OR fs.Year IS NOT DISTINCT FROM yr.Year)) AS amt,
    (SELECT SUM(Target) FROM ft WHERE (reg.t0 OR ft.Region IS NOT DISTINCT FROM reg.Region) AND (yr.t1 OR ft.Year IS NOT DISTINCT FROM yr.Year)) AS tgt
  FROM reg CROSS JOIN yr
),
core AS (
  SELECT *, CASE WHEN tgt <> 0 THEN amt / tgt END AS vs FROM m WHERE amt IS NOT NULL OR tgt IS NOT NULL
),
sec AS (
  SELECT Year, t1, row_number() OVER (ORDER BY t1, Year NULLS FIRST) - 1 AS ix FROM (SELECT DISTINCT Year, t1 FROM core)
)
SELECT Year, t1 FROM sec ORDER BY ix;
WITH reg AS (  -- Region's rows, its blank row, the total
  SELECT DISTINCT Region, false AS t0 FROM Region UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true
),
yr AS (SELECT DISTINCT Year, false AS t1 FROM "Date" UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true),
fs AS (  -- sales by the store's region and the order date's year
  SELECT r.Region, d.Year, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
  LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
),
ft AS (  -- targets by the store's region and the date's year (Product does not filter here)
  SELECT r.Region, d.Year, t.Target
  FROM Target AS t
  LEFT JOIN Store AS st ON st.StoreKey = t.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
  LEFT JOIN "Date" AS d ON d."Date" = t."Date"
),
m AS (
  SELECT reg.Region, reg.t0, yr.Year, yr.t1,
    (SELECT SUM(amt) FROM fs WHERE (reg.t0 OR fs.Region IS NOT DISTINCT FROM reg.Region) AND (yr.t1 OR fs.Year IS NOT DISTINCT FROM yr.Year)) AS amt,
    (SELECT SUM(Target) FROM ft WHERE (reg.t0 OR ft.Region IS NOT DISTINCT FROM reg.Region) AND (yr.t1 OR ft.Year IS NOT DISTINCT FROM yr.Year)) AS tgt
  FROM reg CROSS JOIN yr
),
core AS (
  SELECT *, CASE WHEN tgt <> 0 THEN amt / tgt END AS vs FROM m WHERE amt IS NOT NULL OR tgt IS NOT NULL
),
sec AS (
  SELECT Year, t1, row_number() OVER (ORDER BY t1, Year NULLS FIRST) - 1 AS ix FROM (SELECT DISTINCT Year, t1 FROM core)
)
SELECT c.Region, c.t0, c.amt, c.tgt, c.vs, sec.ix
FROM core AS c JOIN sec ON sec.Year IS NOT DISTINCT FROM c.Year AND sec.t1 = c.t1
ORDER BY c.t0 DESC, c.Region COLLATE en_us NULLS FIRST, sec.ix
