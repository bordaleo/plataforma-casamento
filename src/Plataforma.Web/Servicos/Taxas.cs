using System.Net;
using System.Globalization;
using System.Text.Json;

namespace Plataforma.Web.Servicos;

/// <summary>CDI em % ao ano (série 4389) e poupança em % ao mês (série 195), com o dia a que se referem.</summary>
public record TaxasDoDia(decimal Cdi, decimal Poupanca, DateOnly Em);

/// <summary>
/// Busca as taxas públicas do Banco Central duas vezes por dia, por trás: nenhuma página espera por elas.
/// Sem resposta, o painel continua funcionando e só deixa de estimar o rendimento.
/// </summary>
public class Taxas(IConfiguration config, ILogger<Taxas> log) : BackgroundService
{
    public TaxasDoDia? Atuais { get; private set; }

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        var endereco = config["Taxas:Endereco"];
        if (string.IsNullOrWhiteSpace(endereco)) return;
        using var http = new HttpClient { BaseAddress = new(endereco), Timeout = TimeSpan.FromSeconds(15) };
        for (var falhas = 0; !ct.IsCancellationRequested;)
        {
            var deu = false;
            try
            {
                var cdi = await Buscar(http, 4389, ct);
                var poupanca = await Buscar(http, 195, ct);
                Atuais = new(cdi.Valor, poupanca.Valor, cdi.Dia);
                deu = true;
            }
            catch (Exception e) when (!ct.IsCancellationRequested)   // a taxa é opcional: nenhuma resposta estranha pode derrubar o site
            {
                log.LogWarning("As taxas do Banco Central não vieram: {Motivo}", e.Message);
            }
            try { await Task.Delay(deu ? TimeSpan.FromHours(12) : TimeSpan.FromMinutes(Math.Min(++falhas, 10)), ct); }
            catch (OperationCanceledException) { return; }
        }
    }

    /// <summary>O Banco Central às vezes prende um endereço em "304, nada mudou" para quem não tem nada guardado. Pedir um dia a mais troca o endereço.</summary>
    public static async Task<(decimal Valor, DateOnly Dia)> Buscar(HttpClient http, int serie, CancellationToken ct)
    {
        for (var dias = 1; ; dias++)
        {
            using var r = await http.GetAsync($"bcdata.sgs.{serie}/dados/ultimos/{dias}?formato=json", ct);
            if (r.StatusCode == HttpStatusCode.NotModified && dias < 5) continue;
            return Ler(await r.EnsureSuccessStatusCode().Content.ReadAsStringAsync(ct));
        }
    }

    /// <summary>Lê o dia mais novo de [{"data":"23/12/2026","valor":"13.65"}] e recusa número fora do possível.</summary>
    public static (decimal Valor, DateOnly Dia) Ler(string json)
    {
        using var d = JsonDocument.Parse(json);
        static DateOnly Dia(JsonElement x) => DateOnly.ParseExact(x.GetProperty("data").GetString()!, "dd/MM/yyyy", CultureInfo.InvariantCulture);
        var x = d.RootElement.EnumerateArray().MaxBy(Dia);
        var valor = decimal.Parse(x.GetProperty("valor").GetString()!, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture);
        if (valor is <= 0 or > 60) throw new FormatException($"Taxa fora do esperado: {valor}");
        return (valor, Dia(x));
    }
}
