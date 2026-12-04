WITH axis AS (SELECT * FROM (VALUES ('Category', '''Product''[Category]', 0, 'Product'), ('Subcategory', '''Product''[Subcategory]', 1, 'Product'), ('Country', '''Store''[Country]', 2, 'Store'), ('City', '''Store''[City]', 3, 'Store'), ('Month', '''Date''[Month Name]', 4, 'Date')) AS t(axis, fields, ord, grp))
SELECT
  (SELECT string_agg(axis, ',' ORDER BY ord) FROM (SELECT * FROM axis ORDER BY ord DESC LIMIT 2)) AS by_order,
  (SELECT string_agg(axis, ',' ORDER BY lower(axis)) FROM (SELECT * FROM axis ORDER BY lower(axis) DESC LIMIT 2)) AS by_axis,
  (SELECT axis FROM axis ORDER BY lower(axis) DESC LIMIT 1) AS mx,
  (SELECT axis FROM axis ORDER BY lower(axis) DESC LIMIT 1) AS last_nonblank
