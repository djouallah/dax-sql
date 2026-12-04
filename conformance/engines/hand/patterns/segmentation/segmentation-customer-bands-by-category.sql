-- Per category and band: customers whose sales in the category fall in the band, and their sales.
WITH cs AS (SELECT k.Category, s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
            FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
            JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category k ON k.CategoryKey = sc.CategoryKey
            GROUP BY ALL)
SELECT cs.Category, g.Segment, count(*), sum(cs.s)
FROM cs JOIN Segments g ON cs.s >= g."Min Sales" AND cs.s < g."Max Sales"
GROUP BY ALL
