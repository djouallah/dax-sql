-- No filter: TOTALYTD runs to the calendar's last date, in its year; DATEADD(-1 WEEK) moves every week of the
-- calendar back one (by the order of its weeks), so every week but the last. Sales YTD and Sales PW have no
-- format string (SELECTEDMEASUREFORMATSTRING is blank): FORMAT gives the general number, 15 significant
-- digits, fixed when that needs at most 15 decimals. Share of Parent with nothing in scope is 1.
WITH d AS (SELECT "Date", "Year", "Week", dense_rank() OVER (ORDER BY "Week") AS wk FROM "Date"),
s AS (SELECT d.*, x.amt FROM d LEFT JOIN (SELECT "Date", sum("Amount")::DOUBLE AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
v AS (SELECT
  (SELECT sum(amt) FROM s WHERE "Year" = (SELECT "Year" FROM d ORDER BY "Date" DESC LIMIT 1)) AS ytd,
  (SELECT sum(amt) FROM s WHERE wk < (SELECT max(wk) FROM d)) AS pw,
  (SELECT sum("Amount")::DOUBLE - sum("Cost")::DOUBLE FROM "Sales") AS margin,
  1.0::DOUBLE AS share),
g0 AS (SELECT 'ytd' AS k, ytd AS x FROM v UNION ALL SELECT 'pw', pw FROM v),
g1 AS (SELECT *, CASE WHEN x IS NOT NULL AND x <> 0 THEN floor(log10(abs(x)))::INT END AS e FROM g0),
g2 AS (SELECT *, rtrim(rtrim(format('{:.14f}', round(abs(x) / 10 ^ e, 14)), '0'), '.') AS mant FROM g1),
g3 AS (SELECT *, greatest(length(replace(mant, '.', '')) - 1 - e, 0) AS dec FROM g2),
g AS (SELECT k, CASE WHEN x IS NULL THEN ''
       WHEN x = 0 THEN '0'
       WHEN e < 15 AND dec <= 15 THEN format('{:.{}f}', x, dec)
       ELSE CASE WHEN x < 0 THEN '-' ELSE '' END || mant || 'E' || CASE WHEN e < 0 THEN '-' ELSE '+' END || lpad(abs(e)::VARCHAR, 2, '0') END AS txt
      FROM g3)
SELECT NULL::VARCHAR AS ytd_format,
  (SELECT txt FROM g WHERE k = 'ytd') AS ytd_formatted,
  (SELECT txt FROM g WHERE k = 'pw') AS pw_formatted,
  format('{:,.2f}', round(margin, 2)) AS margin_formatted,
  format('{:.2f}', round(share * 100, 2)) || '%' AS share_formatted
FROM v
