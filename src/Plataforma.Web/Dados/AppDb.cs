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
        c.Properties<Papel>().HaveConversion<string>().HaveMaxLength(20);
    }

    protected override void OnModelCreating(ModelBuilder m)
    {
        base.OnModelCreating(m);
        m.Entity<Usuario>().Property(x => x.Nome).HasMaxLength(80);
        m.Entity<Usuario>().Property(x => x.Origem).HasMaxLength(40);

        m.Entity<Evento>(e =>
        {
            e.Property(x => x.Nome).HasMaxLength(120);
            e.Property(x => x.CodigoConvite).HasMaxLength(64);
            e.HasIndex(x => x.CodigoConvite).IsUnique();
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
            e.ToTable(t => t.HasCheckConstraint("CK_Aportes_Valor", "\"Valor\" > 0"));
        });
        m.Entity<ItemOrcamento>(e =>
        {
            DoEvento(e);
            e.HasAlternateKey(x => new { x.EventoId, x.Id });
            e.Ignore(x => x.Atual);
            e.HasIndex(x => new { x.EventoId, x.Ordem });
            e.Property(x => x.Categoria).HasMaxLength(60);
            e.Property(x => x.Descricao).HasMaxLength(120);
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
