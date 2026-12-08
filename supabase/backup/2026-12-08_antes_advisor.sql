-- Helpp — cópia de segurança de 08/12/2026, ANTES do SQL 28 (correções do Advisor).
-- Lido do banco de verdade nesta data. Rodar este arquivo DESFAZ o SQL 28 e volta tudo como estava.
--
-- O SQL 28 não muda o corpo de nenhuma função (os corpos continuam iguais aos dos SQLs 01–27 do repositório).
-- Ele só mexe em três coisas, e é isso que este arquivo restaura:
--   1) quem pode executar cada função;
--   2) o search_path de tocar_updated_at e html_escapar (antes: nenhum);
--   3) as policies membros_editar_proprio, membros_sair e contatos_proprio.

-- ------------------------------------------------------------------ 1) permissões como estavam
-- anon só executava contato_email_da_conta; authenticated executava todas, menos as 3 de baixo.
grant execute on function public.contato_email_da_conta() to anon;
grant execute on function public.avisar_nova_sugestao() to authenticated;
grant execute on function public.contato_email_da_conta() to authenticated;
grant execute on function public.criar_casa(text, text) to authenticated;
grant execute on function public.criar_contato() to authenticated;
grant execute on function public.entrar_na_casa(text, text) to authenticated;
grant execute on function public.forcar_autor() to authenticated;
grant execute on function public.gerar_codigo_convite() to authenticated;
grant execute on function public.html_escapar(text) to authenticated;
grant execute on function public.limitar_sugestoes() to authenticated;
grant execute on function public.novo_convite(uuid) to authenticated;
grant execute on function public.proteger_casa() to authenticated;
grant execute on function public.proteger_membro() to authenticated;
grant execute on function public.registrar_exclusao() to authenticated;
grant execute on function public.responder_sugestao(uuid, text, text) to authenticated;
grant execute on function public.sou_admin() to authenticated;
grant execute on function public.sou_membro(uuid) to authenticated;
grant execute on function public.sugestoes_recebidas() to authenticated;
grant execute on function public.tocar_updated_at() to authenticated;
grant execute on function public.validar_mesma_casa() to authenticated;
-- (mover_para_categoria_principal, organizar_categorias e proteger_resposta_sugestao já não eram executáveis por ninguém)

-- ------------------------------------------------------------------ 2) search_path como estava
alter function public.tocar_updated_at() reset search_path;
alter function public.html_escapar(text) reset search_path;

-- ------------------------------------------------------------------ 3) policies como estavam
begin;
drop policy if exists contatos_proprio on public.contatos;
create policy contatos_proprio on public.contatos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists membros_editar_proprio on public.membros;
create policy membros_editar_proprio on public.membros for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists membros_sair on public.membros;
create policy membros_sair on public.membros for delete to authenticated
  using (user_id = auth.uid());
commit;
