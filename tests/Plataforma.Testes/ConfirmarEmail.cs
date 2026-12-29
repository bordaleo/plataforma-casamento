using System.Net;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Plataforma.Web.Servicos;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Um e-mail digitado errado não pode dar a conta do casal ao dono do outro endereço.</summary>
[Collection("site")]
public class ConfirmarEmail(Site site)
{
    private const string Senha = "uma frase boa";
    private static string Novo() => $"{Guid.NewGuid():N}@exemplo.test";
    private static Dictionary<string, string> Festa() => new() { ["nome"] = "Lia e Rui", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = "38.000" };
    private static async Task<string> Manda(Navegador n, string rota, Dictionary<string, string> campos) => Para(await Mandar(n, rota, campos));
    private static async Task<bool> Confirmado(Navegador n) => (await Json(n, "/api/eu")).GetProperty("confirmado").GetBoolean();

    private async Task<(Navegador Nav, string Email)> Conta(string voltar = "")
    {
        var (n, email) = (site.Abrir(), Novo());
        Assert.StartsWith("/confirmar-email?voltar=", await Manda(n, "/conta/criar", new() { ["nome"] = "Lia", ["email"] = email, ["senha"] = Senha, ["voltar"] = voltar }));
        return (n, email);
    }

    private static string Errado(string codigo) => codigo == "111111" ? "222222" : "111111";

    [Fact]
    public async Task Sem_confirmar_a_conta_nao_cria_casamento_nem_aceita_convite()
    {
        var (dona, e) = await site.Casal("Dona");
        var convite = "/convite/" + (await Json(dona, "/api" + e)).GetProperty("evento").GetProperty("convite").GetString();
        var (n, email) = await Conta(convite);
        Assert.False(await Confirmado(n));
        Assert.Contains("erro=confirmar", await Manda(n, "/eventos", Festa()));
        Assert.Contains("erro=confirmar", await Manda(n, convite, []));
        Assert.Equal(1, (await Json(dona, "/api" + e)).GetProperty("evento").GetProperty("membros").GetArrayLength());

        var codigo = (await site.Codigos(email))[0];
        Assert.Contains("erro=codigo", await Manda(n, "/conta/confirmar", new() { ["codigo"] = Errado(codigo) }));
        Assert.False(await Confirmado(n));
        Assert.Equal(convite, await Manda(n, "/conta/confirmar", new() { ["codigo"] = $" {codigo[..3]} {codigo[3..]} ", ["voltar"] = convite }));
        Assert.True(await Confirmado(n));
        Assert.StartsWith(e, await Manda(n, convite, []));   // o convite continuou valendo
    }

    [Fact]
    public async Task Corrigir_o_email_invalida_o_codigo_e_o_link_de_senha_do_endereco_errado()
    {
        var (n, errado) = await Conta();
        var velho = (await site.Codigos(errado))[0];
        await site.Abrir().Enviar("/conta/esqueci", new() { ["email"] = errado });   // o dono do outro endereço tenta ficar com a conta
        var link = Regex.Match((await site.EmailsPara(errado))[0], @"/nova-senha\?u=(\S+)&t=(\S+)");

        var certo = Novo();
        Assert.Contains("aviso=codigo", await Manda(n, "/conta/email", new() { ["email"] = certo }));
        Assert.Contains("erro=link", (await site.Abrir().Enviar("/conta/nova-senha", new() { ["u"] = link.Groups[1].Value, ["t"] = link.Groups[2].Value, ["senha"] = "senha de outro" })).Destino);
        var novo = (await site.Codigos(certo))[0];
        if (velho != novo) Assert.Contains("erro=codigo", await Manda(n, "/conta/confirmar", new() { ["codigo"] = velho }));
        Assert.Equal("/eventos", await Manda(n, "/conta/confirmar", new() { ["codigo"] = novo }));
        Assert.Equal(certo, (await Json(n, "/api/eu")).GetProperty("email").GetString());
        Assert.Matches("^/e/", await Manda(n, "/eventos", Festa()));
        Assert.Equal("/eventos", (await site.Abrir().Enviar("/conta/entrar", new() { ["email"] = certo, ["senha"] = Senha })).Destino);
        Assert.Contains("erro=login", (await site.Abrir().Enviar("/conta/entrar", new() { ["email"] = errado, ["senha"] = Senha })).Destino);
        Assert.Contains("erro=emailfixo", await Manda(n, "/conta/email", new() { ["email"] = Novo() }));   // confirmado, não troca mais por aqui
    }

