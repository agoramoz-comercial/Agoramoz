-- Teste da 0037 num Postgres local, depois de 0035, 0036 e 0037.
\set ON_ERROR_STOP 0
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into matrix_preferencias (lembrete_diario) values (true);
update matrix_preferencias set lembrete_semanal = true;
-- erro esperado: a pessoa não escreve a data de envio
update matrix_preferencias set ultimo_diario = current_date;
insert into matrix_preferencias (owner_id, lembrete_diario) values (:'B', true);
select 'A', lembrete_diario, lembrete_semanal, ultimo_diario is null from matrix_preferencias;
select set_config('request.jwt.claim.sub', :'B', false);
select 'B vê', count(*) from matrix_preferencias;
update matrix_preferencias set lembrete_diario = false;
reset role;
set role anon;
select count(*) from matrix_preferencias;
reset role;
select 'A intacta', lembrete_diario from matrix_preferencias where owner_id = :'A';
delete from auth.users where id = :'A';
select 'depois de apagar', count(*) from matrix_preferencias;
