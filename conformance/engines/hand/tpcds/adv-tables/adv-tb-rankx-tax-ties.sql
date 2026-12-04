-- Store name x tax pairs: skip rank of tax descending, dense rank ascending.
WITH t AS (SELECT DISTINCT s_store_name, s_tax_percentage FROM store)
SELECT s_store_name, s_tax_percentage,
  rank() OVER (ORDER BY coalesce(s_tax_percentage, 0) DESC) AS r,
  dense_rank() OVER (ORDER BY coalesce(s_tax_percentage, 0) ASC) AS d
FROM t ORDER BY r, s_store_name
