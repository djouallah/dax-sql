-- a double as text: up to 15 significant digits, fixed, scientific (E+15) from 1E15;
-- a fixed decimal as text: no trailing zeros; ROUND half away from zero
WITH p AS (
  SELECT ProductKey AS k, Weight AS w, "List Price" AS lp,
    CASE WHEN Weight = 0 OR Weight IS NULL THEN 0 ELSE CAST(floor(log10(abs(Weight))) AS INTEGER) END AS e
  FROM Product WHERE ProductKey IN (3, 5, 12, 13, 14, 15)
),
t AS (
  SELECT k, w, lp,
    CASE WHEN w IS NULL THEN ''
         WHEN w = 0 THEN '0'
         WHEN e >= 15 THEN
           regexp_replace(regexp_replace(format('{:.14f}', w / pow(10, e)), '0+$', ''), '\.$', '')
           || 'E' || CASE WHEN e < 0 THEN '-' ELSE '+' END || lpad(CAST(abs(e) AS VARCHAR), 2, '0')
         ELSE regexp_replace(regexp_replace(format('{:.{}f}', w, greatest(0, 14 - e)), '(\.\d*?)0+$', '\1'), '\.$', '')
    END AS wt
  FROM p
)
SELECT k, wt, round(w, 6),
  CASE WHEN lp = round(lp) THEN CAST(CAST(lp AS BIGINT) AS VARCHAR) ELSE rtrim(CAST(lp AS VARCHAR), '0') END,
  wt
FROM t
ORDER BY k
