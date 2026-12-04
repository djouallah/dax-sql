-- Role Europe: Region = "Europe" reaches Country, Store and Sales (sales of no visible store are
-- gone). TOPN(3, ADDCOLUMNS(VALUES('Country'[Country]), TOTALYTD(AVERAGEX(VALUES(Product),
-- [Total Quantity]), 'Date'[Date])), m0 DESC, Country ASC): per visible country, in the calendar's
-- last year, the average over product names (blank: no name or no known product) of their
-- quantity, blank quantities left out.
WITH co AS (
  SELECT co.CountryKey, co.Country FROM Country co JOIN Region r ON r.RegionKey = co.RegionKey WHERE r.Region = 'Europe'
),
ly AS (SELECT year(MAX("Date")) AS y FROM "Date"),
s AS (
  SELECT st.CountryKey, p.Product, x.Quantity
  FROM Sales x JOIN Store st ON st.StoreKey = x.StoreKey
  JOIN "Date" d ON d."Date" = x."Order Date"
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  WHERE d.Year = (SELECT y FROM ly)
),
pq AS (SELECT CountryKey, Product, SUM(Quantity) AS q FROM s GROUP BY CountryKey, Product),
m AS (
  SELECT co.Country, (SELECT AVG(q) FROM pq WHERE pq.CountryKey = co.CountryKey AND q IS NOT NULL) AS m0
  FROM co
)
SELECT Country, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Country ASC NULLS FIRST) AS r FROM m) WHERE r <= 3
