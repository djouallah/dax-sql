-- FORMAT with "General Number", with "" and a number & "": the value's plain text, no separators,
-- no trailing zeros; FORMAT of a blank is "" (never blank), so every Store country, the blank row too
WITH k AS (SELECT DISTINCT Country FROM Store UNION SELECT NULL),
a AS (SELECT st.Country, SUM(s.Amount) AS amt FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey GROUP BY ALL),
v AS (
  SELECT k.Country,
    CASE WHEN a.amt IS NULL THEN ''
         ELSE regexp_replace(regexp_replace(CAST(a.amt AS VARCHAR), '(\.\d*?)0+$', '\1'), '\.$', '') END AS txt
  FROM k LEFT JOIN a ON a.Country IS NOT DISTINCT FROM k.Country
)
SELECT Country, txt AS general, txt AS no_format, txt AS concat FROM v
ORDER BY Country IS NOT NULL, lower(Country)
