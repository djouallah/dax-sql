-- Returns of Road Bike and Helmet in November: none, no row when blank.
SELECT m0 FROM (SELECT sum(x.ReturnQty) AS m0 FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey
                JOIN "Date" d ON d."Date" = x."Date" WHERE p.Name IN ('Road Bike', 'Helmet') AND d.Month = 11)
WHERE m0 IS NOT NULL
