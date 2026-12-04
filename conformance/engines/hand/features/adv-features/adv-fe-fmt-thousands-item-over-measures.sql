-- Country (with a total) x the Fmt items Thousands and Format String. Thousands divides each
-- measure by 1000 (a fixed decimal stays one: four places); Format String gives each measure's own
-- format string: Total Cost has none (blank), Sales Local's by the one Country in context (none: the
-- default), Margin %'s from its value (blank is 0). The format strings are never blank but Total
-- Cost's, so the blank row of Store (one side of Sales Store) is there under Format String.
WITH c AS (
  SELECT k.Country, false AS t, a.amt, a.cost
  FROM (SELECT DISTINCT Country FROM Store UNION ALL SELECT NULL) AS k
  LEFT JOIN (SELECT st.Country, SUM(s.Amount) AS amt, SUM(s.Cost) AS cost FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey GROUP BY ALL) AS a
    ON a.Country IS NOT DISTINCT FROM k.Country
  UNION ALL SELECT NULL, true, SUM(Amount), SUM(Cost) FROM Sales
), r AS (
  SELECT Country, 'Thousands' AS fmt, t,
    CAST(round(CAST(amt / 1000 AS DECIMAL(24, 8)), 4) AS DOUBLE)::VARIANT AS amount,
    CAST(round(CAST(cost / 1000 AS DECIMAL(24, 8)), 4) AS DOUBLE)::VARIANT AS cost,
    CAST(round(CAST(amt / 1000 AS DECIMAL(24, 8)), 4) AS DOUBLE)::VARIANT AS local_,
    (CAST(amt - cost AS DOUBLE) / amt / 1000)::VARIANT AS margin_pct
  FROM c WHERE amt IS NOT NULL OR cost IS NOT NULL
  UNION ALL
  SELECT Country, 'Format String', t, '#,##0.00'::VARIANT, NULL::VARIANT,
    (CASE WHEN t THEN '#,##0.00' ELSE CASE Country WHEN 'France' THEN '#,##0.00 €' WHEN 'Germany' THEN '#,##0.00 €' WHEN 'Japan' THEN '¥#,##0' ELSE '#,##0.00' END END)::VARIANT,
    (CASE WHEN abs(coalesce((amt - cost) / amt, 0)) < 0.1 THEN '0.00%' ELSE '0%' END)::VARIANT
  FROM c
)
SELECT Country, fmt, t, amount, cost, local_, margin_pct FROM r
ORDER BY t DESC, Country IS NOT NULL, lower(Country), fmt
