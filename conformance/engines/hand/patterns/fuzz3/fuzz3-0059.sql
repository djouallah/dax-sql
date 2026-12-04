SELECT d."Day Name", d.Month, max(i."On Hand")
FROM Inventory i JOIN "Date" d ON d."Date" = i."Date"
GROUP BY ALL
