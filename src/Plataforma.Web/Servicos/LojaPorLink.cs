using System.Net;
using System.Net.Sockets;
using System.Text;
using Plataforma.Nucleo;

namespace Plataforma.Web.Servicos;

public record ProdutoDaLoja(string? Nome, decimal? Preco, byte[]? Foto);

/// <summary>
/// Abre uma vez a página de um produto que o casal colou e lê o que a loja declara.
/// Só https, só internet aberta, com limite de tempo, de tamanho e de desvios. Não finge ser um navegador: loja que não quer robô responde não, e o casal preenche à mão.
/// </summary>
public class LojaPorLink(HttpClient http)
{
    private const int MaximoDaPagina = 4 * 1024 * 1024;

    public static SocketsHttpHandler Conexao() => new()
    {
        AllowAutoRedirect = false, UseCookies = false, UseProxy = false, AutomaticDecompression = DecompressionMethods.All, MaxResponseHeadersLength = 64, ConnectTimeout = TimeSpan.FromSeconds(8),
        // O endereço é conferido aqui, na hora de conectar: um nome que muda de lugar entre a conferência e a visita não passa.
        ConnectCallback = async (c, ct) =>
        {
            // IPv4 na frente: há rede que anuncia IPv6 e não entrega. Um endereço mudo não gasta o tempo dos outros.
            var ips = (await Dns.GetHostAddressesAsync(c.DnsEndPoint.Host, ct)).Where(PaginaDeLoja.Publico).OrderBy(x => x.AddressFamily == AddressFamily.InterNetworkV6).Take(4).ToArray();
            foreach (var ip in ips)
            {
                using var prazo = CancellationTokenSource.CreateLinkedTokenSource(ct);
                prazo.CancelAfter(TimeSpan.FromSeconds(2));
                var s = new Socket(ip.AddressFamily, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
                try { await s.ConnectAsync(ip, c.DnsEndPoint.Port, prazo.Token); return new NetworkStream(s, ownsSocket: true); }
                catch (Exception x) when (x is SocketException or OperationCanceledException && !ct.IsCancellationRequested) { s.Dispose(); }
                catch { s.Dispose(); throw; }
            }
            throw new HttpRequestException("Endereço fora da internet aberta ou sem resposta.");
        },
    };

    public static Uri? Link(string? texto) =>
        texto is { Length: > 0 and <= 1000 } && Uri.TryCreate(texto.Trim(), UriKind.Absolute, out var u) && Aceita(u) ? u : null;
    private static bool Aceita(Uri u) => u.Scheme == Uri.UriSchemeHttps && u.Port == 443 && u.UserInfo == "" && u.HostNameType == UriHostNameType.Dns && u.Host.Contains('.');

    public async Task<ProdutoDaLoja?> Ler(Uri link, CancellationToken pedido)
    {
        using var prazo = CancellationTokenSource.CreateLinkedTokenSource(pedido);
        prazo.CancelAfter(TimeSpan.FromSeconds(12));
        try
        {
            if (await Baixar(link, "text/html,application/xhtml+xml", MaximoDaPagina, prazo.Token) is not var (bytes, letras, pagina)) return null;
            var p = PaginaDeLoja.Ler(letras.GetString(bytes), pagina);
            if (p.Nome is null && p.Foto is null) return null;
            byte[]? foto = null;
            if (p.Foto is { } f && Aceita(f))
                try { foto = await Baixar(f, "image/jpeg,image/png,image/webp", Imagem.Maximo, prazo.Token) is var (b, _, _) && Imagem.Tipo(b) is not null ? b : null; }
                catch (Exception x) when (Falhou(x, pedido)) { }   // sem a foto, o nome e o preço ainda servem
            return new(p.Nome, p.Preco, foto);
        }
        catch (Exception x) when (Falhou(x, pedido)) { return null; }
    }

    private static bool Falhou(Exception x, CancellationToken pedido) =>
        x is HttpRequestException or IOException or SocketException or InvalidDataException or System.Text.RegularExpressions.RegexMatchTimeoutException || x is OperationCanceledException && !pedido.IsCancellationRequested;

    private async Task<(byte[] Bytes, Encoding Letras, Uri Pagina)?> Baixar(Uri u, string aceita, int maximo, CancellationToken ct)
    {
        for (var desvio = 0; desvio < 6; desvio++)
        {
            using var m = new HttpRequestMessage(HttpMethod.Get, u);
            m.Headers.TryAddWithoutValidation("Accept", aceita);
            m.Headers.TryAddWithoutValidation("Accept-Language", "pt-BR,pt;q=0.9");
            m.Headers.TryAddWithoutValidation("User-Agent", "Mozilla/5.0 (compatible; LeitorDeLink/1.0)");
            using var r = await http.SendAsync(m, HttpCompletionOption.ResponseHeadersRead, ct);
            if ((int)r.StatusCode is >= 300 and < 400 && r.Headers.Location is { } para)
            {
                u = new Uri(u, para);
                if (!Aceita(u)) return null;
                continue;
            }
            if (!r.IsSuccessStatusCode || r.Content.Headers.ContentLength > maximo) return null;
            await using var s = await r.Content.ReadAsStreamAsync(ct);
            using var tudo = new MemoryStream();
            var pedaco = new byte[64 * 1024];
            for (int n; (n = await s.ReadAsync(pedaco, ct)) > 0;)
            {
                if (tudo.Length + n > maximo) return null;
                tudo.Write(pedaco, 0, n);
            }
            var latino = r.Content.Headers.ContentType?.CharSet?.Trim('"') is { } c && (c.StartsWith("iso-8859", StringComparison.OrdinalIgnoreCase) || c.StartsWith("windows-125", StringComparison.OrdinalIgnoreCase));
            return (tudo.ToArray(), latino ? Encoding.Latin1 : Encoding.UTF8, u);
        }
        return null;
    }
}
