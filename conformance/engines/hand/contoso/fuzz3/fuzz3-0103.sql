SELECT (SELECT sum(ReturnQty) FROM Returns WHERE "Date" = DATE '2023-08-10' AND "Date" IN (SELECT "Date" FROM "Date"))
