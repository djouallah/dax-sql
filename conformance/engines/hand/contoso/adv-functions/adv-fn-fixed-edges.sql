-- FIXED: rounds half away from zero to the decimals (2 by default, negative: left of the point),
-- thousands separators unless no_commas; a blank is 0
SELECT
  format('{:,.2f}', round(1234.567::DECIMAL(18,3), 2)),
  format('{:,.0f}', round(1234.567::DECIMAL(18,3), -2)),
  format('{:.1f}', round(1234567.891::DECIMAL(18,3), 1)),
  format('{:,.0f}', round(2.5::DECIMAL(18,3), 0)),
  format('{:,.0f}', round(-2.5::DECIMAL(18,3), 0)),
  format('{:,.2f}', round(-0.004::DECIMAL(18,3), 2) + 0),
  format('{:,.2f}', round(coalesce(NULL, 0)::DECIMAL(18,3), 2)),
  format('{:,.2f}', round(1E+15::DECIMAL(20,2), 2))
