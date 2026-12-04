-- Two roles: what one hides the other shows, so both objects are there.
SELECT (SELECT max(Price) FROM Product) AS p, (SELECT count(*) FROM Returns) AS r
