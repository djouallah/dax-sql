-- Married (M) demographics by education and the total: catalog revenue by the bill-to demographic and
-- by the ship-to one (the activated relationship replaces the bill-to one).
WITH b AS (SELECT cd_education_status AS e, cs_ext_sales_price AS v FROM catalog_sales JOIN customer_demographics ON cs_bill_cdemo_sk = cd_demo_sk WHERE cd_marital_status = 'M'),
s AS (SELECT cd_education_status AS e, cs_ext_sales_price AS v FROM catalog_sales JOIN customer_demographics ON cs_ship_cdemo_sk = cd_demo_sk WHERE cd_marital_status = 'M'),
r AS (SELECT DISTINCT cd_education_status AS e, false AS t FROM customer_demographics WHERE cd_marital_status = 'M' UNION ALL SELECT NULL, true),
x AS (SELECT r.e, r.t, (SELECT sum(v) FROM b WHERE r.t OR b.e = r.e) AS bv, (SELECT sum(v) FROM s WHERE r.t OR s.e = r.e) AS sv FROM r)
SELECT * FROM x WHERE coalesce(bv, sv) IS NOT NULL ORDER BY t DESC, lower(e) NULLS FIRST
