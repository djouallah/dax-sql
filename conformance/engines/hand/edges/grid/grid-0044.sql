SELECT StoreKey, SUM(Quantity * "Unit Price") AS v FROM Sales WHERE COALESCE(StoreKey, '') <> 'XXX-99' AND COALESCE(StoreKey, '') <> 'PAR-02' GROUP BY StoreKey
