-- INFO.VIEW.TABLES from model.bim: each table's DAX expression (calculated tables), its
-- calculation group precedence, its data category (Regular when the bim sets none); the table type the SWITCH gives.
WITH t(name, expr, prec, cat) AS (
  VALUES
    ('Category', NULL, NULL, NULL),
    ('Product', NULL, NULL, NULL),
    ('Customer', NULL, NULL, NULL),
    ('Date', NULL, NULL, 'Time'),
    ('Sales', NULL, NULL, NULL),
    ('Returns', NULL, NULL, NULL),
    ('CityTarget', NULL, NULL, NULL),
    ('Staff', NULL, NULL, NULL),
    ('Time Calc', NULL, 10, NULL),
    ('Scale', NULL, 20, NULL),
    ('Fields', '{ ("Sales", NAMEOF(''Sales''[Sales Amount]), 0), ("Quantity", NAMEOF(''Sales''[Quantity]), 1), ("Color", NAMEOF(''Product''[Color]), 2) }', NULL, NULL)
)
SELECT name, expr, prec::BIGINT, coalesce(cat, 'Regular'),
  CASE WHEN prec IS NOT NULL THEN 'Calculation group'
       WHEN coalesce(expr, '') <> '' THEN 'Calculated (DAX) table'
       WHEN coalesce(cat, '') = 'Time' THEN 'Date table'
       ELSE coalesce(cat, 'Regular') END
FROM t
ORDER BY name
