-- catalog_sales is not filtered by store: every city has the overall average (a fixed decimal: four places);
-- the store's ghost member (sales of no store) is no group: catalog_sales does not reach store
WITH a AS (SELECT ROUND(AVG(cs_ext_sales_price), 4) AS a FROM catalog_sales)
SELECT c.s_city, a.a FROM (SELECT DISTINCT s_city FROM store) c, a WHERE a.a IS NOT NULL
QUALIFY RANK() OVER (ORDER BY a.a DESC) <= 3
