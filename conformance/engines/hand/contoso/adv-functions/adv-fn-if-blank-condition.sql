-- IF: a blank or zero condition is false, any other number true; no else: blank
SELECT
  CASE WHEN coalesce(NULL::DOUBLE, 0) <> 0 THEN 1 ELSE 2 END,
  CASE WHEN 0 <> 0 THEN 1 ELSE 2 END,
  CASE WHEN 0.1 <> 0 THEN 1 ELSE 2 END,
  CASE WHEN -1 <> 0 THEN 1 ELSE 2 END,
  (CASE WHEN false THEN 1 END) IS NULL,
  CASE WHEN coalesce(NULL::DOUBLE, 0) <> 0 THEN 1 ELSE 2 END
