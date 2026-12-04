-- FORMAT "Currency" by culture (.NET culture data): en-GB -£n,nnn.nn; ja-JP -¥n,nnn (no decimals);
-- fr-FR n nnn,nn € (no-break space groups); es-ES n.nnn,nn €
WITH v AS (SELECT -1234.5::DECIMAL(38, 10) AS neg, 1234.5::DECIMAL(38, 10) AS pos)
SELECT
  CASE WHEN neg < 0 THEN '-' ELSE '' END || '£' || format('{:,.2f}', abs(round(neg, 2))),
  CASE WHEN neg < 0 THEN '-' ELSE '' END || chr(165) || format('{:,.0f}', abs(round(neg, 0))),
  replace(replace(replace(format('{:,.2f}', round(pos, 2)), ',', '|'), '.', ','), '|', chr(160)) || ' €',
  replace(replace(replace(format('{:,.2f}', round(pos, 2)), ',', '|'), '.', ','), '|', '.') || ' €'
FROM v
