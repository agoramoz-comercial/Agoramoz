-- Teste da RLS da 0035 num Postgres local (não no Supabase). Ver docs/MATRIX.md.
-- 1) psql -f supabase/testes/stub-auth.sql  2) aplicar 0035  3) psql -At -f supabase/testes/0035_matrix_rls.sql
\set ON_ERROR_STOP 0
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into matrix_objetivos (id, titulo, categoria) values ('10000000-0000-0000-0000-000000000001', 'Poupar 100 000 MZN', 'financas');
insert into matrix_tarefas (titulo, objetivo_id) values ('Abrir conta poupança', '10000000-0000-0000-0000-000000000001');
insert into matrix_habitos (id, nome) values ('20000000-0000-0000-0000-000000000001', 'Ler 20 min');
insert into matrix_habitos_registos (habito_id, dia) values ('20000000-0000-0000-0000-000000000001', current_date);
select 'A vê', (select count(*) from matrix_objetivos), (select count(*) from matrix_tarefas), (select count(*) from matrix_habitos_registos);
-- A tenta escrever como B
insert into matrix_objetivos (titulo, owner_id) values ('x', :'B');
select set_config('request.jwt.claim.sub', :'B', false);
select 'B vê', (select count(*) from matrix_objetivos), (select count(*) from matrix_tarefas);
-- B tenta ligar tarefa ao objetivo de A
insert into matrix_tarefas (titulo, objetivo_id) values ('roubo', '10000000-0000-0000-0000-000000000001');
-- B tenta marcar hábito de A
insert into matrix_habitos_registos (habito_id, dia) values ('20000000-0000-0000-0000-000000000001', current_date - 1);
update matrix_objetivos set titulo = 'hack';
select 'B update afectou', count(*) from matrix_objetivos where titulo='hack';
select set_config('request.jwt.claim.sub', :'A', false);
update matrix_objetivos set owner_id = :'B';
update matrix_objetivos set estado = 'VERIFIED' returning estado, actualizado_em > criado_em;
insert into matrix_habitos_registos (habito_id, dia) values ('20000000-0000-0000-0000-000000000001', current_date + 10);
delete from matrix_objetivos;
select 'tarefa fica sem objetivo', objetivo_id is null, owner_id = :'A' from matrix_tarefas;
reset role;
set role anon;
select count(*) from matrix_tarefas;
reset role;
-- limite
set role authenticated;
select set_config('request.jwt.claim.sub', :'B', false);
insert into matrix_habitos (nome) select 'h' || g from generate_series(1,100) g;
insert into matrix_habitos (nome) values ('101');
select 'B hábitos', count(*) from matrix_habitos;
reset role;
delete from auth.users where id = :'A';
select 'depois de apagar A', (select count(*) from matrix_tarefas where owner_id = :'A'), (select count(*) from matrix_habitos_registos);
