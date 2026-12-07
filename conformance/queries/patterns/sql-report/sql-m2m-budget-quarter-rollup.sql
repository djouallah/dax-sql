-- note: subtotals of a many-to-many budget by quarter in year
SELECT 'Date'[Year], 'Date'[Quarter], AGG("Budget Amount") AS budget, GROUPING('Date'[Quarter]) AS year_total
FROM model GROUP BY 'Date'[Year], ROLLUP('Date'[Quarter])
