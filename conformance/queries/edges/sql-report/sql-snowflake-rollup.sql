-- note: subtotals over a snowflake: region, country
SELECT Region.Region, Country.Country, AGG("Sales Amount") AS sales, AGG("Margin %") AS margin, GROUPING(Country.Country) AS region_total
FROM model GROUP BY Region.Region, ROLLUP(Country.Country)
