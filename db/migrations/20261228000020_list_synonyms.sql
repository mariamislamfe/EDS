-- Check my list: synonyms may point at one product or a whole category, and the log keeps weak matches too.
alter table public.list_aliases add column if not exists product_id uuid references public.products(id) on delete cascade;
alter table public.list_aliases add column if not exists category_id uuid references public.categories(id) on delete cascade;
alter table public.list_misses add column if not exists kind text not null default 'none' check (kind in ('none', 'weak', 'size'));

-- "periodontal probe" meant any probe, which hid the periodontal one
update public.list_aliases set term = 'periodontal probe' where alias_norm = 'periodontal probe' and term = 'probe';

-- abbreviations, transliterations and common misspellings (words the shop already taught are left alone)
insert into public.list_aliases (alias, alias_norm, term)
select v.alias, public.list_norm(v.alias), v.term from (values
  ('gp', 'gutta percha'), ('g.p', 'gutta percha'), ('guttapercha', 'gutta percha'), ('gutta', 'gutta percha'), ('gutta purcha', 'gutta percha'), ('جاتا بيركا', 'gutta percha'),
  ('جاتابيركا', 'gutta percha'), ('جوتا بيركا', 'gutta percha'), ('جتا بركا', 'gutta percha'), ('جي بي', 'gutta percha'),
  ('prop', 'probe'), ('predontal', 'periodontal'), ('perio probe', 'periodontal probe'), ('بيريو بروب', 'periodontal probe'), ('بروب لثة', 'periodontal probe'), ('بروبس', 'probe'), ('برووب', 'probe'),
  ('ميرور', 'mirror'), ('ميرر', 'mirror'), ('مرايا', 'mirror'), ('mirrors', 'mirror'), ('miror', 'mirror'), ('mirrow', 'mirror'),
  ('كيورت', 'curette'), ('كوريتاج', 'curette'), ('curet', 'curette'),
  ('كي فايل', 'k file'), ('كى فايل', 'k file'), ('k فايل', 'k file'), ('فايل k', 'k file'), ('اتش فايل', 'h file'), ('h فايل', 'h file'), ('فايل h', 'h file'), ('kfile', 'k file'), ('hfile', 'h file'), ('هيدستروم', 'h file'), ('hedstrom', 'h file'), ('روتاري', 'rotary'), ('روتري', 'rotary'),
  ('pp', 'paper point'), ('بيبر بوينتس', 'paper point'), ('بيبر', 'paper point'), ('اكسكافيتور', 'excavator'), ('اكسكفيتور', 'excavator'), ('اسبون اكسكافيتور', 'excavator'), ('spoon excavator', 'excavator'),
  ('ابيكس لوكيتور', 'apex locator'), ('ابكس لوكيتور', 'apex locator'), ('ابيكس', 'apex locator'), ('اندو موتور', 'endo motor'), ('endomotor', 'endo motor'), ('اوتوكلاف', 'autoclave'), ('الترا سونيك', 'ultrasonic'), ('التراسونيك', 'ultrasonic'),
  ('loups', 'loupe'), ('لوبس', 'loupe'), ('تاول هولدر', 'towel holder'), ('بينج', 'anesthesia'), ('anesthetic', 'anesthesia'), ('anaesthetic', 'anesthesia'), ('anaesthesia', 'anesthesia'),
  ('راباردام', 'rubber dam'), ('رابردام', 'rubber dam'), ('اندو بلوك', 'endo block'), ('مسطرة اندو', 'endo ruler'), ('سيلر', 'sealer'), ('سيمنت', 'cement'), ('اسمنت', 'cement'), ('اسمنت سباتيولا', 'spatula cement'), ('ويدج', 'wedge'), ('ويدجز', 'wedge'), ('ارتيكيوليتور', 'articulator'), ('بور هولدر', 'bur holder'), ('قطن', 'cotton'), ('خيط اسنان', 'dental floss'), ('بلايرز', 'plier'), ('بلاير', 'plier')
) as v(alias, term)
on conflict (alias_norm) do nothing;
