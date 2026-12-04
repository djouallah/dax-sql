WITH a AS (SELECT * FROM (VALUES
  ('Category', '''Product''[Category]', 0, 'Product'),
  ('Subcategory', '''Product''[Subcategory]', 1, 'Product'),
  ('Country', '''Store''[Country]', 2, 'Store'),
  ('City', '''Store''[City]', 3, 'Store'),
  ('Month', '''Date''[Month Name]', 4, 'Date')
) AS a(axis, fields, ord, grp))
SELECT
  (SELECT CASE WHEN count(DISTINCT grp) = 1 THEN max(grp) ELSE 'many' END FROM a WHERE axis = 'City') AS one,
  (SELECT CASE WHEN count(DISTINCT grp) = 1 THEN max(grp) ELSE 'many' END FROM a WHERE axis IN ('Country', 'City')) AS same_group,
  (SELECT CASE WHEN count(DISTINCT grp) = 1 THEN max(grp) ELSE 'many' END FROM a WHERE axis IN ('Country', 'Category')) AS two_groups,
  (SELECT count(*) FROM a WHERE grp = 'Product') AS cnt
