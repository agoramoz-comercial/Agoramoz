-- Teste da 0039 num Postgres local, depois de 0035–0039.
\set ON_ERROR_STOP 0
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set M '80000000-0000-0000-0000-000000000001'
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into matrix_materiais (id, titulo, tipo, total) values (:'M', 'Pai Rico, Pai Pobre', 'livro', 12);
insert into matrix_sessoes_estudo (material_id, dia, unidades, minutos) values (:'M', current_date, 2, 40);
insert into matrix_cartoes (material_id, frente, verso) values (:'M', 'Ativo?', 'Põe dinheiro no bolso');
-- erros esperados: url http, feito > total, sessão vazia, sessão no futuro, facilidade fora
insert into matrix_materiais (titulo, tipo, total, url) values ('x', 'artigo', 1, 'http://x.y');
update matrix_materiais set feito = 13;
insert into matrix_sessoes_estudo (material_id, dia) values (:'M', current_date);
insert into matrix_sessoes_estudo (material_id, dia, minutos) values (:'M', current_date + 30, 10);
update matrix_cartoes set facilidade = 100;
select 'A vê', (select count(*) from matrix_materiais), (select count(*) from matrix_sessoes_estudo), (select count(*) from matrix_cartoes);
select set_config('request.jwt.claim.sub', :'B', false);
select 'B vê', (select count(*) from matrix_materiais), (select count(*) from matrix_cartoes);
-- erros esperados: B usa o material de A
insert into matrix_sessoes_estudo (material_id, dia, minutos) values (:'M', current_date, 5);
insert into matrix_cartoes (material_id, frente, verso) values (:'M', 'a', 'b');
reset role;
set role anon;
select count(*) from matrix_cartoes;
reset role;
delete from auth.users where id = :'A';
select 'depois de apagar', (select count(*) from matrix_materiais), (select count(*) from matrix_sessoes_estudo), (select count(*) from matrix_cartoes);
