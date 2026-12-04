SELECT "Date", sum(ReturnQty) FROM Returns GROUP BY ROLLUP ("Date") ORDER BY "Date" IS NULL, "Date"
