-- Year x month: store revenue and the same dates a year back.
-- Store rows whose date key finds no date row are the blank year/month group (the ghost member): no dates, so no year back.
WITH q AS (SELECT d_year, d_moy, d_date FROM date_dim),
ly AS (SELECT d_year, d_moy, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM q UNION SELECT d_year, d_moy, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM q WHERE d_date = last_day(d_date)),
f AS (SELECT d_date, d_year, d_moy, ss_ext_sales_price AS v FROM store_sales LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
c AS (SELECT d_year, d_moy, sum(v) AS v FROM f GROUP BY ALL),
l AS (SELECT ly.d_year, ly.d_moy, sum(f.v) AS v FROM ly JOIN f ON f.d_date = ly.dt GROUP BY ALL),
kk AS (SELECT d_year, d_moy FROM q UNION SELECT d_year, d_moy FROM c),
x AS (SELECT kk.d_year, kk.d_moy, c.v AS cv, l.v AS lv FROM kk
      LEFT JOIN c ON c.d_year IS NOT DISTINCT FROM kk.d_year AND c.d_moy IS NOT DISTINCT FROM kk.d_moy
      LEFT JOIN l ON l.d_year IS NOT DISTINCT FROM kk.d_year AND l.d_moy IS NOT DISTINCT FROM kk.d_moy)
SELECT * FROM x WHERE coalesce(cv, lv) IS NOT NULL ORDER BY d_year NULLS FIRST, d_moy NULLS FIRST
