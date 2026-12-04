-- Role Retail: only Retail customers' sales. CALCULATETABLE(SUMMARIZECOLUMNS(Quarter, Format,
-- CALCULATE([Shipped Amount], DATESYTD('Date'[Date]), KEEPFILTERS(Month = 4))), ALL(Year)).
-- Per quarter: DATESYTD of its dates (both years) = January 1 to the quarter's last date in the
-- calendar's last year, kept to April; the sales shipped on those dates, by their store's format
-- (StoreProfile one-to-one with Store: a store with no profile has the blank format).
WITH q AS (SELECT Quarter, MAX("Date") AS last FROM "Date" GROUP BY Quarter),
s AS (
  SELECT sp.Format, x."Ship Date" AS dt, x.Quantity * x."Unit Price" AS amt
  FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = x.StoreKey
  WHERE c.Segment = 'Retail'
),
m AS (
  SELECT q.Quarter, s.Format, SUM(s.amt) AS m0
  FROM q JOIN s ON s.dt BETWEEN make_date(year(q.last), 1, 1) AND q.last
  JOIN "Date" d ON d."Date" = s.dt AND d.Month = 4
  GROUP BY q.Quarter, s.Format
)
SELECT * FROM m WHERE m0 IS NOT NULL
