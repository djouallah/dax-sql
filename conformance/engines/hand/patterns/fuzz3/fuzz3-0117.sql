-- Color x category x currency, with the country Germany only (in {zz-none, Germany} and in
-- {Germany, United States}); rows with a measure.
-- m0: MIN(Sales[Quantity]) in FILTER over countries has no context transition: one value for every
-- product, and the countries kept are at most the one filtered (Germany), never more than 1: blank.
-- m1: the sales on or before the Date table's last date.
WITH co AS (SELECT Country FROM Customer WHERE Country IN ('zz-none', 'Germany') AND Country IN ('Germany', 'United States')),
     s AS (SELECT p.Color, c.Category, cu.Currency, s.*
           FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
           JOIN Category c ON c.CategoryKey = sc.CategoryKey JOIN Currency cu USING (CurrencyCode)
           JOIN Customer k USING (CustomerKey) WHERE k.Country IN (SELECT Country FROM co)),
     ncountry AS (SELECT count(DISTINCT Country) AS n FROM co),
     r AS (SELECT Color, Category, Currency,
                  CASE WHEN (CASE WHEN min(Quantity) > 1 THEN (SELECT n FROM ncountry) ELSE 0 END) > 1
                       THEN count(DISTINCT ProductKey) END AS m0,
                  sum(Quantity * "Net Price") FILTER (WHERE "Order Date" <= (SELECT max("Date") FROM "Date")) AS m1
           FROM s GROUP BY ALL)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
