namespace Plataforma.Web.Servicos;

/// <summary>O nome da plataforma nos e-mails. Só muda aqui: seção "Marca" do appsettings.json.</summary>
public class Marca
{
    public string Nome { get; set; } = "Nome provisório";
}

/// <summary>Data de hoje no Brasil: o servidor fica em outro fuso.</summary>
public class Relogio(TimeProvider tempo)
{
    private static readonly TimeZoneInfo Brasilia = TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");
    public DateOnly Hoje => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(tempo.GetUtcNow(), Brasilia).DateTime);
}
