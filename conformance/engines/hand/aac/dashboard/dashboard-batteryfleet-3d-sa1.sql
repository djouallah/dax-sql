-- Registered units, MW and MWh of the batteries (COUNTROWS of no rows is blank).
SELECT nullif(count(*), 0), sum(RegCapMW), sum(StorageMWh) FROM dim_duid WHERE Storage AND Region = 'SA1'
