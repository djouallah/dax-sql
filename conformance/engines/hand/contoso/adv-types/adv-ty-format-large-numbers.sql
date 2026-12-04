-- FORMAT of large numbers: whole numbers exact as 64-bit integers; a double past 1E15 written out with
-- "0", as E+nn in General Number; decimals beyond the 15 significant digits are zeros
SELECT
  CAST(9007199254740993::BIGINT AS VARCHAR),
  format('{:,}', 123456789012345678::BIGINT),
  printf('%.0f', 1E21::DOUBLE),
  CASE WHEN -1E15 < 0 THEN '-' ELSE '' END || format('{:,.2f}', abs(-1E15::DOUBLE)),
  printf('%.15G', 1E21::DOUBLE),
  CAST(CAST(printf('%.15G', 123456789.123456789::DOUBLE) AS DECIMAL(38, 9)) AS VARCHAR),
  printf('%.10f', 1E-7::DOUBLE)
