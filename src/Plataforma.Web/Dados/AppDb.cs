using Plataforma.Web.Dominio;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Plataforma.Web.Dados;

/// <summary>
/// Separação entre casais: enquanto <see cref="EventoAtual"/> não for definido, nenhum dado de evento
/// aparece; depois, só aparecem e só podem ser gravados os dados daquele evento.
/// </summary>
public class AppDb(DbContextOptions<AppDb> opcoes) : IdentityUserContext<Usuario>(opcoes), IDataProtectionKeyContext
{
    public Guid EventoAtual { get; private set; }

    public DbSet<Evento> Eventos => Set<Evento>();
    public DbSet<Membro> Membros => Set<Membro>();
    public DbSet<Aporte> Aportes => Set<Aporte>();
    public DbSet<ItemOrcamento> Itens => Set<ItemOrcamento>();
    public DbSet<Parcela> Parcelas => Set<Parcela>();
    public DbSet<Fornecedor> Fornecedores => Set<Fornecedor>();
    public DbSet<Convite> Convites => Set<Convite>();
    public DbSet<Convidado> Convidados => Set<Convidado>();
    public DbSet<Peca> Pecas => Set<Peca>();
    public DbSet<VersaoDoSalao> Versoes => Set<VersaoDoSalao>();
    public DbSet<FotoDoAlbum> Album => Set<FotoDoAlbum>();
    public DbSet<Presente> Presentes => Set<Presente>();
    public DbSet<Promessa> Promessas => Set<Promessa>();
    public DbSet<ContaPix> ContasPix => Set<ContaPix>();
    public DbSet<Compra> Compras => Set<Compra>();
    public DbSet<FotoPorApagar> FotosPorApagar => Set<FotoPorApagar>();
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    public void AbrirEvento(Guid id)
    {
        if (EventoAtual != Guid.Empty && EventoAtual != id)
            throw new InvalidOperationException("Esta conexão já está em outro evento.");
        EventoAtual = id;
    }

    protected override void ConfigureConventions(ModelConfigurationBuilder c)
    {
        c.Properties<decimal>().HavePrecision(14, 2);
        c.Properties<TipoEvento>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<SituacaoDoFornecedor>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<Resposta>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<TipoDePeca>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<TipoAporte>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<Rende>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<Plano>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<SituacaoDaCompra>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<Papel>().HaveConversion<string>().HaveMaxLength(20);
        c.Properties<Plataforma.Nucleo.TipoDeChave>().HaveConversion<string>().HaveMaxLength(20);
    }

