using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class Salao : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "EscolherLugar",
                table: "Eventos",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "MostrarNomes",
                table: "Eventos",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "Cadeira",
                table: "Convidados",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "MesaId",
                table: "Convidados",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Pecas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EventoId = table.Column<Guid>(type: "uuid", nullable: false),
                    Tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Nome = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Lugares = table.Column<int>(type: "integer", nullable: false),
                    X = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    Y = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    Giro = table.Column<int>(type: "integer", nullable: false),
                    Ordem = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Pecas", x => x.Id);
                    table.UniqueConstraint("AK_Pecas_EventoId_Id", x => new { x.EventoId, x.Id });
                    table.CheckConstraint("CK_Pecas_Lugares", "case when \"Tipo\" in ('Redonda', 'Retangular') then \"Lugares\" between 1 and 20 else \"Lugares\" = 0 end");
                    table.ForeignKey(
                        name: "FK_Pecas_Eventos_EventoId",
                        column: x => x.EventoId,
                        principalTable: "Eventos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Convidados_EventoId_MesaId_Cadeira",
                table: "Convidados",
                columns: new[] { "EventoId", "MesaId", "Cadeira" },
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_Convidados_Lugar",
                table: "Convidados",
                sql: "(\"MesaId\" is null) = (\"Cadeira\" is null) and coalesce(\"Cadeira\", 0) >= 0");

            migrationBuilder.CreateIndex(
                name: "IX_Pecas_EventoId",
                table: "Pecas",
                column: "EventoId");

            migrationBuilder.AddForeignKey(
                name: "FK_Convidados_Pecas_EventoId_MesaId",
                table: "Convidados",
                columns: new[] { "EventoId", "MesaId" },
                principalTable: "Pecas",
                principalColumns: new[] { "EventoId", "Id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Convidados_Pecas_EventoId_MesaId",
                table: "Convidados");

            migrationBuilder.DropTable(
                name: "Pecas");

            migrationBuilder.DropIndex(
                name: "IX_Convidados_EventoId_MesaId_Cadeira",
                table: "Convidados");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Convidados_Lugar",
                table: "Convidados");

            migrationBuilder.DropColumn(
                name: "EscolherLugar",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "MostrarNomes",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Cadeira",
                table: "Convidados");

            migrationBuilder.DropColumn(
                name: "MesaId",
                table: "Convidados");
        }
    }
}
