-- the Axis field parameter (a calculated table, no relationship, no blank row) by its group
WITH axis AS (SELECT * FROM (VALUES ('Category', '''Product''[Category]', 0, 'Product'), ('Subcategory', '''Product''[Subcategory]', 1, 'Product'), ('Country', '''Store''[Country]', 2, 'Store'), ('City', '''Store''[City]', 3, 'Store'), ('Month', '''Date''[Month Name]', 4, 'Date')) AS t(axis, fields, ord, grp))
SELECT grp, count(*) AS n, string_agg(fields, '|' ORDER BY ord) AS fields, arg_min(axis, ord) AS first
FROM axis GROUP BY grp ORDER BY lower(grp)
