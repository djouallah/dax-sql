WITH u AS (SELECT 'caller@oracle.invalid' AS me),
st AS (SELECT "Store".* FROM "Store", u WHERE "Owner UPN" = me OR "Owner UPN" = '*'),
s AS (SELECT st."Country", st."City", x."Amount", x."Date" FROM st JOIN "Sales" x USING ("StoreKey")),
mx AS (SELECT MAX("Date") AS maxd FROM "Date"),
r AS (SELECT "Country", "City", grouping("Country") = 1 AS gt, grouping("City") = 1 AS t1,
             SUM("Amount") AS sales,
             SUM("Amount") FILTER (WHERE year(s."Date") = (SELECT "Year" FROM "Date" WHERE "Date" = (SELECT maxd FROM mx))
                                    AND s."Date" <= (SELECT maxd FROM mx)) AS ytd
      FROM s GROUP BY ROLLUP ("Country", "City"))
SELECT "Country", "City", gt, t1, sales, ytd FROM r WHERE sales IS NOT NULL OR ytd IS NOT NULL
ORDER BY gt DESC, "Country", t1 DESC, "City"
