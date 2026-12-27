using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Plataforma.Nucleo;

/// <summary>Nome, preço e foto que a própria loja declara na página do produto. O que ela não declara fica vazio: nada é adivinhado.</summary>
public partial record PaginaDeLoja(string? Nome, decimal? Preco, Uri? Foto)
{
    // O começo só vale fora de uma palavra: sem isso, uma sequência enorme de letras seria relida a partir de cada letra.
    [GeneratedRegex("(?<![a-z:_-])([a-z:_-]{1,60})\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", RegexOptions.IgnoreCase, 200)]
    private static partial Regex Atributos();

    /// <summary>O miolo das fichas de produto, em uma única passada: página grande ou maldosa não prende o servidor.</summary>
    private static IEnumerable<string> Fichas(string html)
    {
        for (int i = 0; (i = html.IndexOf("<script", i, StringComparison.OrdinalIgnoreCase)) >= 0;)
        {
            var abre = html.IndexOf('>', i);
            if (abre < 0) yield break;
            var fecha = html.IndexOf("</script", abre, StringComparison.OrdinalIgnoreCase);
            if (fecha < 0) yield break;
            if (abre - i < 1000 && html.AsSpan(i, abre - i).Contains("ld+json", StringComparison.OrdinalIgnoreCase)) yield return html[(abre + 1)..fecha];
            i = fecha;
        }
    }

    private static IEnumerable<string> Metas(string html)
    {
        for (int i = 0; (i = html.IndexOf("<meta", i, StringComparison.OrdinalIgnoreCase)) >= 0;)
        {
            var fim = html.IndexOf('>', i);
            if (fim < 0) yield break;
            if (fim - i <= 4000) yield return html[i..fim];
            i = fim;
        }
    }

