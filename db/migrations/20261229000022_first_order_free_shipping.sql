-- First-order offer: sign up and the first order ships free. Switched on.
-- Only while the offer still has its untouched starting value, so a later choice in the dashboard is never overwritten.
update public.settings
   set value = value || '{"enabled":true,"kind":"free_shipping","title_en":"Free shipping on your first order","text_en":"Create your free account and your first order ships free."}'
 where key = 'first_order_offer' and value->>'enabled' = 'false' and value->>'title_en' = '10% off your first order';
