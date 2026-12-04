-- m0 = DIVIDE(AVERAGEX(VALUES(quarter), DISTINCTCOUNT(city)), LEN(stores of the region joined by ','))
-- No CALCULATE around DISTINCTCOUNT: no context transition, so the average over the quarters is the
-- distinct count of customer cities in the (color, region) context (Customer cross-filtered by Sales;
-- its blank row, for keys Customer lacks, is not among the cross-filtered rows).
with s as (
  select p.Color, r.Region, c.City
  from Sales s
  left join Product p on p.ProductKey = s.ProductKey
  join Store st on st.StoreKey = s.StoreKey
  join Country co on co.CountryKey = st.CountryKey
  join Region r on r.RegionKey = co.RegionKey
  join Customer c on c.CustomerKey = s.CustomerKey
),
num as (
  select Color, Region,
         count(distinct City) + max(case when City is null then 1 else 0 end) as a
  from s group by all
),
den as (
  select x.RegionKey, sum(length(x.Store)) + count(*) - 1 as l
  from (select distinct co.RegionKey, st.Store from Store st join Country co on co.CountryKey = st.CountryKey) x
  group by x.RegionKey
)
select n.Color, n.Region, n.a::double / d.l as m0
from num n join Region r on r.Region = n.Region join den d on d.RegionKey = r.RegionKey
where d.l <> 0 and (select count(*) from "Date") > 0
