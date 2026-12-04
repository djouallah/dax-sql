-- per brand (null brand and Product's blank row for unmatched keys are one blank brand); a fixed
-- decimal times or divided by a number stays a fixed decimal (4 places, per row)
WITH s AS (
  SELECT p.Brand, s.Quantity AS q, s."Unit Price" AS up, s."Unit Cost" AS uc, s.Discount AS d
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
g AS (
  SELECT Brand, sum(q * uc) AS cost, sum(CAST(uc * d AS DECIMAL(18, 4))) AS disc,
    sum(q * up) - sum(q * uc) AS margin,
    CAST(sum(q * uc) / NULLIF(sum(q), 0) AS DECIMAL(18, 4)) AS perunit
  FROM s GROUP BY Brand
)
SELECT Brand, cost, disc, margin, perunit FROM g
WHERE cost IS NOT NULL OR disc IS NOT NULL OR margin IS NOT NULL OR perunit IS NOT NULL
ORDER BY Brand COLLATE en_us NULLS FIRST
