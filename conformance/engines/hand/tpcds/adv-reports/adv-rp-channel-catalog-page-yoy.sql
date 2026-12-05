-- Matrix catalog page type x year with totals both ways: catalog quantity, the same dates a year back, YoY.
-- Cells: every (type or total) x (year or total); a cell kept when a measure is not blank. Sales whose page or date key
-- finds no row are that table's ghost member: a blank type, a blank year (no dates: no last year there).
WITH f AS (
  SELECT cp_type, d_date, d_year, cs_quantity FROM catalog_sales
  LEFT JOIN catalog_page ON cs_catalog_page_sk = cp_catalog_page_sk LEFT JOIN date_dim ON cs_sold_date_sk = d_date_sk_1),
rws AS (SELECT cp_type, false AS rt FROM catalog_page UNION SELECT NULL, false UNION ALL SELECT NULL, true),
cols AS (SELECT d_year, false AS ct FROM date_dim UNION SELECT NULL, false UNION ALL SELECT NULL, true),
cd AS (SELECT c.d_year, c.ct, d.d_date FROM cols c JOIN date_dim d ON c.ct OR d.d_year = c.d_year),
cly AS (
  SELECT d_year, ct, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM cd
  UNION SELECT d_year, ct, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM cd WHERE d_date = last_day(d_date)),
cur AS (
  SELECT r.cp_type, r.rt, c.d_year, c.ct, (SELECT sum(f.cs_quantity) FROM f WHERE (c.ct OR f.d_year IS NOT DISTINCT FROM c.d_year)
                                            AND (r.rt OR f.cp_type IS NOT DISTINCT FROM r.cp_type)) AS qty,
         (SELECT sum(f.cs_quantity) FROM f JOIN cly ON f.d_date = cly.dt AND cly.d_year IS NOT DISTINCT FROM c.d_year AND cly.ct = c.ct
                                            WHERE r.rt OR f.cp_type IS NOT DISTINCT FROM r.cp_type) AS lyq
  FROM rws r, cols c),
core AS (SELECT *, (coalesce(qty, 0) - coalesce(lyq, 0)) / nullif(lyq, 0) AS yoy FROM cur WHERE coalesce(qty, lyq) IS NOT NULL),
sec AS (SELECT DISTINCT d_year, ct FROM core),
seci AS (SELECT d_year, ct, row_number() OVER (ORDER BY ct, d_year NULLS FIRST) - 1 AS ix FROM sec)
SELECT d_year, ct FROM sec ORDER BY ct, d_year NULLS FIRST;
WITH f AS (
  SELECT cp_type, d_date, d_year, cs_quantity FROM catalog_sales
  LEFT JOIN catalog_page ON cs_catalog_page_sk = cp_catalog_page_sk LEFT JOIN date_dim ON cs_sold_date_sk = d_date_sk_1),
rws AS (SELECT cp_type, false AS rt FROM catalog_page UNION SELECT NULL, false UNION ALL SELECT NULL, true),
cols AS (SELECT d_year, false AS ct FROM date_dim UNION SELECT NULL, false UNION ALL SELECT NULL, true),
cd AS (SELECT c.d_year, c.ct, d.d_date FROM cols c JOIN date_dim d ON c.ct OR d.d_year = c.d_year),
cly AS (
  SELECT d_year, ct, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM cd
  UNION SELECT d_year, ct, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM cd WHERE d_date = last_day(d_date)),
cur AS (
  SELECT r.cp_type, r.rt, c.d_year, c.ct, (SELECT sum(f.cs_quantity) FROM f WHERE (c.ct OR f.d_year IS NOT DISTINCT FROM c.d_year)
                                            AND (r.rt OR f.cp_type IS NOT DISTINCT FROM r.cp_type)) AS qty,
         (SELECT sum(f.cs_quantity) FROM f JOIN cly ON f.d_date = cly.dt AND cly.d_year IS NOT DISTINCT FROM c.d_year AND cly.ct = c.ct
                                            WHERE r.rt OR f.cp_type IS NOT DISTINCT FROM r.cp_type) AS lyq
  FROM rws r, cols c),
core AS (SELECT *, (coalesce(qty, 0) - coalesce(lyq, 0)) / nullif(lyq, 0) AS yoy FROM cur WHERE coalesce(qty, lyq) IS NOT NULL),
sec AS (SELECT DISTINCT d_year, ct FROM core),
seci AS (SELECT d_year, ct, row_number() OVER (ORDER BY ct, d_year NULLS FIRST) - 1 AS ix FROM sec)
SELECT c.cp_type, c.rt, c.qty, c.lyq, c.yoy, s.ix
FROM core c JOIN seci s ON s.d_year IS NOT DISTINCT FROM c.d_year AND s.ct = c.ct
ORDER BY c.rt DESC, lower(c.cp_type) NULLS FIRST, s.ix
