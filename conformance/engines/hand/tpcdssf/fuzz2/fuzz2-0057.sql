-- every city x class x year (m1, the archive file count, is never blank): m0 the catalog quantity (archive files > 0),
-- m2 (the store profit share minus 1 for a Sports class > 10 ? the YTD branch : catalog average price over the dense
-- rank of the store revenue a year back among the promotions), a fixed decimal: rounded half up to 4 places.
-- item has its blank row (Direct Lake: the promotion relationship does not rely on integrity). The ghost year (a sale
-- with no date) is a group only where the catalog quantity is there: there the archive count (no fact reaches it
-- before) and m2 (an IF on fact aggregates) are blank. The ghost store gives no group: catalog does not reach store.
-- Not exact: the TOTALYTD branch of m2 is written with the year's catalog row count, not a year to date; its test
-- (a profit share minus a count > 10) holds for no group of this data.
WITH g AS (
  SELECT s.s_city, c.i_class, y.d_year
  FROM (SELECT DISTINCT s_city FROM store) s, (SELECT DISTINCT i_class FROM item UNION SELECT NULL) c, (SELECT DISTINCT d_year FROM date_dim) y
),
ssj AS (
  SELECT s.s_city, i.i_class, d.d_year, d.d_date, ss.*
  FROM store_sales ss LEFT JOIN store s ON s.s_store_sk = ss.ss_store_sk
  JOIN item i ON i.i_item_sk = ss.ss_item_sk LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
),
csj AS (
  SELECT i.i_class, d.d_year, cs.*
  FROM catalog_sales cs JOIN item i ON i.i_item_sk = cs.cs_item_sk LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
),
cq AS (SELECT i_class, d_year, SUM(cs_quantity) AS q, SUM(ROUND(cs_ext_sales_price * 100)::HUGEINT) AS sc, COUNT(cs_ext_sales_price) AS na, COUNT(*) AS n FROM csj GROUP BY ALL),
p AS (SELECT s_city, i_class, d_year, SUM(ss_net_profit) AS np, AVG(ss_ext_sales_price) AS asp, MIN(ss_net_profit) AS mnp FROM ssj GROUP BY ALL),
pall AS (SELECT s_city, d_year, SUM(ss_net_profit) AS np FROM ssj GROUP BY ALL),
sports AS (SELECT i_class, COUNT(DISTINCT i_class) FILTER (WHERE i_category = 'Sports') AS dc FROM item GROUP BY ALL),
ly AS (SELECT s_city, i_class, d_year + 1 AS d_year, SUM(ss_ext_sales_price) AS rev FROM ssj WHERE d_year IS NOT NULL GROUP BY ALL),
lyp AS (SELECT s_city, i_class, ss.d_year + 1 AS d_year, pr.p_promo_name, SUM(ss_ext_sales_price) AS rev
        FROM ssj ss JOIN promotion pr ON pr.p_promo_sk = ss.ss_promo_sk WHERE ss.d_year IS NOT NULL GROUP BY ALL),
rk AS (
  SELECT g.s_city, g.i_class, g.d_year,
         1 + (SELECT COUNT(DISTINCT COALESCE(lyp.rev, 0)) FROM (SELECT DISTINCT p_promo_name FROM promotion) pn
              LEFT JOIN lyp ON lyp.p_promo_name = pn.p_promo_name AND lyp.s_city = g.s_city AND lyp.i_class IS NOT DISTINCT FROM g.i_class AND lyp.d_year = g.d_year
              WHERE COALESCE(lyp.rev, 0) > COALESCE(ly.rev, 0)) AS r
  FROM g LEFT JOIN ly ON ly.s_city = g.s_city AND ly.i_class IS NOT DISTINCT FROM g.i_class AND ly.d_year = g.d_year
)
SELECT g.s_city, g.i_class, g.d_year,
       CASE WHEN (SELECT COUNT(*) FROM stg_tpcds_archive_log) > 0 THEN cq.q ELSE cq.n END AS m0,
       (SELECT COUNT(*) FROM stg_tpcds_archive_log) AS m1,
       CASE WHEN COALESCE(p.np / NULLIF(pall.np, 0), 0) - sp.dc > 10
            THEN CASE WHEN p.asp > 1000 THEN p.mnp ELSE cq.n END
            ELSE ((2 * 100 * cq.sc + cq.na * rk.r) // (2 * cq.na * rk.r))::DOUBLE / 10000 END AS m2
FROM g
LEFT JOIN cq ON cq.i_class IS NOT DISTINCT FROM g.i_class AND cq.d_year = g.d_year
LEFT JOIN p ON p.s_city = g.s_city AND p.i_class IS NOT DISTINCT FROM g.i_class AND p.d_year = g.d_year
LEFT JOIN pall ON pall.s_city = g.s_city AND pall.d_year = g.d_year
LEFT JOIN sports sp ON sp.i_class IS NOT DISTINCT FROM g.i_class
LEFT JOIN rk ON rk.s_city = g.s_city AND rk.i_class IS NOT DISTINCT FROM g.i_class AND rk.d_year = g.d_year
UNION ALL
-- the ghost year
SELECT s.s_city, cq.i_class, NULL, cq.q, NULL, NULL
FROM cq, (SELECT DISTINCT s_city FROM store) s WHERE cq.d_year IS NULL AND cq.q IS NOT NULL
