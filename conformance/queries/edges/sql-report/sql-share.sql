-- note: a share of the selection by brand under a year filter
SELECT Product.Brand, AGG("Sales Amount") AS sales, AGG("Share In Scope") AS share FROM model WHERE 'Date'[Year] = 2024 GROUP BY ALL
