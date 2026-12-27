using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Plataforma.Web.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class Guardar : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Aportes_Valor",
                table: "Aportes");

            migrationBuilder.AddColumn<DateOnly>(
                name: "ConferidoEm",
                table: "Eventos",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OndeGuarda",
                table: "Eventos",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "PorMes",
                table: "Eventos",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "PorcentoDoCdi",
                table: "Eventos",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: false,
                defaultValue: 100m);

            migrationBuilder.AddColumn<string>(
                name: "Rende",
                table: "Eventos",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "NaoInformado");

            migrationBuilder.AddColumn<string>(
                name: "Tipo",
                table: "Aportes",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Guardado");

            // O primeiro valor, trazido do site ao criar a conta, já existia antes: não é esforço do mês.
            migrationBuilder.Sql("update \"Aportes\" set \"Tipo\" = 'Inicial' where \"Nota\" = 'O que já tínhamos'");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Aportes_Valor",
                table: "Aportes",
                sql: "(\"Tipo\" = 'Retirada' and \"Valor\" < 0) or (\"Tipo\" <> 'Retirada' and \"Valor\" > 0)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Aportes_Valor",
                table: "Aportes");

            migrationBuilder.Sql("delete from \"Aportes\" where \"Valor\" < 0");

            migrationBuilder.DropColumn(
                name: "ConferidoEm",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "OndeGuarda",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "PorMes",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "PorcentoDoCdi",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Rende",
                table: "Eventos");

            migrationBuilder.DropColumn(
                name: "Tipo",
                table: "Aportes");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Aportes_Valor",
                table: "Aportes",
                sql: "\"Valor\" > 0");
        }
    }
}
