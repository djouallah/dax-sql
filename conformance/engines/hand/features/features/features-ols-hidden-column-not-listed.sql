-- the Sales columns but Cost, and the table's RowNumber column (its fixed name in the engine)
SELECT * FROM (VALUES ('Date'), ('ProductKey'), ('StoreKey'), ('Quantity'), ('Amount'), ('RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61')) t(c) ORDER BY lower(c)
