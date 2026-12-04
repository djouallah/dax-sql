SELECT (SELECT count(*) FROM Product), (SELECT count(*) FROM Product WHERE Price > 100)
