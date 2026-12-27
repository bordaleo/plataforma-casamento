using System.Globalization;
using System.Text;
using Plataforma.Web.Dominio;

namespace Plataforma.Web.Servicos;

/// <summary>Eventos de agenda (.ics): o presente combinado para outro mês e a reunião com um fornecedor. Abre na agenda do celular, sem passar por ninguém.</summary>
public static class Lembrete
{
    /// <summary>Dia 6, depois do quinto dia útil da maioria dos salários. Sempre antes da festa e nunca no passado: na véspera, só sobra hoje. Nulo se a festa já chegou.</summary>
    public static DateOnly? Dia(DateOnly mes, DateOnly hoje, DateOnly? festa)
    {
        if (festa <= hoje) return null;
        var d = mes.AddDays(5) > hoje ? mes.AddDays(5) : hoje.AddDays(1);
        return festa is { } f && d >= f ? f.AddDays(-1) : d;
    }

    public static string Ics(Promessa x, string casal, string link, DateOnly dia, DateTime agora)
    {
        var valor = x.Valor.ToString("C", CultureInfo.GetCultureInfo("pt-BR")).Replace('\u00a0', ' ');
        return Montar($"{x.Id:N}@presente", $"DTSTART;VALUE=DATE:{dia:yyyyMMdd}", $"DTEND;VALUE=DATE:{dia.AddDays(1):yyyyMMdd}", $"Pix do presente de {casal}: {valor}",
            $"{x.Presente!.Nome}, {valor}. O convite está aqui: {link}\nSe já mandou, pode apagar este lembrete.", "TRIGGER:PT10H", agora, ["TRANSP:TRANSPARENT", "URL:" + link]);
    }

    /// <summary>A reunião com um fornecedor, no horário do relógio de quem abrir. Sem horário, ocupa o dia.</summary>
    public static string DaReuniao(Fornecedor x, DateTime agora)
    {
        var (dia, titulo) = (x.ReuniaoDia!.Value, $"Reunião: {x.Nome} ({x.Item!.Descricao})");
        var texto = x.Contato is null ? "Levem as perguntas que estão em Fornecedores." : $"Contato: {x.Contato}\nLevem as perguntas que estão em Fornecedores.";
        if (x.ReuniaoHora is not { } hora) return Montar($"{x.Id:N}@reuniao", $"DTSTART;VALUE=DATE:{dia:yyyyMMdd}", $"DTEND;VALUE=DATE:{dia.AddDays(1):yyyyMMdd}", titulo, texto, "TRIGGER:PT8H", agora, []);
        var comeca = dia.ToDateTime(hora);
        return Montar($"{x.Id:N}@reuniao", $"DTSTART:{comeca:yyyyMMdd'T'HHmmss}", $"DTEND:{comeca.AddHours(1):yyyyMMdd'T'HHmmss}", titulo, texto, "TRIGGER:-PT2H", agora, []);
    }

    private static string Montar(string uid, string comeca, string termina, string titulo, string texto, string aviso, DateTime agora, string[] mais)
    {
        string[] linhas =
        [
            "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lembrete//PT-BR", "METHOD:PUBLISH", "BEGIN:VEVENT",
            "UID:" + uid, $"DTSTAMP:{agora:yyyyMMdd'T'HHmmss'Z'}", comeca, termina, "SUMMARY:" + Texto(titulo), "DESCRIPTION:" + Texto(texto), .. mais,
            "BEGIN:VALARM", "ACTION:DISPLAY", aviso, "DESCRIPTION:" + Texto(titulo), "END:VALARM", "END:VEVENT", "END:VCALENDAR",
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
