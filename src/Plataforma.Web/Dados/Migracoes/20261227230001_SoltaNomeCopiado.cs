using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <summary>
    /// Só dados. Antes, escolher um fornecedor copiava o nome e o contato dele para o item da festa. Agora a tela lê direto da ficha,
    /// e a cópia continuaria dizendo quem vai fazer depois de desfazer a escolha. Sai só a cópia exata de quem está escolhido: a ficha
    /// tem os mesmos dados, e o que o casal escreveu diferente fica.
    /// </summary>
    public partial class SoltaNomeCopiado : Migration
    {
        public const string Soltar = """
            update "Itens" i set "Fornecedor" = null, "Contato" = null from "Fornecedores" f
            where f."ItemId" = i."Id" and f."EventoId" = i."EventoId" and f."Situacao" = 'Escolhido' and i."Fornecedor" = f."Nome" and i."Contato" is not distinct from f."Contato"
            """;

        /// <summary>A versão anterior lê o nome no item: a cópia volta para quem está escolhido, se o casal não escreveu outro.</summary>
        public const string Copiar = """
            update "Itens" i set "Fornecedor" = f."Nome", "Contato" = f."Contato" from "Fornecedores" f
            where f."ItemId" = i."Id" and f."EventoId" = i."EventoId" and f."Situacao" = 'Escolhido' and i."Fornecedor" is null and i."Contato" is null
            """;

        protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql(Soltar);

        protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.Sql(Copiar);
    }
}
