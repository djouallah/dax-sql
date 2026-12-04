-- the model's extended properties: ParameterMetadata (JSON, type 1) on each parameter's fields column (ObjectType 4)
SELECT * FROM (VALUES
  ('Axis Fields', 4, 'ParameterMetadata', 1, '{' || chr(10) || '  "version": 3,' || chr(10) || '  "kind": 2' || chr(10) || '}'),
  ('Metric Fields', 4, 'ParameterMetadata', 1, '{' || chr(10) || '  "version": 3,' || chr(10) || '  "kind": 2' || chr(10) || '}')
) AS t(col, ot, name, type, value)
ORDER BY col
