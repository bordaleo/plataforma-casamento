using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class PlanoDoCasal : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Quem já tinha casamento quando os planos chegaram não perde nada.
            migrationBuilder.AddColumn<string>(
                name: "Plano",
                table: "Eventos",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "FestaCompleta");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Plano",
                table: "Eventos");
        }
    }
}
