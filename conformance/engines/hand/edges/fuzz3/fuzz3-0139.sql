-- SUMMARIZECOLUMNS(Product[Product], Product[Color], Customer[Segment], Weekend <> TRUE (FALSE or
-- blank), Product in {"Desk Fan ", "Free Sample"}, SUMX(SUMMARIZE(Sales, Format), MIN(Discount))):
-- MIN has no context transition: the context's min discount once per format of the context's sales.
WITH s AS (
  SELECT x.*, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost, x.Quantity * p.Weight AS wt,
    c.CustomerKey AS ck, p.Product, p.Brand, p.Color, c.Segment, c.City, st.Store, sp.Format, co.Country, r.Region,
    d."Date" AS dk, d.Year, d.Quarter, d.Month, d.Weekend
  FROM Sales x
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = co.RegionKey
  LEFT JOIN "Date" d ON d."Date" = x."Order Date"
),
g AS (
  SELECT p.Product, p.Color, sg.Segment
  FROM (SELECT DISTINCT Product, Color FROM Product WHERE Product IN ('Desk Fan ', 'Free Sample')) p,
       (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL) sg
),
m AS (
  SELECT g.Product, g.Color, g.Segment,
    (SELECT count(DISTINCT coalesce(Format, chr(1))) * min(Discount) FROM s
     WHERE s.Product IS NOT DISTINCT FROM g.Product AND s.Color IS NOT DISTINCT FROM g.Color
       AND s.Segment IS NOT DISTINCT FROM g.Segment AND (s.Weekend IS NULL OR NOT s.Weekend)) AS m0
  FROM g
)
SELECT * FROM m WHERE m0 IS NOT NULL
