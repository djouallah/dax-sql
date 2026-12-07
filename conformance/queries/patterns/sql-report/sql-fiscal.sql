-- note: fiscal year to date of sales and budget
SELECT 'Date'[Fiscal Year], 'Date'[Fiscal Quarter], AGG("Sales Fiscal YTD") AS ytd, AGG("Budget Fiscal YTD") AS budget_ytd FROM model GROUP BY ALL
