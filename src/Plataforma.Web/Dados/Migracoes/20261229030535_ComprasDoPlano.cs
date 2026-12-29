using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class ComprasDoPlano : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Compras",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EventoId = table.Column<Guid>(type: "uuid", nullable: false),
                    De = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Para = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Valor = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    Situacao = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CriadaEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    PagaEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DesisteAte = table.Column<DateOnly>(type: "date", nullable: true),
                    DevolvidaEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Compras", x => x.Id);
                    table.CheckConstraint("CK_Compras_Valor", "\"Valor\" > 0");
                    table.ForeignKey(
                        name: "FK_Compras_Eventos_EventoId",
                        column: x => x.EventoId,
                        principalTable: "Eventos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Compras_EventoId",
                table: "Compras",
                column: "EventoId");

            migrationBuilder.CreateIndex(
                name: "IX_Compras_UmaEsperando",
                table: "Compras",
                column: "EventoId",
                unique: true,
                filter: "\"Situacao\" = 'Esperando'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Compras");
        }
    }
}
