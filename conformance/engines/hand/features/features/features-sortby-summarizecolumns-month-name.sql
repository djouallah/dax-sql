SELECT d."Month Name", SUM(x."Amount") FROM "Date" d JOIN "Sales" x USING ("Date") GROUP BY ALL ORDER BY 1;
SELECT d."Month Name", d."Month Number", SUM(x."Amount") FROM "Date" d JOIN "Sales" x USING ("Date") GROUP BY ALL ORDER BY 2
