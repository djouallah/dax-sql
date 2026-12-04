-- A fixed decimal divided by an integer stays a fixed decimal: each row rounded to four places;
-- averages of fixed decimals are fixed decimals too.
SELECT sum(round(Amount / 7, 4)), sum(CAST(round(Amount / 7, 4) AS DECIMAL(18, 4))), round(avg(Amount), 4), round(avg(round(Amount / 3, 4)), 4) FROM Sales
