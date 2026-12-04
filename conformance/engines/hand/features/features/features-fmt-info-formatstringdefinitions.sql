-- the model's dynamic format strings: three measures' (ObjectType 8) and the Thousands calculation item's (47)
SELECT * FROM (VALUES
  (8, 'Margin %', 'IF(ABS(SELECTEDMEASURE()) < 0.1, "0.00%", "0%")'),
  (8, 'Sales Local', 'SWITCH(SELECTEDVALUE(Store[Country]), "France", "#,##0.00 €", "Germany", "#,##0.00 €", "Japan", "¥#,##0", "#,##0.00")'),
  (8, 'Sales Short', 'SWITCH(TRUE(), SELECTEDMEASURE() >= 1000000, "#,##0,,.0M", SELECTEDMEASURE() >= 1000, "#,##0,.0K", "#,##0")'),
  (47, 'Thousands', '"#,##0.000 K"')
) AS t(ot, obj, expr)
ORDER BY ot, lower(obj)
