-- StoreProfile filters Store (one to one, both ways), Store filters Sales. StoreProfile's blank row
-- (blank Format) holds the stores without a profile, and with Store's blank row the sales of store
-- keys matching no store
WITH s AS (
  SELECT sp.Format, sp.StoreKey AS pk, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
)
SELECT
  SUM(amt) FILTER (WHERE Format IS NULL OR Format = ''),
  SUM(amt) FILTER (WHERE Format IS NULL),
  SUM(amt) FILTER (WHERE Format = ''),
  SUM(amt) FILTER (WHERE Format = 'Flagship'),
  (SELECT NULLIF(COUNT(*), 0) FROM Store st JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey WHERE sp.Format = 'Flagship')
FROM s
