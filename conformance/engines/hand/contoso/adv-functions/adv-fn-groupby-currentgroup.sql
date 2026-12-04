-- GROUPBY over Product's rows by color
SELECT Color, max(Price), count(Name), sum(Price * 2) FROM Product GROUP BY Color ORDER BY Color