    protected override void OnModelCreating(ModelBuilder m)
    {
        base.OnModelCreating(m);
        m.Entity<Usuario>().Property(x => x.Nome).HasMaxLength(80);
        m.Entity<Usuario>().Property(x => x.Origem).HasMaxLength(40);

        m.Entity<Evento>(e =>
        {
            e.Property(x => x.Nome).HasMaxLength(120);
            e.Property(x => x.OndeGuarda).HasMaxLength(60);
            e.Property(x => x.CodigoConvite).HasMaxLength(64);
            e.HasIndex(x => x.CodigoConvite).IsUnique();
            e.Property(x => x.Endereco).HasMaxLength(40);
            e.HasIndex(x => x.Endereco).IsUnique();
            e.Property(x => x.EnderecosAntigos).HasDefaultValueSql("'{}'");
            e.Property(x => x.ComoPresentear).HasMaxLength(300);
            e.Property(x => x.Local).HasMaxLength(120);
            e.Property(x => x.EnderecoDoLocal).HasMaxLength(200);
            e.Property(x => x.Traje).HasMaxLength(80);
            e.Property(x => x.Recado).HasMaxLength(1000);
            e.Property(x => x.Visual).HasMaxLength(200);
            e.Property(x => x.CaraDoPainel).HasMaxLength(200);
            e.Property(x => x.NomeDoSalao).HasMaxLength(40);
            e.Property(x => x.CodigoDoBuffet).HasMaxLength(64);
            e.HasIndex(x => x.CodigoDoBuffet).IsUnique();
        });
        m.Entity<Membro>(e =>
        {
            e.HasKey(x => new { x.EventoId, x.UsuarioId });
            e.HasOne(x => x.Evento).WithMany(x => x.Membros).HasForeignKey(x => x.EventoId);
            e.HasOne(x => x.Usuario).WithMany().HasForeignKey(x => x.UsuarioId);
        });
        m.Entity<Aporte>(e =>
        {
            DoEvento(e);
            e.Property(x => x.Quem).HasMaxLength(80);
            e.Property(x => x.Nota).HasMaxLength(200);
            e.ToTable(t => t.HasCheckConstraint("CK_Aportes_Valor", "(\"Tipo\" = 'Retirada' and \"Valor\" < 0) or (\"Tipo\" <> 'Retirada' and \"Valor\" > 0)"));
        });
        m.Entity<ItemOrcamento>(e =>
        {
            DoEvento(e);
            e.HasAlternateKey(x => new { x.EventoId, x.Id });
            e.Ignore(x => x.Atual);
            e.HasIndex(x => new { x.EventoId, x.Ordem });
            e.Property(x => x.Categoria).HasMaxLength(60);
            e.Property(x => x.Descricao).HasMaxLength(120);
            e.Property(x => x.Forma).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Fornecedor).HasMaxLength(120);
            e.Property(x => x.Contato).HasMaxLength(120);
        });
        m.Entity<Parcela>(e =>
        {
            DoEvento(e);
            // A chave inclui o evento: o próprio banco impede ligar uma parcela ao item de outro casal.
            e.HasOne(x => x.Item).WithMany(x => x.Parcelas)
                .HasForeignKey(x => new { x.EventoId, x.ItemId })
                .HasPrincipalKey(x => new { x.EventoId, x.Id });
            e.HasIndex(x => new { x.ItemId, x.Numero }).IsUnique();
        });
        m.Entity<Fornecedor>(e =>
        {
            DoEvento(e);
            // Tirar o item da festa leva junto quem estava sendo avaliado para ele.
            e.HasOne(x => x.Item).WithMany().OnDelete(DeleteBehavior.Cascade)
                .HasForeignKey(x => new { x.EventoId, x.ItemId }).HasPrincipalKey(x => new { x.EventoId, x.Id });
            e.Property(x => x.Tipo).HasMaxLength(20);
            e.Property(x => x.Nome).HasMaxLength(120);
            e.Property(x => x.Contato).HasMaxLength(120);
            e.Property(x => x.Cnpj).HasMaxLength(14);
            e.Property(x => x.Nota).HasMaxLength(2000);
            e.ToTable(t => t.HasCheckConstraint("CK_Fornecedores_Preco", "(\"Preco\" is null or \"Preco\" > 0) and \"PorFora\" >= 0"));
        });
        m.Entity<Convite>(e =>
        {
            DoEvento(e);
            e.HasAlternateKey(x => new { x.EventoId, x.Id });
            e.HasIndex(x => x.Codigo).IsUnique();
            e.Property(x => x.Nome).HasMaxLength(80);
            e.Property(x => x.Codigo).HasMaxLength(32);
            e.Property(x => x.Recado).HasMaxLength(500);
        });
        m.Entity<Convidado>(e =>
        {
            DoEvento(e);
            e.HasOne(x => x.Convite).WithMany(x => x.Convidados)
                .HasForeignKey(x => new { x.EventoId, x.ConviteId }).HasPrincipalKey(x => new { x.EventoId, x.Id });
            e.Property(x => x.Nome).HasMaxLength(80);
            e.Property(x => x.Restricao).HasMaxLength(120);
            // Quem apaga a peça levanta as pessoas antes; pôr nulo sozinho apagaria também o EventoId da chave.
            e.HasOne<Peca>().WithMany().OnDelete(DeleteBehavior.NoAction)
                .HasForeignKey(x => new { x.EventoId, x.MesaId }).HasPrincipalKey(x => new { x.EventoId, x.Id });
            e.HasIndex(x => new { x.EventoId, x.MesaId, x.Cadeira }).IsUnique();
            e.ToTable(t => t.HasCheckConstraint("CK_Convidados_Lugar", "(\"MesaId\" is null) = (\"Cadeira\" is null) and coalesce(\"Cadeira\", 0) >= 0"));
        });
        m.Entity<Peca>(e =>
        {
            DoEvento(e);
            e.Property(x => x.Nome).HasMaxLength(40);
            e.ToTable(t => t.HasCheckConstraint("CK_Pecas_Lugares", "case when \"Tipo\" in ('Redonda', 'Retangular') then \"Lugares\" between 1 and 20 else \"Lugares\" = 0 end"));
        });
        m.Entity<VersaoDoSalao>(e =>
        {
            DoEvento(e);
            e.Property(x => x.Nome).HasMaxLength(40);
        });
        m.Entity<FotoDoAlbum>(e =>
        {
            DoEvento(e);
            e.Property(x => x.Endereco).HasMaxLength(300);
        });
        m.Entity<Compra>(e =>
        {
            DoEvento(e);
            // Uma compra esperando por vez: dois toques, ou os dois do casal juntos, não viram duas cobranças.
            e.HasIndex(x => x.EventoId, "IX_Compras_UmaEsperando").IsUnique().HasFilter("\"Situacao\" = 'Esperando'");
            e.ToTable(t => t.HasCheckConstraint("CK_Compras_Valor", "\"Valor\" > 0"));
        });
        m.Entity<FotoPorApagar>().Property(x => x.Grupo).HasMaxLength(20);
        m.Entity<Presente>(e =>
        {
            DoEvento(e);
            e.HasAlternateKey(x => new { x.EventoId, x.Id });
            e.Property(x => x.Nome).HasMaxLength(120);
            e.Property(x => x.Descricao).HasMaxLength(200);
            e.Property(x => x.Foto).HasMaxLength(300);
            e.Property(x => x.Link).HasMaxLength(1000);
            e.ToTable(t => t.HasCheckConstraint("CK_Presentes_Valor", "\"Valor\" > 0 and \"Partes\" > 0"));
            e.ToTable(t => t.HasCheckConstraint("CK_Presentes_Loja", "(\"LojaDe\" is null and \"LojaAte\" is null and \"LojaVistoEm\" is null) or (\"LojaDe\" > 0 and \"LojaAte\" >= \"LojaDe\" and \"LojaVistoEm\" is not null)"));
        });
        m.Entity<ContaPix>(e =>
        {
            DoEvento(e);
            e.Property(x => x.Chave).HasMaxLength(1000);
            e.Property(x => x.Nome).HasMaxLength(1000);
        });
        m.Entity<Promessa>(e =>
        {
            DoEvento(e);
            // Presente ou convite com promessa não pode sumir: o casal precisa resolver a promessa antes.
            e.HasOne(x => x.Presente).WithMany(x => x.Promessas).OnDelete(DeleteBehavior.Restrict)
                .HasForeignKey(x => new { x.EventoId, x.PresenteId }).HasPrincipalKey(x => new { x.EventoId, x.Id });
            e.HasOne(x => x.Convite).WithMany().OnDelete(DeleteBehavior.Restrict)
                .HasForeignKey(x => new { x.EventoId, x.ConviteId }).HasPrincipalKey(x => new { x.EventoId, x.Id });
            e.HasIndex(x => x.AporteId).IsUnique();
            e.Property(x => x.Recado).HasMaxLength(500);
            e.Ignore(x => x.Codigo);
            e.ToTable(t => t.HasCheckConstraint("CK_Promessas_Valor", "\"Valor\" > 0 and \"Partes\" > 0"));
        });
    }

    private void DoEvento<T>(Microsoft.EntityFrameworkCore.Metadata.Builders.EntityTypeBuilder<T> e) where T : class, IDoEvento
    {
        e.HasOne<Evento>().WithMany().HasForeignKey(x => x.EventoId).OnDelete(DeleteBehavior.Cascade);
        e.HasIndex(x => x.EventoId);
        e.HasQueryFilter(x => x.EventoId == EventoAtual);
    }

    public override int SaveChanges(bool aceitar)
    {
        ProtegerEvento();
        return base.SaveChanges(aceitar);
    }

    public override Task<int> SaveChangesAsync(bool aceitar, CancellationToken ct = default)
    {
        ProtegerEvento();
        return base.SaveChangesAsync(aceitar, ct);
    }

    private void ProtegerEvento()
    {
        foreach (var entrada in ChangeTracker.Entries<IDoEvento>())
        {
            if (entrada.State is EntityState.Unchanged or EntityState.Detached) continue;
            if (EventoAtual == Guid.Empty) throw new InvalidOperationException("Nenhum evento aberto para gravar.");
            if (entrada.State == EntityState.Added && entrada.Entity.EventoId == Guid.Empty)
                entrada.Property(x => x.EventoId).CurrentValue = EventoAtual;
            if (entrada.Entity.EventoId != EventoAtual
                || entrada.State != EntityState.Added && entrada.Property(x => x.EventoId).OriginalValue != EventoAtual)
                throw new InvalidOperationException("Tentativa de gravar dados de outro evento.");
        }
    }
}
