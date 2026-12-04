-- Promotion names: store revenue through ss_promo_sk; the same under the activated promotion -> item
-- relationship (item is unfiltered, so the promotion's filter still reaches store_sales the same way).
WITH s AS (SELECT p_promo_name, sum(ss_ext_sales_price) AS v FROM store_sales JOIN promotion ON ss_promo_sk = p_promo_sk GROUP BY ALL),
k AS (SELECT DISTINCT p_promo_name FROM promotion)
SELECT k.p_promo_name, s.v, s.v FROM k JOIN s USING (p_promo_name) WHERE s.v IS NOT NULL
ORDER BY lower(k.p_promo_name)
