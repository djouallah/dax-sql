-- On a Direct Lake model COLUMNSTATISTICS lists only the tables the model computes itself (not
-- loaded from Delta tables): from model.bim, the calculated table Fields and the calculation
-- groups Time Calc and Scale, each column with the table's RowNumber.
WITH cs(table_name, column_name) AS (VALUES
  ('Time Calc', 'RowNumber'), ('Time Calc', 'Time Calc'), ('Time Calc', 'Ordinal'),
  ('Scale', 'RowNumber'), ('Scale', 'Scale'), ('Scale', 'Ordinal'),
  ('Fields', 'RowNumber'), ('Fields', 'Fields'), ('Fields', 'Fields Fields'), ('Fields', 'Fields Order'))
SELECT count(*), (SELECT string_agg(t, ',' ORDER BY t) FROM (SELECT DISTINCT table_name AS t FROM cs))
FROM cs
