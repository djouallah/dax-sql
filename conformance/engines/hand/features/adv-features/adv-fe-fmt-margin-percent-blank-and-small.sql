-- Margin %'s format string by its own value (ABS(BLANK) < 0.1: "0.00%"); the query measure has no
-- format string, so FORMAT gives the general number: 15 significant digits, fixed when that needs
-- at most 15 decimals, else scientific (d.dddE-xx)
WITH p AS (SELECT "ProductKey", "Product" FROM "Product" UNION ALL SELECT NULL, NULL),
a AS (SELECT "ProductKey", sum("Amount") AS amt, sum("Cost") AS cost FROM "Sales" GROUP BY ALL),
m AS (SELECT p."Product", CASE WHEN a.amt IS NULL OR a.amt = 0 THEN NULL ELSE ((a.amt - coalesce(a.cost, 0)) / a.amt)::DOUBLE END AS m
      FROM p LEFT JOIN a USING ("ProductKey")),
t AS (SELECT *, m / 10 AS x FROM m),
g1 AS (SELECT *, CASE WHEN x IS NOT NULL AND x <> 0 THEN floor(log10(abs(x)))::INT END AS e FROM t),
g2 AS (SELECT *, rtrim(rtrim(format('{:.14f}', round(abs(x) / 10 ^ e, 14)), '0'), '.') AS mant FROM g1),
g3 AS (SELECT *, greatest(length(replace(mant, '.', '')) - 1 - e, 0) AS dec FROM g2)
SELECT "Product", m,
  CASE WHEN abs(coalesce(m, 0)) < 0.1 THEN '0.00%' ELSE '0%' END AS fs,
  CASE WHEN x IS NULL THEN ''
       WHEN x = 0 THEN '0'
       WHEN e < 15 AND dec <= 15 THEN format('{:.{}f}', x, dec)
       ELSE CASE WHEN x < 0 THEN '-' ELSE '' END || mant || 'E' || CASE WHEN e < 0 THEN '-' ELSE '+' END || lpad(abs(e)::VARCHAR, 2, '0') END AS tenth
FROM g3 ORDER BY "Product" NULLS FIRST
