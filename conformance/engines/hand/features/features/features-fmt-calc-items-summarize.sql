-- every Fmt item over Sales Local, Sales Short and Total Quantity in Japan: Value the measure, Format
-- String its format string (Sales Local's by the country, Sales Short's by its magnitude, Total
-- Quantity's static), Formatted the value in it, Thousands the value / 1000 (a fixed decimal keeps
-- four places)
WITH fmt AS (SELECT * FROM (VALUES ('Value', 0), ('Format String', 1), ('Formatted', 2), ('Thousands', 3)) v(fmt, ord)),
a AS (
  SELECT SUM(s.Amount) AS amt, SUM(s.Quantity) AS qty
  FROM Sales AS s JOIN Store AS st ON st.StoreKey = s.StoreKey WHERE st.Country = 'Japan'
), f AS (
  SELECT amt, qty,
    CASE (SELECT CASE WHEN count(DISTINCT Country) = 1 THEN max(Country) END FROM Store WHERE Country = 'Japan')
      WHEN 'France' THEN '#,##0.00 €' WHEN 'Germany' THEN '#,##0.00 €' WHEN 'Japan' THEN '¥#,##0' ELSE '#,##0.00' END AS lfs,
    CASE WHEN amt >= 1000000 THEN '#,##0,,.0M' WHEN amt >= 1000 THEN '#,##0,.0K' ELSE '#,##0' END AS sfs,
    '#,##0' AS qfs
  FROM a
), x AS (
  SELECT f.*,
    CASE WHEN amt IS NULL THEN ''
         WHEN lfs = '¥#,##0' THEN '¥' || format('{:,.0f}', CAST(round(amt, 0) AS DOUBLE))
         WHEN lfs = '#,##0.00 €' THEN format('{:,.2f}', CAST(round(amt, 2) AS DOUBLE)) || ' €'
         ELSE format('{:,.2f}', CAST(round(amt, 2) AS DOUBLE)) END AS lf,
    CASE WHEN amt IS NULL THEN ''
         WHEN sfs = '#,##0,,.0M' THEN format('{:,.1f}', CAST(round(amt / 1000000, 1) AS DOUBLE)) || 'M'
         WHEN sfs = '#,##0,.0K' THEN format('{:,.1f}', CAST(round(amt / 1000, 1) AS DOUBLE)) || 'K'
         ELSE format('{:,.0f}', CAST(round(amt, 0) AS DOUBLE)) END AS sf,
    CASE WHEN qty IS NULL THEN '' ELSE format('{:,d}', qty) END AS qf
  FROM f
)
SELECT fmt.ord, fmt.fmt,
  CASE fmt.ord WHEN 0 THEN CAST(amt AS DOUBLE)::VARIANT WHEN 1 THEN lfs::VARIANT WHEN 2 THEN lf::VARIANT
    ELSE CAST(round(CAST(amt / 1000 AS DECIMAL(24, 8)), 4) AS DOUBLE)::VARIANT END AS local_,
  CASE fmt.ord WHEN 0 THEN CAST(amt AS DOUBLE)::VARIANT WHEN 1 THEN sfs::VARIANT WHEN 2 THEN sf::VARIANT
    ELSE CAST(round(CAST(amt / 1000 AS DECIMAL(24, 8)), 4) AS DOUBLE)::VARIANT END AS short,
  CASE fmt.ord WHEN 0 THEN qty::VARIANT WHEN 1 THEN qfs::VARIANT WHEN 2 THEN qf::VARIANT
    ELSE (qty / 1000)::VARIANT END AS quantity
FROM fmt CROSS JOIN x
ORDER BY fmt.ord
