-- Promotion names: store revenue through ss_promo_sk; the same under the activated promotion -> item
-- relationship (item is unfiltered, so the promotion's filter still reaches store_sales the same way).
-- Store rows whose promotion key finds no promotion row form the blank-name group (the ghost member).
WITH s AS (SELECT p_promo_name, sum(ss_ext_sales_price) AS v FROM store_sales LEFT JOIN promotion ON ss_promo_sk = p_promo_sk GROUP BY ALL)
SELECT p_promo_name, v, v FROM s WHERE v IS NOT NULL
ORDER BY lower(p_promo_name) NULLS FIRST
