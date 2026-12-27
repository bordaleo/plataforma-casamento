using System.Globalization;
using System.Text;
using Plataforma.Web.Dominio;

namespace Plataforma.Web.Servicos;

/// <summary>Um evento de agenda (.ics) para quem combinou o presente para outro mês. Abre na agenda do celular, sem passar por ninguém.</summary>
public static class Lembrete
{
    /// <summary>Dia 6, depois do quinto dia útil da maioria dos salários. Nunca depois da festa nem no passado.</summary>
    public static DateOnly Dia(DateOnly mes, DateOnly hoje, DateOnly? festa)
    {
        var d = mes.AddDays(5);
        if (festa is { } f && d >= f) d = f.AddDays(-1);
        return d <= hoje ? hoje.AddDays(1) : d;
    }

    public static string Ics(Promessa x, string casal, string link, DateOnly dia, DateTime agora)
    {
        var valor = x.Valor.ToString("C", CultureInfo.GetCultureInfo("pt-BR")).Replace('\u00a0', ' ');
        string[] linhas =
        [
            "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lembrete de presente//PT-BR", "METHOD:PUBLISH", "BEGIN:VEVENT",
            $"UID:{x.Id:N}@presente", $"DTSTAMP:{agora:yyyyMMdd'T'HHmmss'Z'}", $"DTSTART;VALUE=DATE:{dia:yyyyMMdd}", $"DTEND;VALUE=DATE:{dia.AddDays(1):yyyyMMdd}", "TRANSP:TRANSPARENT",
            "SUMMARY:" + Texto($"Pix do presente de {casal}: {valor}"),
            "DESCRIPTION:" + Texto($"{x.Presente!.Nome}, {valor}. O convite está aqui: {link}\nSe já mandou, pode apagar este lembrete."),
            "URL:" + link,
            "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT10H", "DESCRIPTION:" + Texto($"Presente de {casal}"), "END:VALARM", "END:VEVENT", "END:VCALENDAR",
        ];
        return string.Concat(linhas.Select(l => Dobrar(l) + "\r\n"));
    }

    private static string Texto(string t) => t.Replace("\\", "\\\\").Replace(";", "\\;").Replace(",", "\\,").Replace("\r", "").Replace("\n", "\\n");

    /// <summary>A norma pede linhas de até 75 bytes. A quebra nunca cai no meio de uma letra acentuada.</summary>
    private static string Dobrar(string linha)
    {
        var (sai, conta) = (new StringBuilder(), 0);
        foreach (var letra in linha.EnumerateRunes())
        {
            if (conta + letra.Utf8SequenceLength > 73) { sai.Append("\r\n "); conta = 1; }
            sai.Append(letra);
            conta += letra.Utf8SequenceLength;
        }
        return sai.ToString();
    }
}
