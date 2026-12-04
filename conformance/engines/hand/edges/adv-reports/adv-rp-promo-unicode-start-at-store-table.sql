-- sales and lines per Store name (the blank row with the unknown store keys), from "Paris Bercy" on
WITH c AS (
  SELECT st.Store, SUM(s.Quantity * s."Unit Price") AS amt, COUNT(*) AS lines
  FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  GROUP BY st.Store
)
SELECT * FROM c WHERE Store COLLATE en_us >= 'Paris Bercy'
ORDER BY Store COLLATE en_us
