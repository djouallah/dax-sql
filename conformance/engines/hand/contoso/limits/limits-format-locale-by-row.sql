-- FORMAT "#,##0.00" in fr-FR (no-break space groups, decimal comma) above 100, en-US otherwise
SELECT Name,
       CASE WHEN Price > 100
            THEN replace(replace(replace(format('{:,.2f}', Price), ',', '#'), '.', ','), '#', chr(160))
            ELSE format('{:,.2f}', Price) END
FROM Product
ORDER BY Name
