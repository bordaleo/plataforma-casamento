using System.Net;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Plataforma.Web.Dominio;

namespace Plataforma.Testes;

[Collection("site")]
public class SeparacaoEntreCasais(Site site)
{
    private static string Id(string evento) => evento["/e/".Length..];

    [Fact]
    public async Task Quem_nao_entrou_vai_para_o_login()
    {
        var (_, evento) = await site.Casal();
        var r = await site.Abrir().Enviar(evento + "/aportes", []);
        Assert.Equal(HttpStatusCode.Redirect, r.Status);
        Assert.Contains("/entrar?voltar=", r.Destino);
    }

    [Fact]
    public async Task Outro_casal_recebe_404_em_toda_leitura_do_evento()
    {
        var (dona, evento) = await site.Casal("Dona");
        var (intruso, _) = await site.Casal("Intruso");
        await dona.Enviar(evento + "/orcamento", new() { ["categoria"] = "Local", ["descricao"] = "Segredo", ["previsto"] = "10" });

        // Descobre as leituras pelo próprio site: uma rota nova entra no teste sozinha.
        var leituras = site.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText!.Contains("e/{eventoId", StringComparison.OrdinalIgnoreCase) && e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods.Contains("GET") == true)
            .Select(e => "/" + e.RoutePattern.RawText!.TrimStart('/').Replace("{eventoId:guid}", Id(evento)).Replace("{id:guid}", Guid.NewGuid().ToString())).Distinct().ToList();
        Assert.True(leituras.Count >= 2, $"Achei só {leituras.Count} leituras");
        foreach (var p in leituras)
        {
            Assert.DoesNotContain("{", p);
            var r = await intruso.Ver(p);
            Assert.Equal(HttpStatusCode.NotFound, r.Status);
            Assert.DoesNotContain("Festa de Dona", r.Html);
            Assert.DoesNotContain("Segredo", r.Html);
        }
        Assert.Contains("Segredo", (await dona.Ver("/api" + evento)).Html);
    }

    [Fact]
    public async Task Outro_casal_recebe_404_em_todas_as_gravacoes_e_nada_muda()
    {
        var (dona, evento) = await site.Casal("Dona");
        var (intruso, dele) = await site.Casal("Intruso");
        await dona.Enviar(evento + "/aportes", new() { ["quem"] = "Dona", ["valor"] = "123,45", ["data"] = "2026-01-01" });
        var item = (await dona.Enviar(evento + "/orcamento", new() { ["categoria"] = "Local", ["descricao"] = "Salão", ["previsto"] = "900" })).Destino!.Split('?')[0];
        await dona.Enviar(item + "/contrato", PainelNovo.Plano(900, 0, 3, "2027-02-10"));
        var guid = Guid.Parse(Id(evento));
        var (aporte, parcela) = await site.NoBanco(async db => (
            await db.Aportes.IgnoreQueryFilters().Where(a => a.EventoId == guid).Select(a => a.Id).SingleAsync(),
            await db.Parcelas.IgnoreQueryFilters().Where(a => a.EventoId == guid).Select(a => a.Id).FirstAsync()));
        var (convite, presente, promessa, fornecedor, versao, foto) = await site.NoBanco(async db =>
        {
            db.AbrirEvento(guid);
            var c = new Convite { Nome = "Vó", Codigo = Guid.NewGuid().ToString("N"), Convidados = [new() { Nome = "Vó" }] };
            var p = new Presente { Nome = "Jantar", Valor = 100, Partes = 3 };
            db.AddRange(c, p);
            var x = new Promessa { PresenteId = p.Id, ConviteId = c.Id, Partes = 1, Valor = 100, Mes = new(2027, 5, 1) };
            var f = new Fornecedor { Nome = "Som", Tipo = "musica", Preco = 100, ItemId = await db.Itens.Select(i => i.Id).FirstAsync() };
            var v = new VersaoDoSalao { Nome = "Se chover", Desenho = "{\"pecas\":[],\"lugares\":{}}" };
            var b = new FotoDoAlbum { Endereco = "https://exemplo.test/foto.jpg", Proporcao = 667, Ordem = 1 };
            db.AddRange(x, f, v, b);
            (await db.Eventos.SingleAsync(e => e.Id == guid)).CodigoDoBuffet = "buffet-da-dona";
            await db.SaveChangesAsync();
            return (c.Id.ToString(), p.Id.ToString(), x.Id.ToString(), f.Id.ToString(), v.Id.ToString(), b.Id.ToString());
        });
        var pessoa = await site.NoBanco(db => db.Membros.Where(m => m.EventoId == guid).Select(m => m.UsuarioId).SingleAsync());
        var antes = await Retrato(guid);

        var acoes = site.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText!.StartsWith("/e/{eventoId", StringComparison.Ordinal)
                && e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods.Contains("POST") == true)
            .Select(e => e.RoutePattern.RawText!).ToList();
        Assert.True(acoes.Count >= 19, $"Achei só {acoes.Count} ações");

        Dictionary<string, string> Campos() => new()
        {
            ["nome"] = "Invadido", ["meta"] = "1", ["quem"] = "x", ["valor"] = "1", ["data"] = "2026-01-01", ["categoria"] = "x",
            ["descricao"] = "x", ["previsto"] = "1", ["parcelas"] = "1", ["primeira"] = "2027-01-01", ["pago"] = "sim", ["recebido"] = "sim", ["partes"] = "1", ["lista"] = "x", ["endereco"] = "invadido", ["senha"] = "uma frase boa", ["numero"] = "1", ["link"] = "nao", ["para"] = "2", ["antes"] = "",
        };
        foreach (var rota in acoes)
        {
            var idReal = rota.Contains("aportes") ? aporte.ToString() : rota.Contains("parcelas") ? parcela.ToString() : rota.Contains("fornecedores") ? fornecedor : rota.Contains("versoes") ? versao : rota.Contains("album") ? foto : rota.Contains("convites") ? convite : rota.Contains("presentes") ? presente : rota.Contains("promessas") ? promessa : item.Split('/')[^1];
            // 1) direto no evento da dona
            var r = await intruso.Enviar(rota.Replace("{eventoId:guid}", Id(evento)).Replace("{id:guid}", idReal).Replace("{usuarioId}", pessoa), Campos());
            Assert.Equal(HttpStatusCode.NotFound, r.Status);
            // 2) pelo próprio evento, usando o id de um registro da dona
            if (!rota.Contains("{id:guid}")) continue;
            r = await intruso.Enviar(rota.Replace("{eventoId:guid}", Id(dele)).Replace("{id:guid}", idReal), Campos());
            Assert.Equal(HttpStatusCode.NotFound, r.Status);
        }
        Assert.Equal(antes, await Retrato(guid));
    }

    private Task<string> Retrato(Guid id) => site.NoBanco(async db =>
    {
        var e = await db.Eventos.AsNoTracking().SingleAsync(x => x.Id == id);
        var a = await db.Aportes.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Id}{x.Valor}").ToListAsync();
        var i = await db.Itens.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Id}{x.Descricao}{x.Previsto}{x.Contratado}{x.Forma}{x.AVista}{x.Unidades}").ToListAsync();
        var p = await db.Parcelas.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Id}{x.Valor}{x.Vencimento}{x.PagoEm}{x.PorFora}").ToListAsync();
        var c = await db.Convidados.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Nome}{x.Resposta}").ToListAsync();
        var g = await db.Presentes.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Nome}{x.Valor}").ToListAsync();
        var y = await db.Promessas.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Valor}{x.RecebidaEm}").ToListAsync();
        var f = await db.Fornecedores.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Nome}{x.Preco}{x.Situacao}{x.Respostas}").ToListAsync();
        var m = await db.Membros.Where(x => x.EventoId == id).OrderBy(x => x.UsuarioId).Select(x => x.UsuarioId).ToListAsync();
        var v = await db.Versoes.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Id}{x.Nome}{x.Numero}{x.Desenho}").ToListAsync();
        var b = await db.Album.IgnoreQueryFilters().Where(x => x.EventoId == id).OrderBy(x => x.Id).Select(x => $"{x.Id}{x.Ordem}{x.Endereco}").ToListAsync();
        return string.Join("|", [.. v, .. b, $"{e.CodigoDoBuffet}", $"{e.NomeDoSalao}", .. m, .. c, .. g, .. y, .. f, e.Nome, $"{e.Endereco}", $"{e.Meta}", $"{e.CodigoConvite}", .. a, .. i, .. p]);
    });

    [Fact]
    public async Task O_banco_recusa_ler_ou_gravar_fora_do_evento_aberto()
    {
        var (dona, evento) = await site.Casal();
        await dona.Enviar(evento + "/aportes", new() { ["quem"] = "Dona", ["valor"] = "50", ["data"] = "2026-01-01" });
        var id = Guid.Parse(Id(evento));
        var (_, outro) = await site.Casal();

        Assert.Equal(0, await site.NoBanco(db => db.Aportes.CountAsync()));   // nenhum evento aberto: nada aparece
        await site.NoBanco(async db =>
        {
            db.Add(new Aporte { EventoId = id, Quem = "x", Valor = 1, Data = new(2027, 1, 1) });
            await Assert.ThrowsAsync<InvalidOperationException>(() => db.SaveChangesAsync());
            return 0;
        });
        await site.NoBanco(async db =>
        {
            db.AbrirEvento(Guid.Parse(Id(outro)));
            Assert.Equal(0, await db.Aportes.CountAsync());
            db.Add(new Aporte { EventoId = id, Quem = "x", Valor = 1, Data = new(2027, 1, 1) });
            await Assert.ThrowsAsync<InvalidOperationException>(() => db.SaveChangesAsync());
            Assert.Throws<InvalidOperationException>(() => db.AbrirEvento(id));
            return 0;
        });
    }

    [Fact]
    public async Task Convite_coloca_uma_pessoa_so()
    {
        var (dona, evento) = await site.Casal();
        var codigo = await site.NoBanco(db => db.Eventos.Where(e => e.Id == Guid.Parse(Id(evento))).Select(e => e.CodigoConvite).SingleAsync());
        var convite = $"/convite/{codigo}";

        var par = site.Abrir();
        Assert.Contains("/entrar", (await par.Enviar(convite, [])).Destino);
        await par.CriarConta("Par", convite);
        Assert.StartsWith(evento, (await par.Enviar(convite, [])).Destino);
        Assert.Equal(HttpStatusCode.OK, (await par.Ver("/api" + evento)).Status);

        var terceiro = site.Abrir();
        await terceiro.CriarConta("Terceiro");
        Assert.Equal(HttpStatusCode.NotFound, (await terceiro.Ver("/api" + convite)).Status);
        Assert.Contains("erro=link", (await terceiro.Enviar(convite, [])).Destino);
        Assert.Equal(HttpStatusCode.NotFound, (await terceiro.Ver("/api" + evento)).Status);
    }
}
