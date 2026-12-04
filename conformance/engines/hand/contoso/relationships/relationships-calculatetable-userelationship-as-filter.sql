-- ship: the filter is Sales' expanded rows shipped in 2024, their Date columns the ship date's; under
-- the active relationship a sale's Date row is its order date's, so a sale passes only when the two agree.
-- order: the sales ordered in 2024.
SELECT (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.ShipDate JOIN "Date" o ON o."Date" = s.OrderDate
        WHERE d."Year" = 2024 AND o."Date" = d."Date"),
       (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" = 2024)
