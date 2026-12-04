-- RANKX by the text and by the order; OFFSET(1) over the column's values in their own order
WITH axis AS (SELECT * FROM (VALUES ('Category', '''Product''[Category]', 0, 'Product'), ('Subcategory', '''Product''[Subcategory]', 1, 'Product'), ('Country', '''Store''[Country]', 2, 'Store'), ('City', '''Store''[City]', 3, 'Store'), ('Month', '''Date''[Month Name]', 4, 'Date')) AS t(axis, fields, ord, grp))
SELECT axis,
  rank() OVER (ORDER BY lower(axis)) AS rank_text,
  rank() OVER (ORDER BY ord) AS rank_order,
  lead(axis) OVER (ORDER BY lower(axis)) AS next_default
FROM axis ORDER BY lower(axis)
