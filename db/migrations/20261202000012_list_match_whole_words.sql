-- List helper: score whole words, so a short term no longer matches part of an
-- unrelated name ("probe" -> "Epex Pro", "curette" -> "Light Cure").
-- score = 0.6 x strict word similarity + 0.4 x share of the term's words found in the name.
create or replace function public.match_list(p_terms text[])
returns table (idx int, product_id uuid, score real)
language sql stable security invoker
set search_path = public
as $$
  select t.idx::int, m.id, m.score
    from unnest(p_terms) with ordinality as t(term, idx)
    cross join lateral (
      select x.id, x.score from (
        select c.id, c.in_stock, c.sales_count,
               (0.6 * strict_word_similarity(t.term, c.search_text)
                + 0.4 * coalesce((select avg(case when c.search_text like '%' || w || '%' then 1 else 0 end)
                                    from regexp_split_to_table(t.term, ' ') w where length(w) > 1), 0))::real as score
          from catalog_products c
         where c.is_published
      ) x
      where x.score >= 0.35
      order by x.score desc, x.in_stock desc, x.sales_count desc nulls last
      limit 6
    ) m
   where length(t.term) >= 2
$$;
