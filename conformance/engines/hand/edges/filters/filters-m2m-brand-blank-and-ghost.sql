-- Product filters Target through the many-to-many on Brand: a brand row (with the blank brand, which
-- meets Target's blank brand) sees the targets of its brand; a brand no product has ("Ghost") only
-- the total, which has no filter. Target, its rows, its rows with Product's filters removed, the
-- Ghost and blank-brand targets (Target[Brand] filters intersecting the row's), Product rows
WITH g AS (
  SELECT DISTINCT Brand, false AS tot FROM Product
  UNION ALL SELECT NULL, true
),
m AS (
  SELECT g.Brand, g.tot,
    (SELECT SUM(Target) FROM Target AS t WHERE g.tot OR lower(t.Brand) IS NOT DISTINCT FROM lower(g.Brand)) AS target,
    (SELECT NULLIF(COUNT(*), 0) FROM Target AS t WHERE g.tot OR lower(t.Brand) IS NOT DISTINCT FROM lower(g.Brand)) AS target_rows,
    (SELECT NULLIF(COUNT(*), 0) FROM Target) AS all_rows,
    (SELECT SUM(Target) FROM Target AS t WHERE (g.tot OR lower(t.Brand) IS NOT DISTINCT FROM lower(g.Brand))
       AND lower(t.Brand) = 'ghost') AS ghost,
    (SELECT SUM(Target) FROM Target AS t WHERE (g.tot OR lower(t.Brand) IS NOT DISTINCT FROM lower(g.Brand))
       AND t.Brand IS NULL) AS blank_brand,
    (SELECT NULLIF(COUNT(*), 0) FROM Product AS p WHERE g.tot OR lower(p.Brand) IS NOT DISTINCT FROM lower(g.Brand)) AS products
  FROM g
)
SELECT * FROM m
WHERE target IS NOT NULL OR target_rows IS NOT NULL OR all_rows IS NOT NULL OR ghost IS NOT NULL
   OR blank_brand IS NOT NULL OR products IS NOT NULL
ORDER BY tot, Brand IS NOT NULL, Brand COLLATE en_us
