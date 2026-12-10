-- Teste da 0036 num Postgres local. Depois do stub, da 0035 e da 0036:
-- psql -At -f supabase/testes/0036_matrix_rls.sql (cada linha «erro esperado» deve falhar)
\set ON_ERROR_STOP 0
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into matrix_avaliacoes (notas, prioridades) values ('{"financas":3,"saude":8}', '{financas,saude}');
-- erro esperado: dimensão desconhecida, nota fora de 1–10, nota decimal, 4 prioridades
insert into matrix_avaliacoes (notas) values ('{"poker":3}');
insert into matrix_avaliacoes (notas) values ('{"saude":11}');
insert into matrix_avaliacoes (notas) values ('{"saude":2.5}');
insert into matrix_avaliacoes (notas, prioridades) values ('{}', '{financas,saude,tempo,carreira}');
insert into matrix_revisoes (semana, correu_bem, tarefas_feitas) values ('2026-12-07', 'Ok', 4);
-- erro esperado: semana que não é segunda; repetir a mesma semana
insert into matrix_revisoes (semana) values ('2026-12-08');
insert into matrix_revisoes (semana) values ('2026-12-07');
select 'A vê', (select count(*) from matrix_avaliacoes), (select count(*) from matrix_revisoes);
select set_config('request.jwt.claim.sub', :'B', false);
select 'B vê', (select count(*) from matrix_avaliacoes), (select count(*) from matrix_revisoes);
update matrix_revisoes set foco = 'hack';
-- erro esperado: escrever com o dono de outra pessoa
insert into matrix_revisoes (semana, owner_id) values ('2026-11-30', :'A');
reset role;
set role anon;
-- erro esperado: anon sem acesso
select count(*) from matrix_revisoes;
reset role;
select 'foco intacto', foco is null from matrix_revisoes where owner_id = :'A';
delete from auth.users where id = :'A';
select 'depois de apagar A', (select count(*) from matrix_avaliacoes), (select count(*) from matrix_revisoes);