    [Fact]
    public async Task O_email_corrigido_precisa_ser_valido_e_de_mais_ninguem()
    {
        var (n, email) = await Conta();
        var ocupado = await site.Abrir().CriarConta("Outra");
        foreach (var (para, erro) in new[] { (ocupado, "emailusado"), (ocupado.ToUpperInvariant(), "emailusado"), ("sem-arroba", "emailusado"), (email.ToUpperInvariant(), "mesmoemail"), ("", "texto") })
            Assert.Contains("erro=" + erro, await Manda(n, "/conta/email", new() { ["email"] = para }));
        Assert.Equal(email, (await Json(n, "/api/eu")).GetProperty("email").GetString());
        Assert.Equal("/eventos", await Manda(n, "/conta/confirmar", new() { ["codigo"] = (await site.Codigos(email))[0] }));   // as recusas não estragaram o código
    }

    /// <summary>Conta aberta antes desta regra, já com casamento: não troca o e-mail sem provar nada.</summary>
    [Fact]
    public async Task Quem_ja_tem_casamento_nao_troca_o_email_por_aqui()
    {
        var (n, e) = await site.Casal();
        var id = (await Json(n, "/api/eu")).GetProperty("id").GetString();
        await site.NoBanco(db => db.Users.Where(u => u.Id == id).ExecuteUpdateAsync(s => s.SetProperty(u => u.EmailConfirmed, false)));
        Assert.Contains("erro=emailfixo", await Manda(n, "/conta/email", new() { ["email"] = Novo() }));
        Assert.Equal(HttpStatusCode.OK, (await n.Http.GetAsync("/api" + e)).StatusCode);   // e continua usando o que já tinha
    }

    [Fact]
    public async Task Chutar_codigos_trava_e_pedir_codigos_tem_limite()
    {
        var (n, email) = await Conta();
        var codigo = (await site.Codigos(email))[0];
        for (var i = 0; i < 10; i++) Assert.Contains("erro=codigo", await Manda(n, "/conta/confirmar", new() { ["codigo"] = Errado(codigo) }));
        Assert.Contains("erro=codigotravado", await Manda(n, "/conta/confirmar", new() { ["codigo"] = codigo }));
        Assert.False(await Confirmado(n));

        for (var i = 0; i < 4; i++) Assert.Contains("aviso=codigo", await Manda(n, "/conta/codigo", []));
        Assert.Contains("erro=codigosdemais", await Manda(n, "/conta/codigo", []));
        Assert.Contains("erro=codigosdemais", await Manda(n, "/conta/email", new() { ["email"] = Novo() }));
        Assert.Equal(5, (await site.Codigos(email, 5)).Length);
    }

