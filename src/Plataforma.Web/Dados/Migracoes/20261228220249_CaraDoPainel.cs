using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class CaraDoPainel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CaraDoPainel",
                table: "Eventos",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CaraDoPainel",
                table: "Eventos");
        }
    }
}
