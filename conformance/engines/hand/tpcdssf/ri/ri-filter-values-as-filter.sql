-- a filter by the whole column (no filter on date_dim) keeps every fact row, the ghost's too
select (select nullif(count(*), 0) from store_sales), (select nullif(count(*), 0) from store_sales), (select nullif(count(*), 0) from store_sales)
