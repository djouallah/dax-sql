-- Matrix category > class (subtotals) x quarter (total) under the 2025 slicer: store revenue and YoY
-- against the cell's dates a year back (a month's last day also reaches the shifted month's last day).
-- The body keeps the first 102 rows (category, class and their subtotals) in the matrix's row order.
WITH f AS (SELECT i_category AS cat, i_class AS cls, d_date, ss_ext_sales_price AS v FROM store_sales
  JOIN item ON ss_item_sk = i_item_sk JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
rws AS (SELECT DISTINCT i_category AS cat, false AS rt, i_class AS cls, false AS t1 FROM item
        UNION ALL SELECT DISTINCT i_category, false, NULL, true FROM item UNION ALL SELECT NULL, true, NULL, true),
cols AS (SELECT DISTINCT d_qoy AS qoy, false AS ct FROM date_dim WHERE d_year = 2025 UNION ALL SELECT NULL, true),
cd AS (SELECT c.qoy, c.ct, d.d_date FROM cols c JOIN date_dim d ON d.d_year = 2025 AND (c.ct OR d.d_qoy = c.qoy)),
cly AS (SELECT qoy, ct, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM cd
        UNION SELECT qoy, ct, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM cd WHERE d_date = last_day(d_date)),
fr AS (SELECT r.*, f.d_date, f.v FROM rws r JOIN f ON r.rt OR (f.cat IS NOT DISTINCT FROM r.cat AND (r.t1 OR f.cls IS NOT DISTINCT FROM r.cls))),
cl AS (SELECT fr.cat, fr.rt, fr.cls, fr.t1, cd.qoy, cd.ct, fr.v AS c, NULL::DOUBLE AS l FROM fr JOIN cd USING (d_date)
       UNION ALL SELECT fr.cat, fr.rt, fr.cls, fr.t1, cly.qoy, cly.ct, NULL, fr.v FROM fr JOIN cly ON cly.dt = fr.d_date),
core AS (SELECT cat, rt, cls, t1, qoy, ct, sum(c) AS rev, (coalesce(sum(c), 0) - coalesce(sum(l), 0)) / nullif(sum(l), 0) AS yoy
         FROM cl GROUP BY ALL),
core2 AS (SELECT * FROM core WHERE coalesce(rev, yoy) IS NOT NULL),
seci AS (SELECT qoy, ct, row_number() OVER (ORDER BY ct, qoy) - 1 AS ix FROM (SELECT DISTINCT qoy, ct FROM core2))
SELECT qoy, ct FROM seci ORDER BY ct, qoy;
WITH f AS (SELECT i_category AS cat, i_class AS cls, d_date, ss_ext_sales_price AS v FROM store_sales
  JOIN item ON ss_item_sk = i_item_sk JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
rws AS (SELECT DISTINCT i_category AS cat, false AS rt, i_class AS cls, false AS t1 FROM item
        UNION ALL SELECT DISTINCT i_category, false, NULL, true FROM item UNION ALL SELECT NULL, true, NULL, true),
cols AS (SELECT DISTINCT d_qoy AS qoy, false AS ct FROM date_dim WHERE d_year = 2025 UNION ALL SELECT NULL, true),
cd AS (SELECT c.qoy, c.ct, d.d_date FROM cols c JOIN date_dim d ON d.d_year = 2025 AND (c.ct OR d.d_qoy = c.qoy)),
cly AS (SELECT qoy, ct, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM cd
        UNION SELECT qoy, ct, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM cd WHERE d_date = last_day(d_date)),
fr AS (SELECT r.*, f.d_date, f.v FROM rws r JOIN f ON r.rt OR (f.cat IS NOT DISTINCT FROM r.cat AND (r.t1 OR f.cls IS NOT DISTINCT FROM r.cls))),
cl AS (SELECT fr.cat, fr.rt, fr.cls, fr.t1, cd.qoy, cd.ct, fr.v AS c, NULL::DOUBLE AS l FROM fr JOIN cd USING (d_date)
       UNION ALL SELECT fr.cat, fr.rt, fr.cls, fr.t1, cly.qoy, cly.ct, NULL, fr.v FROM fr JOIN cly ON cly.dt = fr.d_date),
core AS (SELECT cat, rt, cls, t1, qoy, ct, sum(c) AS rev, (coalesce(sum(c), 0) - coalesce(sum(l), 0)) / nullif(sum(l), 0) AS yoy
         FROM cl GROUP BY ALL),
core2 AS (SELECT * FROM core WHERE coalesce(rev, yoy) IS NOT NULL),
seci AS (SELECT qoy, ct, row_number() OVER (ORDER BY ct, qoy) - 1 AS ix FROM (SELECT DISTINCT qoy, ct FROM core2)),
prim AS (SELECT DISTINCT cat, rt, cls, t1 FROM core2
         ORDER BY rt DESC, lower(cat) NULLS FIRST, t1 DESC, lower(cls) NULLS FIRST LIMIT 102)
SELECT c.cat, c.rt, c.cls, c.t1, c.rev, c.yoy, s.ix FROM core2 c JOIN seci s ON s.qoy IS NOT DISTINCT FROM c.qoy AND s.ct = c.ct
WHERE EXISTS (SELECT 1 FROM prim p WHERE p.cat IS NOT DISTINCT FROM c.cat AND p.rt = c.rt AND p.cls IS NOT DISTINCT FROM c.cls AND p.t1 = c.t1)
ORDER BY c.rt DESC, lower(c.cat) NULLS FIRST, c.t1 DESC, lower(c.cls) NULLS FIRST, s.ix
