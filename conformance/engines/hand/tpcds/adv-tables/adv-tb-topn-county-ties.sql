-- Counties with the top 2 store counts, ties at the cut kept.
SELECT s_county FROM store GROUP BY s_county
QUALIFY rank() OVER (ORDER BY count(*) DESC) <= 2
ORDER BY s_county
