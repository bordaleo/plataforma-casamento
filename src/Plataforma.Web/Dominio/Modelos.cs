using Microsoft.AspNetCore.Identity;

namespace Plataforma.Web.Dominio;

/// <summary>Marca tudo o que pertence a um evento. O banco filtra e protege estes registros.</summary>
public interface IDoEvento
{
    Guid EventoId { get; set; }
}

public enum TipoEvento { Casamento, ChaDePanela, ChaDeCasaNova, Noivado }
public enum Papel { Casal, Cerimonialista }

public class Usuario : IdentityUser
{
    public required string Nome { get; set; }
    /// <summary>De onde veio o cadastro (indicação, rodapé...). Base para o programa de indicação.</summary>
    public string? Origem { get; set; }
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}

public class Evento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public TipoEvento Tipo { get; set; } = TipoEvento.Casamento;
    public required string Nome { get; set; }
    public DateOnly? Data { get; set; }
    public decimal Meta { get; set; }
    /// <summary>Endereço da foto, dado por IFotos.</summary>
    public string? Foto { get; set; }
    /// <summary>Código de uso único para o parceiro entrar. Fica nulo depois de usado.</summary>
    public string? CodigoConvite { get; set; }
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public List<Membro> Membros { get; set; } = [];
}

public class Membro
{
    public Guid EventoId { get; set; }
    public Evento? Evento { get; set; }
    public required string UsuarioId { get; set; }
    public Usuario? Usuario { get; set; }
    public Papel Papel { get; set; }
}

public class Aporte : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public required string Quem { get; set; }
    public decimal Valor { get; set; }
    public DateOnly Data { get; set; }
    public string? Nota { get; set; }
}

public class ItemOrcamento : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public required string Categoria { get; set; }
    public required string Descricao { get; set; }
    public string? Fornecedor { get; set; }
    public string? Contato { get; set; }
    public decimal Previsto { get; set; }
    /// <summary>Lugar na fila de importância: 1 é o que o casal não abre mão.</summary>
    public int Ordem { get; set; }
    /// <summary>Quantidade, quando o item cresce aos poucos (90 lugares, 8 horas).</summary>
    public int? Unidades { get; set; }
    public int MinimoDeUnidades { get; set; } = 1;
    /// <summary>Quem ocupa cada lugar, na ordem. Dá nome ao próximo lugar que o dinheiro alcança.</summary>
    public List<string> Nomes { get; set; } = [];
    /// <summary>Nulo enquanto não houver contrato fechado.</summary>
    public decimal? Contratado { get; set; }
    public List<Parcela> Parcelas { get; set; } = [];

    /// <summary>O valor que vale hoje: o contratado, se houver; senão, o previsto.</summary>
    public decimal Atual => Contratado ?? Previsto;
}

public class Parcela : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public Guid ItemId { get; set; }
    public ItemOrcamento? Item { get; set; }
    public int Numero { get; set; }
    public decimal Valor { get; set; }
    public DateOnly Vencimento { get; set; }
    public DateOnly? PagoEm { get; set; }
}
