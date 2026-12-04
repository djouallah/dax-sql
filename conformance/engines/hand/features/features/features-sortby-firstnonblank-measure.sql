WITH m AS (SELECT d."Year", d."Month Name", SUM(x."Amount") AS a
           FROM "Date" d JOIN "Sales" x USING ("Date") GROUP BY ALL)
SELECT "Year", MIN("Month Name"), MAX("Month Name"), arg_min(a, "Month Name")
FROM m WHERE a IS NOT NULL GROUP BY ALL ORDER BY "Year"
