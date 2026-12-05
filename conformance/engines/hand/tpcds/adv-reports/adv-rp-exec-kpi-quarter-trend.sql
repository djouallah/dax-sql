-- By quarter name: store revenue and the same dates a year back; then both over all dates.
-- Store rows whose date key finds no date row are the blank-quarter group (the ghost member): no dates, so no
-- year back; over all dates the revenue counts them too.
WITH q AS (SELECT d_quarter_name AS k, d_date FROM date_dim),
ly AS (SELECT k, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM q UNION SELECT k, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM q WHERE d_date = last_day(d_date)),
f AS (SELECT d_date, d_quarter_name AS k, ss_ext_sales_price AS v FROM store_sales LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
c AS (SELECT k, sum(v) AS v FROM f GROUP BY ALL),
l AS (SELECT ly.k, sum(f.v) AS v FROM ly JOIN f ON f.d_date = ly.dt GROUP BY ALL),
kk AS (SELECT k FROM q UNION SELECT k FROM c),
x AS (SELECT kk.k, c.v AS cv, l.v AS lv FROM kk LEFT JOIN c ON c.k IS NOT DISTINCT FROM kk.k LEFT JOIN l ON l.k IS NOT DISTINCT FROM kk.k)
SELECT * FROM x WHERE coalesce(cv, lv) IS NOT NULL ORDER BY lower(k) NULLS FIRST;
WITH a AS (SELECT d_date FROM date_dim),
ly AS (SELECT (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM a UNION SELECT last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM a WHERE d_date = last_day(d_date)),
f AS (SELECT d_date, ss_ext_sales_price AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1)
SELECT (SELECT sum(ss_ext_sales_price) FROM store_sales), (SELECT sum(v) FROM f WHERE d_date IN (SELECT dt FROM ly))
