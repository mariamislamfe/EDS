-- =====================================================================
-- List helper: a student pastes (or photographs) their university list and
-- every line is matched to products by fuzzy text search. No AI, no cost.
--   list_norm()      lower-case, unaccent, unify Arabic letter forms
--   list_aliases     words the shop teaches it ("مراية" -> "mirror")
--   list_misses      lines nobody matched, shown in the dashboard to teach it
--   match_list()     the best products for each line
-- =====================================================================

create or replace function public.list_norm(p text) returns text
language sql immutable parallel safe set search_path = public as $$
  select btrim(regexp_replace(
           regexp_replace(
             translate(lower(unaccent(coalesce(p, ''))), 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩', 'اااايهوي0123456789'),
             '[ًٌٍَُِّْـ]', '', 'g'),            -- Arabic diacritics and tatweel
           '\s+', ' ', 'g'))
$$;

create table if not exists public.list_aliases (
  id         uuid primary key default gen_random_uuid(),
  alias      text not null,                    -- as typed by the shop, e.g. "مراية"
  alias_norm text not null unique,             -- list_norm(alias)
  term       text not null,                    -- what to search for instead, e.g. "mouth mirror"
  created_at timestamptz not null default now()
);

create table if not exists public.list_misses (
  term_norm  text primary key,                 -- list_norm(line)
  sample     text not null,                    -- the line as a student wrote it
  hits       int not null default 1,
  last_seen  timestamptz not null default now()
);
create index if not exists list_misses_hits_idx on public.list_misses (hits desc, last_seen desc);

/**
 * For each search term: up to 6 published products, best first.
 * word_similarity() scores how well the term appears inside a product's name, so
 * "probe" still finds "Periodontal Probe Williams" and small typos still match.
 * (A plain filter, not the <% operator: the catalogue is small and Neon doesn't let a
 * function change pg_trgm's threshold.)
 */
create or replace function public.match_list(p_terms text[])
returns table (idx int, product_id uuid, score real)
language sql stable security invoker
set search_path = public
as $$
  select t.idx::int, m.id, m.score
    from unnest(p_terms) with ordinality as t(term, idx)
    cross join lateral (
      select c.id,
             greatest(word_similarity(t.term, c.search_text), similarity(t.term, c.search_text))::real as score,
             c.in_stock, c.sales_count
        from catalog_products c
       where c.is_published and word_similarity(t.term, c.search_text) >= 0.3
       order by score desc, c.in_stock desc, c.sales_count desc nulls last
       limit 6
    ) m
   where length(t.term) >= 2
$$;

-- starter vocabulary: common Arabic / Franco words on Egyptian dental lists
insert into public.list_aliases (alias, alias_norm, term) values
  ('مراية', public.list_norm('مراية'), 'mirror'),
  ('مرايه', public.list_norm('مرايه'), 'mirror'),
  ('مرآة', public.list_norm('مرآة'), 'mirror'),
  ('بروب', public.list_norm('بروب'), 'probe'),
  ('مسبار', public.list_norm('مسبار'), 'probe'),
  ('اكسبلورر', public.list_norm('اكسبلورر'), 'explorer'),
  ('ملقاط', public.list_norm('ملقاط'), 'tweezer'),
  ('جفت', public.list_norm('جفت'), 'tweezer'),
  ('كوريت', public.list_norm('كوريت'), 'curette'),
  ('كيوريت', public.list_norm('كيوريت'), 'curette'),
  ('سكيلر', public.list_norm('سكيلر'), 'scaler'),
  ('بيرز', public.list_norm('بيرز'), 'bur'),
  ('بورز', public.list_norm('بورز'), 'bur'),
  ('بور', public.list_norm('بور'), 'bur'),
  ('هاند بيس', public.list_norm('هاند بيس'), 'handpiece'),
  ('هاي سبيد', public.list_norm('هاي سبيد'), 'high speed'),
  ('لو سبيد', public.list_norm('لو سبيد'), 'low speed'),
  ('كونترا', public.list_norm('كونترا'), 'contra'),
  ('ماتريكس', public.list_norm('ماتريكس'), 'matrix'),
  ('ماتركس', public.list_norm('ماتركس'), 'matrix'),
  ('كاربر', public.list_norm('كاربر'), 'carver'),
  ('كارفر', public.list_norm('كارفر'), 'carver'),
  ('بيرنشر', public.list_norm('بيرنشر'), 'burnisher'),
  ('كوندنسر', public.list_norm('كوندنسر'), 'condenser'),
  ('سباتيولا', public.list_norm('سباتيولا'), 'spatula'),
  ('اسباتيولا', public.list_norm('اسباتيولا'), 'spatula'),
  ('بلاستك', public.list_norm('بلاستك'), 'plastic instrument'),
  ('مشرط', public.list_norm('مشرط'), 'scalpel'),
  ('شفرة', public.list_norm('شفرة'), 'blade'),
  ('مقص', public.list_norm('مقص'), 'scissors'),
  ('جاونتلز', public.list_norm('جاونتلز'), 'gloves'),
  ('جوانتي', public.list_norm('جوانتي'), 'gloves'),
  ('جوانتى', public.list_norm('جوانتى'), 'gloves'),
  ('ماسك', public.list_norm('ماسك'), 'mask'),
  ('كمامة', public.list_norm('كمامة'), 'mask'),
  ('فايلات', public.list_norm('فايلات'), 'file'),
  ('فايل', public.list_norm('فايل'), 'file'),
  ('بيبر بوينت', public.list_norm('بيبر بوينت'), 'paper point'),
  ('جوتا', public.list_norm('جوتا'), 'gutta percha'),
  ('جوتابيركا', public.list_norm('جوتابيركا'), 'gutta percha'),
  ('سبريدر', public.list_norm('سبريدر'), 'spreader'),
  ('بلاجر', public.list_norm('بلاجر'), 'plugger'),
  ('رابر دام', public.list_norm('رابر دام'), 'rubber dam'),
  ('كلامب', public.list_norm('كلامب'), 'clamp'),
  ('كومبوزيت', public.list_norm('كومبوزيت'), 'composite'),
  ('كمبوزيت', public.list_norm('كمبوزيت'), 'composite'),
  ('بوند', public.list_norm('بوند'), 'bond'),
  ('ايتشنج', public.list_norm('ايتشنج'), 'etch'),
  ('اتش', public.list_norm('اتش'), 'etch'),
  ('اماجلام', public.list_norm('اماجلام'), 'amalgam'),
  ('املجم', public.list_norm('املجم'), 'amalgam'),
  ('اسنان اكريلك', public.list_norm('اسنان اكريلك'), 'acrylic teeth'),
  ('اكريلك', public.list_norm('اكريلك'), 'acrylic'),
  ('اكريليك', public.list_norm('اكريليك'), 'acrylic'),
  ('شمع', public.list_norm('شمع'), 'wax'),
  ('جبس', public.list_norm('جبس'), 'plaster'),
  ('الجينات', public.list_norm('الجينات'), 'alginate'),
  ('الجينيت', public.list_norm('الجينيت'), 'alginate'),
  ('طبعة', public.list_norm('طبعة'), 'impression'),
  ('تراي', public.list_norm('تراي'), 'tray'),
  ('بول', public.list_norm('بول'), 'bowl'),
  ('سلاب', public.list_norm('سلاب'), 'slab'),
  ('لوح زجاج', public.list_norm('لوح زجاج'), 'glass slab'),
  ('فورسبس', public.list_norm('فورسبس'), 'forceps'),
  ('جفت خلع', public.list_norm('جفت خلع'), 'extraction forceps'),
  ('اليفيتور', public.list_norm('اليفيتور'), 'elevator'),
  ('رافعة', public.list_norm('رافعة'), 'elevator'),
  ('سرنجة', public.list_norm('سرنجة'), 'syringe'),
  ('سرنجه', public.list_norm('سرنجه'), 'syringe'),
  ('بنج', public.list_norm('بنج'), 'anesthetic'),
  ('شنطة', public.list_norm('شنطة'), 'bag'),
  ('بوكس', public.list_norm('بوكس'), 'box'),
  ('كاسيت', public.list_norm('كاسيت'), 'cassette'),
  ('فرشة', public.list_norm('فرشة'), 'brush'),
  ('فرشاة', public.list_norm('فرشاة'), 'brush'),
  ('كاس', public.list_norm('كاس'), 'cup'),
  ('بوليش', public.list_norm('بوليش'), 'polish'),
  ('مانيكان', public.list_norm('مانيكان'), 'manikin'),
  ('تايبودنت', public.list_norm('تايبودنت'), 'typodont'),
  ('ابرون', public.list_norm('ابرون'), 'apron'),
  ('بالطو', public.list_norm('بالطو'), 'coat'),
  ('نضارة', public.list_norm('نضارة'), 'glasses'),
  ('نظارة', public.list_norm('نظارة'), 'glasses'),
  ('لوب', public.list_norm('لوب'), 'loupe')
on conflict (alias_norm) do nothing;
