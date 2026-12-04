-- FORMAT with the named number formats: General Number (15 significant digits), Currency ($, groups,
-- 2 decimals, negative in parentheses), Fixed, Standard, Percent, Scientific, and Yes/No,
-- True/False, On/Off (zero is No/False/Off)
SELECT
  printf('%.15G', 12345.67::DOUBLE),
  CASE WHEN 12345.67 < 0 THEN '($' || format('{:,.2f}', abs(12345.67)::DOUBLE) || ')' ELSE '$' || format('{:,.2f}', 12345.67::DOUBLE) END,
  printf('%.2f', 12345.67::DOUBLE),
  format('{:,.2f}', 12345.67::DOUBLE),
  printf('%.2f', 12345.67::DOUBLE * 100) || '%',
  printf('%.2E', 12345.67::DOUBLE),
  CASE WHEN -12345.67 < 0 THEN '($' || format('{:,.2f}', abs(-12345.67)::DOUBLE) || ')' ELSE '$' || format('{:,.2f}', -12345.67::DOUBLE) END,
  CASE WHEN 0 <> 0 THEN 'Yes' ELSE 'No' END,
  CASE WHEN 3 <> 0 THEN 'True' ELSE 'False' END,
  CASE WHEN 0 <> 0 THEN 'On' ELSE 'Off' END,
  CASE WHEN true THEN 'Yes' ELSE 'No' END,
  printf('%.15G', 1e20::DOUBLE),
  printf('%.15G', 0.1::DOUBLE + 0.2::DOUBLE),
  printf('%.15G', 12345::DOUBLE)
