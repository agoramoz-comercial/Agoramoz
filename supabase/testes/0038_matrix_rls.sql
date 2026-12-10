-- Teste da 0038 num Postgres local, depois de 0035–0038.
\set ON_ERROR_STOP 0
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set CA '40000000-0000-0000-0000-000000000001'
\set CD '40000000-0000-0000-0000-000000000002'
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into matrix_contas_fin (id, nome, tipo, natureza, moeda, saldo_inicial_cent) values (:'CA', 'BCI', 'banco', 'ativo', 'MZN', 1000000);
insert into matrix_contas_fin (id, nome, tipo, natureza, moeda, saldo_inicial_cent) values (:'CD', 'Crédito casa', 'divida', 'passivo', 'MZN', 50000000);
insert into matrix_movimentos (conta_id, data, tipo, valor_cent, categoria) values (:'CA', current_date, 'despesa', 25000, 'alimentacao');
-- erros esperados: movimento em dívida, valor zero, moeda inválida, dívida como activo, categoria inventada
insert into matrix_movimentos (conta_id, data, tipo, valor_cent, categoria) values (:'CD', current_date, 'despesa', 100, 'casa');
insert into matrix_movimentos (conta_id, data, tipo, valor_cent, categoria) values (:'CA', current_date, 'despesa', 0, 'casa');
insert into matrix_contas_fin (nome, tipo, natureza, moeda) values ('x', 'banco', 'ativo', 'mzn');
insert into matrix_contas_fin (nome, tipo, natureza, moeda) values ('x', 'divida', 'ativo', 'MZN');
insert into matrix_movimentos (conta_id, data, tipo, valor_cent, categoria) values (:'CA', current_date, 'despesa', 10, 'poker');
insert into matrix_orcamentos (categoria, moeda, limite_cent) values ('alimentacao', 'MZN', 800000);
insert into matrix_orcamentos (categoria, moeda, limite_cent) values ('alimentacao', 'MZN', 1);
insert into matrix_metas_fin (titulo, moeda, alvo_cent, conta_id) values ('Fundo de emergência', 'MZN', 10000000, :'CA');
select 'A vê', (select count(*) from matrix_contas_fin), (select count(*) from matrix_movimentos), (select count(*) from matrix_orcamentos), (select count(*) from matrix_metas_fin);
select set_config('request.jwt.claim.sub', :'B', false);
select 'B vê', (select count(*) from matrix_contas_fin), (select count(*) from matrix_movimentos);
-- erros esperados: B usa a conta de A
insert into matrix_movimentos (conta_id, data, tipo, valor_cent, categoria) values (:'CA', current_date, 'receita', 100, 'salario');
insert into matrix_metas_fin (titulo, moeda, alvo_cent, conta_id) values ('roubo', 'MZN', 1, :'CA');
update matrix_contas_fin set saldo_inicial_cent = 0;
reset role;
set role anon;
select count(*) from matrix_movimentos;
reset role;
select 'saldo A intacto', saldo_inicial_cent from matrix_contas_fin where id = :'CA';
delete from auth.users where id = :'A';
select 'depois de apagar', (select count(*) from matrix_contas_fin), (select count(*) from matrix_movimentos), (select count(*) from matrix_metas_fin);
