-- FORMAT sections positive;negative;zero: the section is chosen on the rounded value; an empty
-- negative or zero section falls back to the first (a negative with its minus); a negative section
-- writes the absolute value; extra sections are ignored; a blank is empty text
SELECT
  CASE WHEN round(0.004::DECIMAL(38, 10), 2) > 0 THEN printf('%.2f', round(0.004::DECIMAL(38, 10), 2))
       WHEN round(0.004::DECIMAL(38, 10), 2) < 0 THEN '(' || printf('%.2f', abs(round(0.004::DECIMAL(38, 10), 2))) || ')' ELSE 'z' END,
  CASE WHEN round(-0.004::DECIMAL(38, 10), 2) > 0 THEN printf('%.2f', round(-0.004::DECIMAL(38, 10), 2))
       WHEN round(-0.004::DECIMAL(38, 10), 2) < 0 THEN '(' || printf('%.2f', abs(round(-0.004::DECIMAL(38, 10), 2))) || ')' ELSE 'z' END,
  CAST(round(0::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  CAST(round(-1::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  '',
  CAST(abs(round(-2::DECIMAL(38, 10), 0))::DECIMAL(38, 0) AS VARCHAR),
  '(' || CAST(abs(round(-2::DECIMAL(38, 10), 0))::DECIMAL(38, 0) AS VARCHAR) || ')',
  CAST(round(5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  coalesce(CAST(NULL AS VARCHAR), '')
