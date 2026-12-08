-- Helpp — correções dos avisos do Advisor do Supabase (08/12/2026)
-- Rodar UMA vez no Supabase: SQL Editor → New query → colar tudo → Run. Pode rodar de novo sem problema.
-- Cópia de segurança (desfaz tudo): supabase/backup/2026-12-08_antes_advisor.sql
--
-- Não muda o corpo de nenhuma função nem nenhum dado. Só:
--   1) tira de todo mundo o direito de chamar direto as funções que rodam sozinhas (gatilhos e auxiliares);
--   2) fixa o search_path das duas funções que não tinham;
--   3) deixa mais rápidas três regras de acesso (mesma lógica de antes).
--
-- O que fica como está, de propósito:
--   - As 6 funções que o app chama (criar_casa, entrar_na_casa, novo_convite, sou_admin,
--     sugestoes_recebidas, responder_sugestao) continuam liberadas para quem está logado: o app precisa delas,
--     e cada uma confere quem está chamando. O Advisor continua avisando sobre elas; é esperado.
--   - sou_membro continua liberada para quem está logado: as regras de acesso (RLS) de quase todas as
--     tabelas a chamam com o usuário de quem está usando o app. Ela só responde "eu sou desta casa?".
--   - pg_net no schema public, convite_tentativas sem policy (só entrar_na_casa mexe nela), índices
--     "não usados", chaves sem índice das tabelas antigas e a proteção de senha vazada (plano Pro).

-- ------------------------------------------------------------------ 1) funções que ninguém chama direto
-- Funções de gatilho: o banco as executa sozinho quando a tabela muda. A permissão de EXECUTE só é
-- conferida ao CRIAR o gatilho, então tirar a permissão não impede o gatilho de funcionar.
revoke execute on function public.avisar_nova_sugestao() from public, anon, authenticated;
revoke execute on function public.contato_email_da_conta() from public, anon, authenticated;
revoke execute on function public.criar_contato() from public, anon, authenticated;
revoke execute on function public.forcar_autor() from public, anon, authenticated;
revoke execute on function public.limitar_sugestoes() from public, anon, authenticated;
revoke execute on function public.proteger_casa() from public, anon, authenticated;
revoke execute on function public.proteger_membro() from public, anon, authenticated;
revoke execute on function public.proteger_resposta_sugestao() from public, anon, authenticated;
revoke execute on function public.registrar_exclusao() from public, anon, authenticated;
revoke execute on function public.tocar_updated_at() from public, anon, authenticated;
revoke execute on function public.validar_mesma_casa() from public, anon, authenticated;

-- Auxiliares usadas só por dentro de outras funções que já rodam com permissão do dono do banco:
-- gerar_codigo_convite (usada por novo_convite), html_escapar (usada pelo e-mail da sugestão),
-- organizar_categorias e mover_para_categoria_principal (usadas por criar_casa e pelo SQL 26).
revoke execute on function public.gerar_codigo_convite() from public, anon, authenticated;
revoke execute on function public.html_escapar(text) from public, anon, authenticated;
revoke execute on function public.organizar_categorias(uuid) from public, anon, authenticated;
revoke execute on function public.mover_para_categoria_principal(uuid, uuid) from public, anon, authenticated;

-- As que o app usa: só para quem está logado (anon já não tinha; repetido aqui para garantir).
revoke execute on function public.criar_casa(text, text) from public, anon;
revoke execute on function public.entrar_na_casa(text, text) from public, anon;
revoke execute on function public.novo_convite(uuid) from public, anon;
revoke execute on function public.sou_admin() from public, anon;
revoke execute on function public.sugestoes_recebidas() from public, anon;
revoke execute on function public.responder_sugestao(uuid, text, text) from public, anon;
revoke execute on function public.sou_membro(uuid) from public, anon;
grant execute on function public.criar_casa(text, text) to authenticated;
grant execute on function public.entrar_na_casa(text, text) to authenticated;
grant execute on function public.novo_convite(uuid) to authenticated;
grant execute on function public.sou_admin() to authenticated;
grant execute on function public.sugestoes_recebidas() to authenticated;
grant execute on function public.responder_sugestao(uuid, text, text) to authenticated;
grant execute on function public.sou_membro(uuid) to authenticated;

-- ------------------------------------------------------------------ 2) search_path fixo
-- As duas só usam funções do próprio Postgres (now, replace, coalesce), que sempre são encontradas.
alter function public.tocar_updated_at() set search_path = '';
alter function public.html_escapar(text) set search_path = '';

-- ------------------------------------------------------------------ 3) regras de acesso mais rápidas
-- Mesma lógica de antes; "(select auth.uid())" faz o banco descobrir quem é a pessoa uma vez só por
-- consulta, em vez de uma vez por linha. Numa transação: a tabela nunca fica sem a regra.
begin;
drop policy if exists contatos_proprio on public.contatos;
create policy contatos_proprio on public.contatos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists membros_editar_proprio on public.membros;
create policy membros_editar_proprio on public.membros for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists membros_sair on public.membros;
create policy membros_sair on public.membros for delete to authenticated
  using (user_id = (select auth.uid()));
commit;
