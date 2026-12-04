-- Lines and sales by the year of the delivery date.
SELECT d."Year", COUNT(*), SUM(s."Quantity" * s."Net Price")
FROM "Sales" s JOIN "Date" d ON d."Date" = s."Delivery Date"
GROUP BY d."Year" ORDER BY d."Year"