    /// <summary>Alguém abre a conta com o e-mail de outra pessoa e espera. Quando a dona do e-mail chega, a conta fica só com ela.</summary>
    [Fact]
    public async Task Quem_usou_o_email_de_outra_pessoa_perde_a_conta_na_hora()
    {
        var (golpista, email) = await Conta();
        var dona = site.Abrir();
        await dona.Enviar("/conta/esqueci", new() { ["email"] = email });
        var link = Regex.Match((await site.EmailsPara(email))[0], @"/nova-senha\?u=(\S+)&t=(\S+)");
        Assert.Contains("aviso=senha-trocada", (await dona.Enviar("/conta/nova-senha", new() { ["u"] = link.Groups[1].Value, ["t"] = link.Groups[2].Value, ["senha"] = "a frase da dona" })).Destino);

        foreach (var rota in new[] { "/eventos", "/conta/email", "/conta/codigo", "/conta/confirmar" })
            Assert.Equal(HttpStatusCode.Unauthorized, (await Mandar(golpista, rota, new() { ["email"] = Novo(), ["codigo"] = "123456" })).StatusCode);
        Assert.False((await Json(golpista, "/api/eu")).TryGetProperty("id", out _));   // a tela dele pede para entrar de novo
        Assert.Contains("erro=login", (await site.Abrir().Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = Senha })).Destino);
        await dona.Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "a frase da dona" });
        Assert.True(await Confirmado(dona));   // o link do e-mail já provou que ele é dela
        Assert.Matches("^/e/", await Manda(dona, "/eventos", Festa()));
    }

    /// <summary>Soltar um endereço e voltar a ele com outra conta não rende mais mensagens à mesma caixa, nem de código nem de senha.</summary>
    [Fact]
    public async Task Trocar_de_conta_nao_enche_a_caixa_de_ninguem()
    {
        var vitima = $"{Guid.NewGuid():N}";
        for (var i = 0; i < 4; i++)
        {
            var n = site.Abrir();
            var apelido = $"{vitima}+{i}@exemplo.test";
            await Manda(n, "/conta/criar", new() { ["nome"] = "Lia", ["email"] = i % 2 == 0 ? $"{vitima}@exemplo.test" : apelido, ["senha"] = Senha });
            await site.Abrir().Enviar("/conta/esqueci", new() { ["email"] = i % 2 == 0 ? $"{vitima}@exemplo.test" : apelido });
            await Manda(n, "/conta/codigo", []);
            if (i > 2) Assert.Contains("erro=codigosdemais", await Manda(n, "/conta/codigo", []));
            Assert.Contains("aviso=codigo", await Manda(n, "/conta/email", new() { ["email"] = Novo() }));
        }
        var ultimo = site.Abrir();
        Assert.Contains("aviso=demais", await Manda(ultimo, "/conta/criar", new() { ["nome"] = "Lia", ["email"] = $"{vitima}@exemplo.test", ["senha"] = Senha }));   // a tela não diz que mandou
        await site.Abrir().Enviar("/conta/esqueci", new() { ["email"] = $"{vitima}@exemplo.test" });
        await Task.Delay(500);
        var chegaram = Directory.GetFiles(site.PastaDeEmails, "*.txt").Select(File.ReadAllText).Where(t => t.Contains("Para: " + vitima)).ToList();
        Assert.Equal((5, 3), (chegaram.Count(t => t.Contains("Assunto: Confirme")), chegaram.Count(t => t.Contains("Assunto: Crie outra senha"))));
    }

    [Fact]
    public async Task O_codigo_vale_meia_hora_e_depois_vence()
    {
        var relogio = new RelogioDeTeste();
        await using var outro = site.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<TimeProvider>(relogio)));
        async Task<(Navegador, string)> Nova()
        {
            var (n, email) = (new Navegador(outro.CreateClient(new() { AllowAutoRedirect = false })), Novo());
            await n.Enviar("/conta/criar", new() { ["nome"] = "Lia", ["email"] = email, ["senha"] = Senha });
            return (n, (await site.Codigos(email))[0]);
        }
        var ((a, codigoA), (b, codigoB)) = (await Nova(), await Nova());
        relogio.Passou += TimeSpan.FromMinutes(30);
        Assert.Equal("/eventos", await Manda(a, "/conta/confirmar", new() { ["codigo"] = codigoA }));
        relogio.Passou += TimeSpan.FromMinutes(11);
        Assert.Contains("erro=codigo", await Manda(b, "/conta/confirmar", new() { ["codigo"] = codigoB }));
    }

    private class RelogioDeTeste : TimeProvider
    {
        public TimeSpan Passou;
        public override DateTimeOffset GetUtcNow() => base.GetUtcNow() + Passou;
    }

    // Um site com limites pequenos, em que cada pedido diz de que rede vem.
    private (WebApplicationFactory<Program> Outro, RelogioDeTeste Relogio) ComLimites(Dictionary<string, string> limites, IEnviaEmail? correio = null)
    {
        var relogio = new RelogioDeTeste();
        return (site.WithWebHostBuilder(b =>
        {
            b.UseSetting("AtrasDeProxy", "true");
            foreach (var (k, v) in limites) b.UseSetting("Limites:" + k, v);
            b.ConfigureTestServices(s => { s.AddSingleton<TimeProvider>(relogio); if (correio is not null) s.AddSingleton(correio); });
        }), relogio);
    }

    private static Navegador Da(WebApplicationFactory<Program> onde, string rede)
    {
        var h = onde.CreateClient(new() { AllowAutoRedirect = false });
        h.DefaultRequestHeaders.Add("X-Forwarded-For", rede);
        h.DefaultRequestHeaders.Add("X-Forwarded-Proto", "http");
        return new(h);
    }

    [Fact]
    public async Task Atras_de_tres_intermediarios_vale_o_endereco_do_visitante_e_nao_o_forjado()
    {
        const string Meio = "172.70.1.1, 10.1.2.3";   // Cloudflare e a rede interna, iguais para todo mundo
        var (sem, _) = ComLimites(new() { ["ContaPorMinuto"] = "2" });
        await using var outro = sem.WithWebHostBuilder(b => b.UseSetting("SaltosDoProxy", "3"));
        async Task<HttpStatusCode> Tentar(string caminho) =>
            (await Da(outro, caminho).Enviar("/conta/entrar", new() { ["email"] = Novo(), ["senha"] = Senha })).Status;

        // O visitante troca o começo da lista a cada vez, e o limite dele continua contando.
        Assert.Equal(HttpStatusCode.Redirect, await Tentar($"1.1.1.1, 200.9.9.1, {Meio}"));
        Assert.Equal(HttpStatusCode.Redirect, await Tentar($"1.1.1.2, 200.9.9.1, {Meio}"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await Tentar($"1.1.1.3, 200.9.9.1, {Meio}"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await Tentar($"200.9.9.1, {Meio}"));   // sem nada forjado é a mesma pessoa
        // Outra pessoa, pelos mesmos intermediários e com o mesmo endereço forjado, não paga por ele.
        Assert.Equal(HttpStatusCode.Redirect, await Tentar($"1.1.1.3, 200.9.9.2, {Meio}"));
        Assert.Equal(HttpStatusCode.Redirect, await Tentar($"200.9.9.3, {Meio}"));
    }

    private static async Task<string> Criar(Navegador n, string? email = null)
    {
        var destino = (await n.Enviar("/conta/criar", new() { ["nome"] = "Lia", ["email"] = email ?? Novo(), ["senha"] = Senha })).Destino!;
        return Regex.Match(destino, "aviso=(.*)$").Groups[1].Value;
    }

    [Fact]
    public async Task Cada_rede_tem_uma_fatia_do_dia_e_o_site_tem_um_teto()
    {
        var (outro, relogio) = ComLimites(new() { ["CodigosPorRede"] = "3", ["CodigosPorDia"] = "20" });   // a fatia de cada rede é 4
        await using var _ = outro;
        for (var i = 1; i <= 3; i++) Assert.Equal("codigo", await Criar(Da(outro, $"2001:db8:1:1::{i}")));   // endereços diferentes da mesma casa
        Assert.Equal("semvaga", await Criar(Da(outro, "2001:db8:1:1::9")));   // acabou a hora
        relogio.Passou += TimeSpan.FromMinutes(61);
        Assert.Equal("codigo", await Criar(Da(outro, "2001:db8:1:1::a")));
        Assert.Equal("semvaga", await Criar(Da(outro, "2001:db8:1:1::b")));   // acabou a fatia do dia
        foreach (var rede in new[] { "200.1.1.1", "200.1.1.2", "200.1.1.3", "2001:db8:1:2::1" })
        {
            for (var i = 0; i < 3; i++) Assert.Equal("codigo", await Criar(Da(outro, rede)));
        }
        relogio.Passou += TimeSpan.FromMinutes(61);
        foreach (var rede in new[] { "200.1.1.1", "200.1.1.2", "200.1.1.3", "2001:db8:1:2::1" }) Assert.Equal("codigo", await Criar(Da(outro, rede)));
        var tarde = Da(outro, "200.1.1.4");
        Assert.Equal("semvaga", await Criar(tarde));   // foram os 20 do site
        Assert.Contains("erro=semvaga", await Manda(tarde, "/conta/codigo", []));
        Assert.Contains("erro=trocadepois", await Manda(tarde, "/conta/email", new() { ["email"] = Novo() }));
        relogio.Passou += TimeSpan.FromDays(1);
        Assert.Contains("aviso=codigo", await Manda(tarde, "/conta/codigo", []));
    }

    [Fact]
    public async Task Codigo_que_nao_saiu_e_troca_recusada_devolvem_a_vez()
    {
        var servico = new CorreioFora();
        var (outro, _) = ComLimites(new() { ["CodigosPorRede"] = "2", ["CodigosPorDia"] = "10" }, servico);   // a fatia de cada rede também é 2
        await using var __ = outro;
        var n = Da(outro, "200.2.2.2");
        var ocupado = await site.Abrir().CriarConta("Outra");
        Assert.Equal("codigo", await Criar(n));
        for (var i = 1; i <= 12; i++)   // mais que qualquer um dos limites
        {
            for (var espera = 0; espera < 200 && servico.Falhou < i; espera++) await Task.Delay(20);
            await Task.Delay(50);   // a vez volta logo depois da falha
            Assert.Contains("aviso=codigo", await Manda(n, "/conta/codigo", []));
        }
        for (var espera = 0; espera < 200 && servico.Falhou < 13; espera++) await Task.Delay(20);
        await Task.Delay(50);
        servico.NoAr = true;
        // Perguntar por endereços dos outros gasta a vez de quem pergunta: senão daria para descobrir, um a um, quem tem conta aqui.
        for (var i = 0; i < 5; i++) Assert.Contains("erro=emailusado", await Manda(n, "/conta/email", new() { ["email"] = ocupado }));
        Assert.Contains("erro=codigosdemais", await Manda(n, "/conta/email", new() { ["email"] = ocupado }));
        // A vez da rede volta: outra pessoa no mesmo Wi-Fi não paga por isso.
        var vizinha = Da(outro, "200.2.2.2");
        Assert.Equal("codigo", await Criar(vizinha));
        Assert.Contains("aviso=codigo", await Manda(vizinha, "/conta/codigo", []));
        Assert.Contains("erro=semvaga", await Manda(vizinha, "/conta/codigo", []));   // o que saiu continua contando
    }

    private class CorreioFora : IEnviaEmail
    {
        public volatile bool NoAr;
        public volatile int Falhou;
        public Task Enviar(Email email, CancellationToken ct = default)
        {
            if (NoAr) return Task.CompletedTask;
            Falhou++;
            throw new HttpRequestException("fora do ar");
        }
    }

    [Fact]
    public async Task Pedidos_de_senha_contam_por_rede_sem_dizer_quem_tem_conta()
    {
        var (outro, relogio) = ComLimites(new() { ["SenhaPorRede"] = "3", ["CodigosPorRede"] = "1" });
        await using var _ = outro;
        var email = await site.Abrir().CriarConta("Lia");
        async Task<string> Pedir(string rede, string de) => (await Da(outro, rede).Enviar("/conta/esqueci", new() { ["email"] = de })).Destino!;
        for (var i = 0; i < 3; i++) Assert.Equal("/entrar?aviso=email-enviado", await Pedir("200.3.3.3", Novo()));   // contas que não existem também contam
        Assert.Equal("/esqueci-a-senha?erro=senhasdemais", await Pedir("200.3.3.3", Novo()));
        Assert.Equal("/esqueci-a-senha?erro=senhasdemais", await Pedir("200.3.3.3", email));
        Assert.Equal("codigo", await Criar(Da(outro, "200.3.3.3")));   // cadastro e senha não gastam a vez um do outro
        Assert.Equal("semvaga", await Criar(Da(outro, "200.3.3.3")));
        Assert.Equal("/entrar?aviso=email-enviado", await Pedir("200.3.3.4", email));
        Assert.Contains("/nova-senha?", (await site.EmailsPara(email))[0]);
        relogio.Passou += TimeSpan.FromHours(25);
        Assert.Equal("/entrar?aviso=email-enviado", await Pedir("200.3.3.3", Novo()));
    }

    /// <summary>"lia+x" chega à caixa de "lia", mas quem abre uma conta assim não pode travar a dela.</summary>
    [Fact]
    public async Task Outra_conta_da_mesma_caixa_nao_trava_o_codigo_nem_a_senha_de_ninguem()
    {
        var nome = $"{Guid.NewGuid():N}";
        var (outra, dona, email, apelido) = (site.Abrir(), site.Abrir(), $"{nome}@exemplo.test", $"{nome}+x@exemplo.test");
        Assert.Equal("codigo", await Criar(outra, apelido));
        for (var i = 0; i < 11; i++) await Manda(outra, "/conta/confirmar", new() { ["codigo"] = "1" });
        Assert.Equal("codigo", await Criar(dona, email));
        Assert.Equal("/eventos", await Manda(dona, "/conta/confirmar", new() { ["codigo"] = (await site.Codigos(email))[0] }));
        for (var i = 0; i < 4; i++) await site.Abrir().Enviar("/conta/esqueci", new() { ["email"] = apelido });
        await site.Abrir().Enviar("/conta/esqueci", new() { ["email"] = email });
        Assert.Contains("/nova-senha?", (await site.EmailsPara(email))[0]);
    }

    [Theory]
    [InlineData("2001:db8:1:1::1", "2001:db8:1:1:ffff::9", true)] [InlineData("2001:db8:1:1::1", "2001:db8:1:2::1", false)]
    [InlineData("200.1.2.3", "::ffff:200.1.2.3", true)] [InlineData("200.1.2.3", "200.1.2.4", false)]
    public void A_mesma_rede_conta_uma_vez(string a, string b, bool mesma) => Assert.Equal(mesma, Rede.De(IPAddress.Parse(a)) == Rede.De(IPAddress.Parse(b)));

    [Theory]
    [InlineData("Lia@Gmail.com", "l.i.a+festa@googlemail.com", true)] [InlineData("lia@x.test", "lia+a@X.test", true)]
    [InlineData("l.ia@x.test", "lia@x.test", false)] [InlineData("lia@x.test", "lia@y.test", false)]
    public void A_mesma_caixa_conta_uma_vez(string a, string b, bool mesma) => Assert.Equal(mesma, LimitePorConta.Caixa(a) == LimitePorConta.Caixa(b));

    [Fact]
    public async Task Quem_nao_entrou_nao_usa_estas_rotas()
    {
        foreach (var rota in new[] { "/conta/confirmar", "/conta/codigo", "/conta/email" })
            Assert.Equal(HttpStatusCode.Unauthorized, (await Mandar(site.Abrir(), rota, new() { ["codigo"] = "123456", ["email"] = Novo() })).StatusCode);
        var (n, email) = await Conta("//outro.exemplo");
        Assert.Equal("/eventos", await Manda(n, "/conta/confirmar", new() { ["codigo"] = (await site.Codigos(email))[0], ["voltar"] = "//outro.exemplo" }));
    }
}
