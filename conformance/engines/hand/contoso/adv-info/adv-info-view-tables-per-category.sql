-- INFO.VIEW.TABLES ignores the filter context: the model's tables (Category, Product, Customer,
-- Date, Sales, Returns, CityTarget, Staff, the calculation groups Time Calc and Scale, the
-- calculated table Fields), counted once per Category value, the Direct Lake blank row included.
WITH tables(name) AS (
  VALUES ('Category'), ('Product'), ('Customer'), ('Date'), ('Sales'), ('Returns'),
         ('CityTarget'), ('Staff'), ('Time Calc'), ('Scale'), ('Fields')
), cats AS (
  SELECT DISTINCT Category FROM Category
  UNION
  SELECT NULL
)
SELECT c.Category, (SELECT count(*) FROM tables) AS Tables
FROM cats c
ORDER BY coalesce(c.Category, '') NULLS FIRST
