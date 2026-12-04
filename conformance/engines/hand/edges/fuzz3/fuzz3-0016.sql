-- TOPN(3, SUMMARIZECOLUMNS('Store'[Store], MAX('Sales'[Unit Price])), m0 ASC): ties kept
WITH m AS (
  SELECT st.Store, MAX(x."Unit Price") AS m0
  FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  GROUP BY st.Store
)
SELECT Store, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 ASC) AS r FROM m WHERE m0 IS NOT NULL) WHERE r <= 3
