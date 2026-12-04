SELECT st."Country", SUM(x."Amount"), SUM(x."Quantity")
FROM "Store" st JOIN "Sales" x USING ("StoreKey")
GROUP BY ALL HAVING SUM(x."Amount") IS NOT NULL OR SUM(x."Quantity") IS NOT NULL
ORDER BY 1
