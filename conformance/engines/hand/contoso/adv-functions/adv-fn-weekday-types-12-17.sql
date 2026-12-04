-- type k (12..17): the week starts on ISO day k - 10 (12 = Tuesday ... 17 = Sunday)
SELECT (isodow(DATE '2024-01-01') - 2 + 7) % 7 + 1, (isodow(DATE '2024-01-01') - 3 + 7) % 7 + 1,
       (isodow(DATE '2024-01-01') - 4 + 7) % 7 + 1, (isodow(DATE '2024-01-01') - 5 + 7) % 7 + 1,
       (isodow(DATE '2024-01-01') - 6 + 7) % 7 + 1, (isodow(DATE '2024-01-01') - 7 + 7) % 7 + 1
