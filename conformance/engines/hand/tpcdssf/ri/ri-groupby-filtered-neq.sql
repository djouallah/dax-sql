-- <> on customer_demographics passes on its ghost; by year with date's ghost group
select d.d_year, count(*) from store_sales s
left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1
left join customer_demographics cd on s.ss_cdemo_sk = cd.cd_demo_sk
where cd.cd_demo_sk is null or coalesce(cd.cd_marital_status, '') <> 'M'
group by d.d_year
