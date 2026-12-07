-- note: a day filter on a month-grain many-to-many budget
SELECT Category.Category, AGG("Budget Amount") AS budget, AGG("Sales Amount") AS sales FROM model WHERE 'Date'[Date] BETWEEN DATE '2023-03-10' AND DATE '2023-04-05' GROUP BY ALL
