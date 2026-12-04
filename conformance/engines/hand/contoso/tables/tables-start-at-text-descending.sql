-- VALUES(Product[Name]) (the blank row's too, sorting first) descending from Cap.
SELECT Name FROM (SELECT DISTINCT Name FROM Product UNION SELECT NULL) WHERE coalesce(lower(Name), '') <= lower('Cap') ORDER BY lower(Name) DESC NULLS LAST
