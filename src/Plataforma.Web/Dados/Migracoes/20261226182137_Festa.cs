using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class Festa : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "PorPessoa",
                table: "Itens",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ComoPresentear",
                table: "Eventos",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "ConfirmarAte",
                table: "Eventos",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Endereco",
                table: "Eventos",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EnderecoDoLocal",
                table: "Eventos",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<List<string>>(
                name: "EnderecosAntigos",
                table: "Eventos",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'");

            migrationBuilder.AddColumn<TimeOnly>(
                name: "Hora",
                table: "Eventos",
                type: "time without time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Local",
                table: "Eventos",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "Publicado",
                table: "Eventos",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Recado",
                table: "Eventos",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Traje",
                table: "Eventos",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Convites",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EventoId = table.Column<Guid>(type: "uuid", nullable: false),
                    Nome = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Codigo = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Ordem = table.Column<int>(type: "integer", nullable: false),
                    Recado = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    RespondidoEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Convites", x => x.Id);
                    table.UniqueConstraint("AK_Convites_EventoId_Id", x => new { x.EventoId, x.Id });
                    table.ForeignKey(
                        name: "FK_Convites_Eventos_EventoId",
                        column: x => x.EventoId,
                        principalTable: "Eventos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Presentes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EventoId = table.Column<Guid>(type: "uuid", nullable: false),
                    Nome = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Descricao = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    Valor = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    Partes = table.Column<int>(type: "integer", nullable: false),
                    Ordem = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Presentes", x => x.Id);
                    table.UniqueConstraint("AK_Presentes_EventoId_Id", x => new { x.EventoId, x.Id });
                    table.CheckConstraint("CK_Presentes_Valor", "\"Valor\" > 0 and \"Partes\" > 0");
                    table.ForeignKey(
                        name: "FK_Presentes_Eventos_EventoId",
                        column: x => x.EventoId,
                        principalTable: "Eventos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Convidados",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EventoId = table.Column<Guid>(type: "uuid", nullable: false),
                    ConviteId = table.Column<Guid>(type: "uuid", nullable: false),
                    Nome = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Ordem = table.Column<int>(type: "integer", nullable: false),
                    Resposta = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Restricao = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Convidados", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Convidados_Convites_EventoId_ConviteId",
                        columns: x => new { x.EventoId, x.ConviteId },
                        principalTable: "Convites",
                        principalColumns: new[] { "EventoId", "Id" },
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Convidados_Eventos_EventoId",
                        column: x => x.EventoId,
                        principalTable: "Eventos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Promessas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EventoId = table.Column<Guid>(type: "uuid", nullable: false),
                    PresenteId = table.Column<Guid>(type: "uuid", nullable: false),
                    ConviteId = table.Column<Guid>(type: "uuid", nullable: false),
                    Partes = table.Column<int>(type: "integer", nullable: false),
                    Valor = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    Mes = table.Column<DateOnly>(type: "date", nullable: false),
                    Recado = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    RecebidaEm = table.Column<DateOnly>(type: "date", nullable: true),
                    AporteId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Promessas", x => x.Id);
                    table.CheckConstraint("CK_Promessas_Valor", "\"Valor\" > 0 and \"Partes\" > 0");
                    table.ForeignKey(
                        name: "FK_Promessas_Convites_EventoId_ConviteId",
                        columns: x => new { x.EventoId, x.ConviteId },
                        principalTable: "Convites",
                        principalColumns: new[] { "EventoId", "Id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Promessas_Eventos_EventoId",
                        column: x => x.EventoId,
                        principalTable: "Eventos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Promessas_Presentes_EventoId_PresenteId",
                        columns: x => new { x.EventoId, x.PresenteId },
                        principalTable: "Presentes",
                        principalColumns: new[] { "EventoId", "Id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Eventos_Endereco",
                table: "Eventos",
                column: "Endereco",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Convidados_EventoId",
                table: "Convidados",
                column: "EventoId");

            migrationBuilder.CreateIndex(
                name: "IX_Convidados_EventoId_ConviteId",
                table: "Convidados",
                columns: new[] { "EventoId", "ConviteId" });

            migrationBuilder.CreateIndex(
                name: "IX_Convites_Codigo",
                table: "Convites",
                column: "Codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Convites_EventoId",
                table: "Convites",
                column: "EventoId");

            migrationBuilder.CreateIndex(
                name: "IX_Presentes_EventoId",
                table: "Presentes",
                column: "EventoId");

            migrationBuilder.CreateIndex(
                name: "IX_Promessas_AporteId",
                table: "Promessas",
                column: "AporteId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Promessas_EventoId",
                table: "Promessas",
                column: "EventoId");

            migrationBuilder.CreateIndex(
                name: "IX_Promessas_EventoId_ConviteId",
                table: "Promessas",
                columns: new[] { "EventoId", "ConviteId" });

            migrationBuilder.CreateIndex(
                name: "IX_Promessas_EventoId_PresenteId",
                table: "Promessas",
                columns: new[] { "EventoId", "PresenteId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Convidados");

            migrationBuilder.DropTable(
                name: "Promessas");

            migrationBuilder.DropTable(
                name: "Convites");

            migrationBuilder.DropTable(
                name: "Presentes");

            migrationBuilder.DropIndex(
                name: "IX_Eventos_Endereco",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "PorPessoa",
                table: "Itens");

            migrationBuilder.DropColumn(
                name: "ComoPresentear",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "ConfirmarAte",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Endereco",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "EnderecoDoLocal",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "EnderecosAntigos",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Hora",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Local",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Publicado",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Recado",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Traje",
                table: "Eventos");
        }
    }
}
