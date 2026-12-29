using System.Net;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using Plataforma.Web.Servicos;

namespace Plataforma.Testes;

[Collection("site")]
public class FotosEEmails(Site site)
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3];

    private static async Task<string> Mandar(Navegador n, string evento, byte[] foto)
    {
        var token = await n.Token();
        using var corpo = new MultipartFormDataContent { { new StringContent(token), "__RequestVerificationToken" }, { new ByteArrayContent(foto), "foto", "foto.png" } };
        return (await n.Http.PostAsync(evento + "/foto", corpo)).Headers.Location!.ToString();
    }

    [Fact]
    public async Task Foto_so_abre_para_quem_e_do_evento()
    {
        var (dona, evento) = await site.Casal();
        var (intruso, _) = await site.Casal();
        Assert.Contains("aviso=salvo", await Mandar(dona, evento, Png));
        var r = await dona.Http.GetAsync(evento + "/foto");
        Assert.Equal("image/png", r.Content.Headers.ContentType!.MediaType);
        Assert.Equal(Png, await r.Content.ReadAsByteArrayAsync());
        Assert.Equal(HttpStatusCode.NotFound, (await intruso.Ver(evento + "/foto")).Status);
        Assert.Equal(HttpStatusCode.Redirect, (await site.Abrir().Ver(evento + "/foto")).Status);
    }

    [Fact]
    public async Task Recusa_o_que_nao_e_foto()
    {
        var (n, evento) = await site.Casal();
        Assert.Contains("erro=foto", await Mandar(n, evento, "<svg onload=alert(1)>"u8.ToArray()));
        Assert.Contains("erro=foto", await Mandar(n, evento, [.. Png, .. new byte[Imagem.Maximo]]));
        Assert.Contains("erro=foto", await Mandar(n, evento, []));
    }

    /// <summary>Finge ser o serviço de fora: nada sai do computador.</summary>
    private class Falso(string resposta) : HttpMessageHandler
    {
        public string Endereco = "", Corpo = "", Chave = "";
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct)
        {
            Endereco = r.RequestUri!.ToString();
            Corpo = await r.Content!.ReadAsStringAsync(ct);
            Chave = r.Headers.TryGetValues("api-key", out var v) ? v.Single() : "";
            return new(HttpStatusCode.OK) { Content = new StringContent(resposta) };
        }
    }

    private static IConfiguration Config(params (string, string)[] c) =>
        new ConfigurationBuilder().AddInMemoryCollection(c.Select(x => KeyValuePair.Create(x.Item1, (string?)x.Item2))).Build();

    [Fact]
    public async Task Cloudinary_usa_pasta_propria_e_nunca_manda_o_segredo()
    {
        var falso = new Falso("""{"secure_url":"https://res.cloudinary.com/x/foto.jpg"}""");
        var fotos = new FotosCloudinary(new(falso), Config(("Cloudinary:Nuvem", "nuvem"), ("Cloudinary:Chave", "123"), ("Cloudinary:Segredo", "segredo-falso")), TimeProvider.System);
        var id = Guid.NewGuid();
        Assert.Equal("https://res.cloudinary.com/x/foto.jpg", await fotos.Guardar(id, Png));
        Assert.Equal("https://api.cloudinary.com/v1_1/nuvem/image/upload", falso.Endereco);
        Assert.Contains($"casamento/{id:N}", falso.Corpo);
        Assert.Contains("signature", falso.Corpo);
        Assert.Contains("authenticated", falso.Corpo);
        Assert.DoesNotContain("segredo-falso", falso.Corpo);

        // Tirar uma foto do álbum apaga o arquivo certo, e a do presente de mesmo número continua.
        var foto = Guid.NewGuid();
        await fotos.Apagar(id, foto, IFotos.Album);
        Assert.Equal("https://api.cloudinary.com/v1_1/nuvem/image/destroy", falso.Endereco);
        Assert.Contains($"casamento/{id:N}-album-{foto:N}", falso.Corpo);
        Assert.Contains("authenticated", falso.Corpo);
        Assert.DoesNotContain("segredo-falso", falso.Corpo);
    }

    [Fact]
    public async Task Brevo_monta_o_pedido_certo()
    {
        var falso = new Falso("{}");
        await new EmailBrevo(new(falso), Config(("Brevo:ApiKey", "chave-falsa"), ("Email:Remetente", "oi@exemplo.test"), ("Marca:Nome", "Marca")))
            .Enviar(new("para@exemplo.test", "Assunto", "Texto"));
        Assert.Equal("https://api.brevo.com/v3/smtp/email", falso.Endereco);
        Assert.Equal("chave-falsa", falso.Chave);
        Assert.Contains("para@exemplo.test", falso.Corpo);
    }

    [Fact]
    public async Task Sem_a_chave_nada_e_enviado_e_o_erro_diz_o_nome_dela()
    {
        var falso = new Falso("{}");
        var x = await Assert.ThrowsAsync<InvalidOperationException>(() => new EmailBrevo(new(falso), Config(("Brevo:ApiKey", ""), ("Email:Remetente", "oi@exemplo.test"))).Enviar(new("para@exemplo.test", "Assunto", "Texto")));
        Assert.Equal("Falta Brevo__ApiKey", x.Message);
        x = await Assert.ThrowsAsync<InvalidOperationException>(() => new FotosCloudinary(new(falso), Config(("Cloudinary:Nuvem", "nuvem")), TimeProvider.System).Guardar(Guid.NewGuid(), Png));
        Assert.Equal("Falta Cloudinary__Chave", x.Message);
        Assert.Equal("", falso.Endereco);
    }
}
