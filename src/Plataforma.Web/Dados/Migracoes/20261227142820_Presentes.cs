using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class Presentes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "AvisadaEm",
                table: "Promessas",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Foto",
                table: "Presentes",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "LojaAte",
                table: "Presentes",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "LojaDe",
                table: "Presentes",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "LojaVistoEm",
                table: "Presentes",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ContasPix",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EventoId = table.Column<Guid>(type: "uuid", nullable: false),
                    Tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Chave = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    Nome = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    PostaPor = table.Column<string>(type: "text", nullable: false),
                    CriadaEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ValeEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    SaiuEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContasPix", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ContasPix_Eventos_EventoId",
                        column: x => x.EventoId,
                        principalTable: "Eventos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.AddCheckConstraint(
                name: "CK_Presentes_Loja",
                table: "Presentes",
                sql: "(\"LojaDe\" is null and \"LojaAte\" is null and \"LojaVistoEm\" is null) or (\"LojaDe\" > 0 and \"LojaAte\" >= \"LojaDe\" and \"LojaVistoEm\" is not null)");

            migrationBuilder.CreateIndex(
                name: "IX_ContasPix_EventoId",
                table: "ContasPix",
                column: "EventoId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ContasPix");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Presentes_Loja",
                table: "Presentes");

            migrationBuilder.DropColumn(
                name: "AvisadaEm",
                table: "Promessas");

            migrationBuilder.DropColumn(
                name: "Foto",
                table: "Presentes");

            migrationBuilder.DropColumn(
                name: "LojaAte",
                table: "Presentes");

            migrationBuilder.DropColumn(
                name: "LojaDe",
                table: "Presentes");

            migrationBuilder.DropColumn(
                name: "LojaVistoEm",
                table: "Presentes");
        }
    }
}
