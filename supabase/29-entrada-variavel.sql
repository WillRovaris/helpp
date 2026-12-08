-- Helpp — entrada que varia todo mês (pedido do dono, 08/12: a Thamara não tem salário fixo)
-- Rodar UMA vez no Supabase: SQL Editor → New query → colar tudo → Run. Pode rodar de novo sem problema.
--
-- receitas.variavel: "Valor varia todo mês". Quando as despesas do mês passam das entradas, o app
--   pergunta se essa renda foi maior e oferece ajustar só aquele mês.
-- receitas.ajustes: valor corrigido de meses específicos, ex.: {"2026-12": 4200}. Os outros meses
--   continuam com o valor de sempre (coluna valor).

alter table public.receitas add column if not exists variavel boolean not null default false;
alter table public.receitas add column if not exists ajustes jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'receitas_ajustes_objeto') then
    alter table public.receitas add constraint receitas_ajustes_objeto check (jsonb_typeof(ajustes) = 'object');
  end if;
end $$;
