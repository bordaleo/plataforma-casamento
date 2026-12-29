using System.Globalization;

namespace Plataforma.Web.Dominio;

/// <summary>Do menor para o maior: quem tem um plano tem tudo dos anteriores.</summary>
public enum Plano { Gratis, Cerimonia, FestaCompleta }

/// <summary>
/// O que é de cada plano, num lugar só. A tela tem a mesma lista em lib/planos.js.
/// Nada é apagado por falta de plano: o que o casal guardou fica no banco, só não aparece, e volta se o plano mudar.
/// </summary>
public class Planos(IConfiguration config, IHostEnvironment ambiente)
{
    /// <summary>Desligado, todos usam tudo. Só se liga quando der para comprar.</summary>
    public bool Ligados { get; } = Sim(config["Planos:Ligados"]);
    /// <summary>Deixa trocar de plano sem pagar, para testar. Nunca vale fora do computador de quem desenvolve.</summary>
    public bool Teste { get; } = Sim(config["Planos:Teste"]) && ambiente.IsDevelopment();
    /// <summary>Os preços moram na configuração. Sem eles, a tela mostra os planos sem valor.</summary>
    public object Precos { get; } = new { Cerimonia = Centavos(config["Planos:PrecoCerimonia"]), FestaCompleta = Centavos(config["Planos:PrecoFestaCompleta"]) };

    // Um valor mal escrito no servidor não pode derrubar o painel nem os convites: vale como vazio, e Configuracao.Pendencias avisa.
    public static bool Sim(string? texto) => bool.TryParse(texto?.Trim(), out var sim) && sim;
    /// <summary>Aceita "10.50", "10,50" e "R$ 1.010,50". O que não dá para ler fica sem preço.</summary>
    public static long? Centavos(string? texto)
    {
        var t = (texto ?? "").Replace("R$", "").Trim();
        if (t.Contains(',')) t = t.Replace(".", "").Replace(',', '.');
        return decimal.TryParse(t, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var v) && v is > 0 and < 100_000 ? (long)(v * 100) : null;
    }

    /// <summary>Casamento criado com os planos desligados fica com tudo para sempre.</summary>
    public Plano DeQuemChega => Ligados ? Plano.Gratis : Plano.FestaCompleta;

    public static Plano DoVisual(string? visual) => (visual ?? "").Split('&').LastOrDefault(x => x.StartsWith("visual=")) switch
    {
        "visual=jornal" or "visual=cinema" => Plano.Cerimonia,
        "visual=cor" => Plano.FestaCompleta,
        _ => Plano.Gratis,
    };

    public Plano De(Evento e) => Ligados ? e.Plano : Plano.FestaCompleta;
    public bool Tem(Evento e, Plano plano) => De(e) >= plano;
    public bool TemVisual(Evento e, string? visual) => Tem(e, DoVisual(visual));
    public bool TemCara(Evento e) => Tem(e, Plano.FestaCompleta);
    /// <summary>O convidado acha a mesa dele no mapa e, se o casal deixar, escolhe a cadeira.</summary>
    public bool TemLugares(Evento e) => Tem(e, Plano.FestaCompleta);

    /// <summary>As fotos do convite, além da capa.</summary>
    public bool TemAlbum(Evento e) => Tem(e, Plano.Cerimonia);
    public bool TemVersoes(Evento e) => Tem(e, Plano.FestaCompleta);
    public bool TemBuffet(Evento e) => Tem(e, Plano.FestaCompleta);

    // O que vale agora, para o convidado e para o painel.
    public string? Visual(Evento e) => TemVisual(e, e.Visual) ? e.Visual : null;
    public string? Cara(Evento e) => TemCara(e) ? e.CaraDoPainel : null;
    /// <summary>"Feito com Daqui ao Altar" no fim do convite.</summary>
    public bool Assina(Evento e) => !Ligados || e.Plano == Plano.Gratis;
}
