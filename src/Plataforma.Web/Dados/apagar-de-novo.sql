-- Depois de restaurar uma cópia: apaga de novo uma conta que já tinha sido apagada. O passo a passo está no PUBLICAR.md.
-- Uso: psql -W "host=SERVIDOR dbname=BANCO user=USUARIO sslmode=require" -v pessoa=ID -f src/Plataforma.Web/Dados/apagar-de-novo.sql
begin;
create temp table so_dela on commit drop as
    select m."EventoId" from "Membros" m where m."UsuarioId" = :'pessoa'
    and not exists (select 1 from "Membros" o where o."EventoId" = m."EventoId" and o."UsuarioId" <> m."UsuarioId");
delete from "Promessas" where "EventoId" in (select "EventoId" from so_dela);
delete from "Eventos" where "Id" in (select "EventoId" from so_dela);
-- No casamento que continua, os links que ela podia ter guardado e a troca de Pix que esperava param de valer.
update "Eventos" set "CodigoConvite" = null, "CodigoDoBuffet" = null where "Id" in (select "EventoId" from "Membros" where "UsuarioId" = :'pessoa');
update "ContasPix" set "SaiuEm" = now() where "PostaPor" = :'pessoa' and "SaiuEm" is null and "ValeEm" > now();
delete from "Membros" where "UsuarioId" = :'pessoa';
delete from "AspNetUsers" where "Id" = :'pessoa';
commit;
