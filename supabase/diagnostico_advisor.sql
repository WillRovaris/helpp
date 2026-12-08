-- Helpp — diagnóstico para os avisos do Advisor (SÓ LEITURA: não muda nada no banco).
-- Rodar no Supabase: SQL Editor → New query → colar tudo → Run.
-- O resultado é UMA célula (texto JSON): clique nela, copie tudo e cole no chat do Claude.
-- Serve também de backup: traz o corpo atual de cada função e todas as policies.

select jsonb_pretty(jsonb_build_object(
  -- funções do schema public: quem pode executar, search_path e se ignora o RLS (SECURITY DEFINER)
  'funcoes', (
    select jsonb_agg(jsonb_build_object(
      'funcao', p.proname,
      'argumentos', pg_get_function_identity_arguments(p.oid),
      'retorno', pg_get_function_result(p.oid),
      'definer', p.prosecdef,
      'config', p.proconfig,
      'anon_executa', has_function_privilege('anon', p.oid, 'execute'),
      'logado_executa', has_function_privilege('authenticated', p.oid, 'execute')
    ) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  ),
  -- triggers que usam essas funções
  'triggers', (
    select jsonb_agg(jsonb_build_object('tabela', tgrelid::regclass::text, 'trigger', tgname, 'funcao', tgfoid::regproc::text) order by 1)
    from pg_trigger where not tgisinternal and tgfoid::regproc::text not like 'auth.%'
  ),
  -- policies (RLS) do schema public
  'policies', (
    select jsonb_agg(jsonb_build_object('tabela', tablename, 'policy', policyname, 'cmd', cmd, 'roles', roles, 'using', qual, 'check', with_check) order by tablename, policyname)
    from pg_policies where schemaname = 'public'
  ),
  -- corpo atual de cada função (backup)
  'corpos', (
    select jsonb_agg(pg_get_functiondef(p.oid) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  )
)) as diagnostico;
