-- Cities (blank row too) where DISTINCTCOUNT(Date[Quarter]) (unfiltered) exceeds 100.
WITH ci AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL)
SELECT (SELECT nullif(count(*), 0) FROM ci WHERE (SELECT count(DISTINCT Quarter) FROM "Date") > 100)
