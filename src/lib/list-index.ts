/** One row per published product, in the shape list-match.ts searches (IndexProduct). */
export const LIST_INDEX_SQL = `
select c.id, c.slug, coalesce(c.name_en, c.name_ar) as name, c.name_ar, c.brand_name as brand, c.image_url as image,
       c.price::float8 as price, c.compare_at_price::float8 as compare_at_price, c.in_stock, coalesce(c.sales_count, 0) as sales, c.option_names,
       coalesce((select json_agg(json_build_object('id', v.id, 'options', v.options, 'price', public.campaign_price(c.id, v.price)::float8, 'compare_at_price', v.compare_at_price::float8,
                                                   'in_stock', p.allow_backorder or coalesce(v.stock_qty, 1) > 0) order by v.sort_order)
                   from product_variants v where v.product_id = c.id and v.is_active), '[]') as variants,
       array(select category_id::text from product_categories pc where pc.product_id = c.id union select c.primary_category_id::text where c.primary_category_id is not null) as categories
  from catalog_products c join products p on p.id = c.id where c.is_published`;
