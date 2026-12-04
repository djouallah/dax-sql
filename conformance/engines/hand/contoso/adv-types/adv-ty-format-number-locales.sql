-- numbers by culture (.NET culture data): en-GB £, ja-JP ¥ with no decimals, fr-CH and fr-FR
-- no-break space groups and decimal comma, fr-FR percent n,nn%, de-DE -n.nnn,nn €, de-DE decimal comma;
-- a custom pattern groups by thousands whatever the culture (en-IN)
WITH v AS (SELECT 1234.5::DECIMAL(38, 10) AS x)
SELECT
  '£' || format('{:,.2f}', round(x, 2)),
  chr(165) || format('{:,.0f}', round(x, 0)),
  replace(replace(replace(format('{:,.2f}', round(x, 2)), ',', '|'), '.', ','), '|', chr(160)),
  replace(printf('%.2f', round(0.25::DECIMAL(38, 10) * 100, 2)), '.', ',') || '%',
  CASE WHEN -x < 0 THEN '-' ELSE '' END || replace(replace(replace(format('{:,.2f}', abs(round(-x, 2))), ',', '|'), '.', ','), '|', '.') || ' €',
  replace(CAST(x::DOUBLE AS VARCHAR), '.', ','),
  format('{:,.1f}', round(1234567.5::DECIMAL(38, 10), 1))
FROM v
