-- FORMAT rounds the decimal value half away from zero; a value that rounds to zero has no minus sign
SELECT
  CAST(round(-0.4::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  CAST(round(-0.004::DECIMAL(38, 10), 2)::DECIMAL(38, 2) AS VARCHAR),
  CAST(round(-0.5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  CAST(round(0.5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  CAST(round(1.5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  CAST(round(0.125::DECIMAL(38, 10), 2)::DECIMAL(38, 2) AS VARCHAR),
  CAST(round(0.375::DECIMAL(38, 10), 2)::DECIMAL(38, 2) AS VARCHAR),
  CAST(round(-0.125::DECIMAL(38, 10), 2)::DECIMAL(38, 2) AS VARCHAR),
  printf('%.2E', 1E-20::DOUBLE),
  CAST(round(-0.0::DECIMAL(38, 10), 1)::DECIMAL(38, 1) AS VARCHAR),
  CAST(round(2.675::DECIMAL(38, 10), 2)::DECIMAL(38, 2) AS VARCHAR),
  format('{:,.2f}', round(1.005::DECIMAL(38, 10), 2))
