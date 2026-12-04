-- On a Direct Lake model COLUMNSTATISTICS lists only the tables the model computes itself (from
-- model.bim: Fields, Time Calc, Scale), so none of Staff's columns.
WITH cs(table_name, column_name) AS (VALUES
  ('Time Calc', 'RowNumber'), ('Time Calc', 'Time Calc'), ('Time Calc', 'Ordinal'),
  ('Scale', 'RowNumber'), ('Scale', 'Scale'), ('Scale', 'Ordinal'),
  ('Fields', 'RowNumber'), ('Fields', 'Fields'), ('Fields', 'Fields Fields'), ('Fields', 'Fields Order'))
SELECT column_name, NULL AS min, NULL AS max, NULL::BIGINT AS cardinality, NULL::BIGINT AS max_length
FROM cs
WHERE table_name = 'Staff' AND NOT contains(column_name, 'RowNumber')
ORDER BY column_name
