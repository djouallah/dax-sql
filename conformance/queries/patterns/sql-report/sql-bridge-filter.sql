-- note: a filter on the bridge's account type, groups by country
SELECT Customer.Country, AGG("Sales Amount") AS sales, AGG(Customers) AS customers FROM model WHERE Account."Account Type" = 'Joint' GROUP BY ALL