    public static PaginaDeLoja Ler(string html, Uri pagina)
    {
        string? nome = null, foto = null;
        decimal? preco = null;
        var outraMoeda = false;
        foreach (var ficha in Fichas(html).Take(20))
        {
            try
            {
                using var json = JsonDocument.Parse(ficha.Trim(), new() { AllowTrailingCommas = true, CommentHandling = JsonCommentHandling.Skip, MaxDepth = 32 });
                if (Produto(json.RootElement, 0) is not { } p) continue;
                nome = Texto(p, "name");
                foto = p.TryGetProperty("image", out var i) ? Imagem(i) : null;
                preco = p.TryGetProperty("offers", out var o) ? Oferta(o, ref outraMoeda) : null;
                break;
            }
            catch (Exception x) when (x is JsonException or InvalidOperationException) { }   // texto cortado no meio de um emoji também falha
        }
        var metas = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var meta in Metas(html).Take(300))
        {
            var a = Atributos().Matches(meta).GroupBy(x => x.Groups[1].Value.ToLowerInvariant()).ToDictionary(g => g.Key, g => g.First().Groups[2].Value + g.First().Groups[3].Value);
            if ((a.GetValueOrDefault("property") ?? a.GetValueOrDefault("name") ?? a.GetValueOrDefault("itemprop")) is { } chave && a.GetValueOrDefault("content") is { Length: > 0 } valor) metas.TryAdd(chave, valor);
        }
        nome ??= metas.GetValueOrDefault("og:title");
        foto ??= metas.GetValueOrDefault("og:image:secure_url") ?? metas.GetValueOrDefault("og:image");
        outraMoeda |= new[] { "product:price:currency", "og:price:currency", "priceCurrency" }.Any(k => metas.GetValueOrDefault(k) is { } moeda && !moeda.Trim().Equals("BRL", StringComparison.OrdinalIgnoreCase));
        if (outraMoeda) preco = null;   // dólar não vira real
        else preco ??= new[] { "product:price:amount", "og:price:amount", "price" }.Select(k => LerPreco(metas.GetValueOrDefault(k))).FirstOrDefault(x => x is not null);
        nome = nome is null ? null : EspacosJuntos(WebUtility.HtmlDecode(nome));
        return new(string.IsNullOrEmpty(nome) ? null : nome.Length > 120 ? nome[..120].TrimEnd() : nome, preco,
            foto is not null && Uri.TryCreate(pagina, WebUtility.HtmlDecode(foto), out var u) && u.Scheme is "https" or "http" ? new UriBuilder(u) { Scheme = "https", Port = u.IsDefaultPort ? 443 : u.Port }.Uri : null);
    }

    private static string EspacosJuntos(string t) => string.Join(' ', t.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    private static JsonElement? Produto(JsonElement e, int fundo)
    {
        if (fundo > 6) return null;
        if (e.ValueKind == JsonValueKind.Array)
        {
            foreach (var x in e.EnumerateArray()) if (Produto(x, fundo + 1) is { } achou) return achou;
            return null;
        }
        if (e.ValueKind != JsonValueKind.Object) return null;
        if (e.TryGetProperty("@type", out var t) && (t.ValueKind == JsonValueKind.Array ? t.EnumerateArray() : Enumerable.Repeat(t, 1)).Any(x => x.ValueKind == JsonValueKind.String && x.GetString()!.EndsWith("Product", StringComparison.Ordinal))) return e;
        foreach (var k in new[] { "@graph", "mainEntity", "hasVariant" }) if (e.TryGetProperty(k, out var x) && Produto(x, fundo + 1) is { } achou) return achou;
        return null;
    }

    private static string? Texto(JsonElement e, string k) => e.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
    private static string? Imagem(JsonElement e) => e.ValueKind switch
    {
        JsonValueKind.String => e.GetString(),
        JsonValueKind.Array => e.EnumerateArray().Select(Imagem).FirstOrDefault(x => x is not null),
        JsonValueKind.Object => Texto(e, "url") ?? Texto(e, "contentUrl"),
        _ => null,
    };
    private static decimal? Oferta(JsonElement e, ref bool outraMoeda)
    {
        if (e.ValueKind == JsonValueKind.Array)
        {
            decimal? menor = null;
            foreach (var x in e.EnumerateArray().Take(500)) if (Oferta(x, ref outraMoeda) is { } v && !(v >= menor)) menor = v;
            return menor;
        }
        if (e.ValueKind != JsonValueKind.Object) return null;
        if (Texto(e, "priceCurrency") is { } moeda && !moeda.Trim().Equals("BRL", StringComparison.OrdinalIgnoreCase)) { outraMoeda = true; return null; }
        foreach (var k in new[] { "price", "lowPrice" })
            if (e.TryGetProperty(k, out var v) && (v.ValueKind == JsonValueKind.Number ? v.TryGetDecimal(out var n) ? Cabe(n) : null : LerPreco(v.ValueKind == JsonValueKind.String ? v.GetString() : null)) is { } p) return p;
        return e.TryGetProperty("offers", out var dentro) ? Oferta(dentro, ref outraMoeda) : e.TryGetProperty("priceSpecification", out var s) ? Oferta(s, ref outraMoeda) : null;
    }

    /// <summary>Lojas escrevem 1299.9, 1299,90 e R$ 1.299,90. O último separador com uma ou duas casas depois é o dos centavos.</summary>
    internal static decimal? LerPreco(string? texto)
    {
        if (texto is null) return null;
        var t = new string([.. texto.Where(c => char.IsAsciiDigit(c) || c is '.' or ',')]);
        var corte = t.LastIndexOfAny(['.', ',']);
        var casas = t.Length - corte - 1;
        // Três casas é milhar ("1.299"); quatro ou mais, com um separador só, é preço com casas sobrando ("89.9000").
        var temCentavos = corte >= 0 && (casas is 1 or 2 || casas > 3 && t.IndexOfAny(['.', ',']) == corte);
        var limpo = temCentavos ? new string([.. t[..corte].Where(char.IsAsciiDigit)]) + "." + t[(corte + 1)..] : new string([.. t.Where(char.IsAsciiDigit)]);
        return decimal.TryParse(limpo, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var v) ? Cabe(v) : null;
    }
    private static decimal? Cabe(decimal v) => Math.Round(v, 2, MidpointRounding.AwayFromZero) is var r and > 0 and < 1_000_000 ? r : null;

    /// <summary>Só endereço da internet aberta. O link vem de fora: sem isto, ele faria o servidor visitar a rede interna.</summary>
    public static bool Publico(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
        var b = ip.GetAddressBytes();
        if (ip.AddressFamily == AddressFamily.InterNetwork)
            return !(b[0] is 0 or 10 or 127 or >= 224 || b[0] == 100 && b[1] is >= 64 and < 128 || b[0] == 169 && b[1] == 254 || b[0] == 172 && b[1] is >= 16 and < 32
                || b[0] == 192 && (b[1] == 168 || b[1] == 0 && b[2] is 0 or 2 || b[1] == 88 && b[2] == 99) || b[0] == 198 && (b[1] is 18 or 19 || b[1] == 51 && b[2] == 100) || b[0] == 203 && b[1] == 0 && b[2] == 113);
        // Em IPv6, só a faixa global, sem os túneis que levam a um IPv4 escondido.
        return (b[0] & 0xE0) == 0x20 && !(b[0] == 0x20 && b[1] == 0x02) && !(b[0] == 0x20 && b[1] == 0x01 && b[2] < 0x02) && !(b[0] == 0x20 && b[1] == 0x01 && b[2] == 0x0D && b[3] == 0xB8);
    }
}
