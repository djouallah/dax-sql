-- Year x promotion name catalog revenue: the legend's promotion names, then the body with their index.
WITH core AS (SELECT d_year, p_promo_name, sum(cs_ext_sales_price) AS v FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1
  JOIN promotion ON cs_promo_sk = p_promo_sk GROUP BY ALL HAVING sum(cs_ext_sales_price) IS NOT NULL)
SELECT DISTINCT p_promo_name FROM core ORDER BY lower(p_promo_name);
WITH core AS (SELECT d_year, p_promo_name, sum(cs_ext_sales_price) AS v FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1
  JOIN promotion ON cs_promo_sk = p_promo_sk GROUP BY ALL HAVING sum(cs_ext_sales_price) IS NOT NULL),
sec AS (SELECT p_promo_name, row_number() OVER (ORDER BY lower(p_promo_name)) - 1 AS ix FROM (SELECT DISTINCT p_promo_name FROM core))
SELECT c.d_year, c.v, s.ix FROM core c JOIN sec s USING (p_promo_name) ORDER BY c.d_year, s.ix
