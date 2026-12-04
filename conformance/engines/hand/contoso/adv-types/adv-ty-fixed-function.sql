-- FIXED: rounded half away from zero to the decimals (2 by default), grouped unless no_commas; a value
-- that rounds to zero has no minus sign
SELECT
  format('{:,.1f}', round(1234.567::DECIMAL(38, 10), 1)),
  format('{:,.0f}', round(1234.567::DECIMAL(38, 10), -1)),
  printf('%.2f', round(1234.567::DECIMAL(38, 10), 2)),
  format('{:,.0f}', round(-0.5::DECIMAL(38, 10), 0)),
  format('{:,.0f}', round(2.5::DECIMAL(38, 10), 0)),
  format('{:,.2f}', round(0.125::DECIMAL(38, 10), 2)),
  format('{:,.2f}', round(1234567.891::DECIMAL(38, 10), 2)),
  format('{:,.1f}', round(-1234.5::DECIMAL(38, 10), 1)),
  format('{:,.1f}', round(-0.04::DECIMAL(38, 10), 1) + 0)
