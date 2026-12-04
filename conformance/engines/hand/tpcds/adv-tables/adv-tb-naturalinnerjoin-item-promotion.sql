-- Items joined to promotions on the item key.
SELECT i.i_item_sk AS k, i.i_brand, p.p_promo_name
FROM item i JOIN promotion p ON p.p_item_sk = i.i_item_sk
ORDER BY k, p.p_promo_name
