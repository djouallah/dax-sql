-- Each price (the blank row's included) with the customer count.
SELECT pr.Price, abs((SELECT count(*) FROM Customer)) FROM (SELECT DISTINCT Price FROM Product UNION SELECT NULL) pr
