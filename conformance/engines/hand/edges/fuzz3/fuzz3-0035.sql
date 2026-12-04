-- a filter on Date[Weekend] does not reach Product: COUNTROWS(Product) is every product
SELECT nullif(count(*), 0) FROM Product
