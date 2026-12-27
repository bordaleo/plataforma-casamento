using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class Fornecedores : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Fornecedores",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EventoId = table.Column<Guid>(type: "uuid", nullable: false),
                    ItemId = table.Column<Guid>(type: "uuid", nullable: false),
                    Tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Nome = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Contato = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    Cnpj = table.Column<string>(type: "character varying(14)", maxLength: 14, nullable: true),
                    Preco = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    PorPessoa = table.Column<bool>(type: "boolean", nullable: false),
                    PorFora = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    Situacao = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ReuniaoDia = table.Column<DateOnly>(type: "date", nullable: true),
                    ReuniaoHora = table.Column<TimeOnly>(type: "time without time zone", nullable: true),
                    Nota = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    Respostas = table.Column<string>(type: "text", nullable: false),
                    CriadoEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Fornecedores", x => x.Id);
                    table.CheckConstraint("CK_Fornecedores_Preco", "(\"Preco\" is null or \"Preco\" > 0) and \"PorFora\" >= 0");
                    table.ForeignKey(
                        name: "FK_Fornecedores_Eventos_EventoId",
                        column: x => x.EventoId,
                        principalTable: "Eventos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Fornecedores_Itens_EventoId_ItemId",
                        columns: x => new { x.EventoId, x.ItemId },
                        principalTable: "Itens",
                        principalColumns: new[] { "EventoId", "Id" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Fornecedores_EventoId",
                table: "Fornecedores",
                column: "EventoId");

            migrationBuilder.CreateIndex(
                name: "IX_Fornecedores_EventoId_ItemId",
                table: "Fornecedores",
                columns: new[] { "EventoId", "ItemId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Fornecedores");
        }
    }
}
