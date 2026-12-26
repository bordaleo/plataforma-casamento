namespace Plataforma.Web.Servicos;

/// <summary>Nome e estilo da plataforma. Só mudam aqui: seção "Marca" do appsettings.json.</summary>
public class Marca
{
    public string Nome { get; set; } = "Nome provisório";
    public string Frase { get; set; } = "";
    /// <summary>a, b ou c. As cores, letras e espaços de cada um ficam em Estilos/temas.css.</summary>
    public string Estilo { get; set; } = "a";
}

/// <summary>Data de hoje no Brasil: o servidor fica em outro fuso.</summary>
public class Relogio(TimeProvider tempo)
{
    private static readonly TimeZoneInfo Brasilia = TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");
    public DateOnly Hoje => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(tempo.GetUtcNow(), Brasilia).DateTime);
}

public static class Avisos
{
    // Mensagens por código: o texto nunca vem do endereço da página.
    private static readonly Dictionary<string, string> Textos = new()
    {
        ["salvo"] = "Salvo.",
        ["excluido"] = "Excluído.",
        ["entrou"] = "Pronto, vocês dois já veem este evento.",
        ["senha-trocada"] = "Senha trocada. Entre com a nova.",
        ["email-enviado"] = "Se existir uma conta com esse e-mail, enviamos um link para criar outra senha.",
        ["login"] = "E-mail ou senha não conferem. Depois de 5 tentativas, a conta trava por 10 minutos.",
        ["cadastro"] = "Não foi possível criar a conta. Confira se o e-mail está certo e se a senha tem pelo menos 10 caracteres. Se você já tem conta, entre.",
        ["link"] = "Este link não vale mais. Peça outro.",
        ["valor"] = "Escreva o valor em reais, como 1.500 ou 1.500,50.",
        ["data"] = "Escolha uma data válida.",
        ["futuro"] = "Registre só o que já foi guardado. Dinheiro prometido ainda não conta.",
        ["texto"] = "Preencha os campos obrigatórios. Pode ser que algum texto esteja longo demais.",
        ["parcelas"] = "Use de 1 a 60 parcelas.",
        ["quantidade"] = "Use uma quantidade entre 1 e 5.000.",
        ["foto"] = "Use uma foto JPG, PNG ou WebP de até 5 MB.",
        ["pago"] = "Este item já tem parcela paga. Desmarque o pagamento antes de mudar o contrato.",
        ["muitas"] = "Muitas tentativas seguidas. Espere um minuto.",
    };
    public static string? Texto(string? codigo) => codigo is null ? null : Textos.GetValueOrDefault(codigo);
}
