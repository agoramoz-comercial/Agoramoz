-- Teste da 0040 num Postgres local, depois de 0035–0040. Precisa de C em auth.users.
\set ON_ERROR_STOP 0
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
insert into auth.users (id) values (:'C') on conflict do nothing;
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into matrix_espiritual (tradicao, horarios) values ('crista', '{06:00,21:30}');
-- erro esperado: horário inválido
update matrix_espiritual set horarios = '{25:00}';
insert into matrix_diario_espiritual (dia, tipo, texto) values (current_date, 'gratidao', 'privado de A');
insert into matrix_objetivos (id, titulo, partilhado) values ('10000000-0000-0000-0000-0000000000a1', 'Casa própria', true);
insert into matrix_objetivos (titulo, partilhado) values ('Segredo de A', false);
insert into matrix_tarefas (titulo, objetivo_id, feita_em) values ('Poupar entrada', '10000000-0000-0000-0000-0000000000a1', now());
insert into matrix_tarefas (titulo, objetivo_id) values ('Ver casas', '10000000-0000-0000-0000-0000000000a1');
-- erro esperado: escrever directamente numa parceria
insert into matrix_parcerias (a, codigo_hash) values (:'A', 'x');
select matrix_criar_convite() as codigo \gset
select 'B antes de aceitar vê partilhados', count(*) from matrix_objetivos_partilhados();
select set_config('request.jwt.claim.sub', :'B', false);
select 'B aceita código errado', matrix_aceitar_convite('ERRADO');
select 'B aceita', matrix_aceitar_convite(:'codigo');
select 'B vê partilhados (só o partilhado)', titulo, total, feitas from matrix_objetivos_partilhados();
select 'B vê o nome do parceiro', count(*) from matrix_parceiro();
select 'B lê directamente objetivos de A', count(*) from matrix_objetivos;
select 'B lê diário de A', count(*) from matrix_diario_espiritual;
select 'B lê espiritual de A', count(*) from matrix_espiritual;
select 'B vê codigo_hash (erro esperado)', codigo_hash from matrix_parcerias;
select set_config('request.jwt.claim.sub', :'C', false);
select 'C reutiliza o código', matrix_aceitar_convite(:'codigo');
select 'C vê partilhados', count(*) from matrix_objetivos_partilhados();
select 'C vê parcerias', count(*) from matrix_parcerias;
select set_config('request.jwt.claim.sub', :'A', false);
select 'A não pode convidar com parceria activa (erro esperado)', matrix_criar_convite();
select matrix_terminar_parceria();
select set_config('request.jwt.claim.sub', :'B', false);
select 'B depois de terminar', count(*) from matrix_objetivos_partilhados();
reset role;
set role anon;
select matrix_objetivos_partilhados();
reset role;
delete from auth.users where id = :'A';
select 'depois de apagar A', (select count(*) from matrix_parcerias), (select count(*) from matrix_diario_espiritual);
