-- Sales[Amount] is a fixed decimal (currency, 4 places): Amount / 3 stays one, printed without
-- trailing zeros. Staff[ManagerKey]'s blank prints as empty text.
SELECT (SELECT string_agg(Name, ',') FROM Product WHERE Price > 5000) IS NULL,
       (SELECT string_agg(rtrim(rtrim(CAST(round(Amount::DOUBLE / 3, 4)::DECIMAL(18, 4) AS VARCHAR), '0'), '.'), ';' ORDER BY Amount)
        FROM Sales),
       (SELECT string_agg(coalesce(ManagerKey::VARCHAR, ''), ',' ORDER BY StaffKey) FROM Staff)
