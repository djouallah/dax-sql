-- fixed decimals as text: no trailing zeros; 0.00 and Currency (en-US) rounded half away from zero
SELECT ProductKey,
  format('{:.2f}', round("List Price", 2)),
  '$' || format('{:,.2f}', round("List Price", 2)),
  CASE WHEN "List Price" = round("List Price") THEN CAST(CAST("List Price" AS BIGINT) AS VARCHAR)
       ELSE rtrim(CAST("List Price" AS VARCHAR), '0') END,
  CASE WHEN "List Price" = round("List Price") THEN CAST(CAST("List Price" AS BIGINT) AS VARCHAR)
       ELSE rtrim(CAST("List Price" AS VARCHAR), '0') END
FROM Product
ORDER BY ProductKey
