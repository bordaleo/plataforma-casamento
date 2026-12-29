using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Rotas;
using Plataforma.Web.Servicos;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

builder.Services.AddAntiforgery();
builder.Services.AddDbContext<AppDb>((s, o) => o.UseNpgsql(Configuracao.Conexao(s.GetRequiredService<IConfiguration>().GetConnectionString("Banco")
    ?? throw new InvalidOperationException("Falta a configuração ConnectionStrings:Banco."))));
builder.Services.AddDataProtection().PersistKeysToDbContext<AppDb>().SetApplicationName("plataforma-casamento");

builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
builder.Services.AddAuthorization();
builder.Services.AddIdentityCore<Usuario>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.User.AllowedUserNameCharacters += "!#$%&'*/=?^`{|}~";   // o nome de usuário é o e-mail, e estes sinais valem antes do @
        o.Password.RequiredLength = 10;
        o.Password.RequireDigit = o.Password.RequireLowercase = o.Password.RequireUppercase = o.Password.RequireNonAlphanumeric = false;
        o.Lockout.MaxFailedAccessAttempts = 5;
        o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(10);
    })
    .AddEntityFrameworkStores<AppDb>().AddSignInManager().AddDefaultTokenProviders();
builder.Services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromHours(2));
builder.Services.Configure<SecurityStampValidatorOptions>(o => o.ValidationInterval = TimeSpan.FromMinutes(5)); // senha trocada derruba as outras sessões
builder.Services.ConfigureApplicationCookie(o =>
{
    o.LoginPath = "/entrar";
    o.ReturnUrlParameter = "voltar";
    o.ExpireTimeSpan = TimeSpan.FromDays(14);
    // O painel pede dados por /api: quem não entrou recebe 401, e não a página de login.
    var paraLogin = o.Events.OnRedirectToLogin;
    o.Events.OnRedirectToLogin = c =>
    {
        if (!c.Request.Path.StartsWithSegments("/api") && !c.HttpContext.Items.ContainsKey("api")) return paraLogin(c);
        c.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
});

builder.Services.Configure<Marca>(config.GetSection("Marca"));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<Relogio>();
builder.Services.AddSingleton<Taxas>();
builder.Services.AddSingleton<Planos>();
builder.Services.AddHostedService(s => s.GetRequiredService<Taxas>());
builder.Services.AddScoped<AcessoAoEvento>();
builder.Services.AddScoped<PixDoCasal>();
builder.Services.AddHttpClient<LojaPorLink>().ConfigurePrimaryHttpMessageHandler(LojaPorLink.Conexao).RemoveAllLoggers();   // o endereço colado não vai para o registro
builder.Services.AddHttpClient<EmpresaPorCnpj>(h => { h.BaseAddress = new("https://brasilapi.com.br/"); h.Timeout = TimeSpan.FromSeconds(8); h.MaxResponseContentBufferSize = 512 * 1024; h.DefaultRequestHeaders.UserAgent.ParseAdd("ConsultaDeCnpj/1.0"); })
    .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false }).RemoveAllLoggers();
builder.Services.AddSingleton<LimiteDeSenha>();
builder.Services.AddSingleton<LimiteDaConfirmacao>();
builder.Services.AddSingleton<LimiteDeCodigos>();
builder.Services.AddSingleton<LimiteDeCodigosPorRede>();
builder.Services.AddSingleton<LimiteDeCodigosPorRedeNoDia>();
builder.Services.AddSingleton<LimiteDeCodigosPorDia>();
builder.Services.AddSingleton<LimiteDeSenhaPorRede>();
builder.Services.AddSingleton<LimiteDeTentativasDoCodigo>();
builder.Services.AddSingleton<LimiteDeTentativasPorCaixa>();
builder.Services.AddSingleton<LimiteDeEntradas>();
builder.Services.AddScoped<Codigos>();
builder.Services.AddSingleton<Correio>();
builder.Services.AddSingleton<FaxinaDeFotos>();
builder.Services.AddHostedService(s => s.GetRequiredService<FaxinaDeFotos>());
builder.Services.AddSingleton<LimiteDeContaApagada>();
builder.Services.AddSingleton<LimiteDeContato>();
builder.Services.AddSingleton<LimiteDeContatoPorDia>();
builder.Services.AddSingleton<LimiteDeContatoPorRedeNoDia>();
builder.Services.AddSingleton<CartasDoContato>();
builder.Services.AddHostedService(s => s.GetRequiredService<Correio>());
if (Configuracao.UsaBrevo(config)) builder.Services.AddHttpClient<IEnviaEmail, EmailBrevo>(h => h.Timeout = TimeSpan.FromSeconds(10));
else builder.Services.AddSingleton<IEnviaEmail, EmailEmArquivo>();
var cloudinary = Configuracao.UsaCloudinary(config);
if (cloudinary) builder.Services.AddHttpClient<IFotos, FotosCloudinary>(h => h.Timeout = TimeSpan.FromSeconds(30));
else builder.Services.AddSingleton<IFotos, FotosEmPasta>();

var tentativas = config.GetValue("Limites:ContaPorMinuto", 20);
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    var porConvidado = config.GetValue("Limites:ConvidadoPorMinuto", 60);   // uma família inteira pode estar na mesma rede
    o.AddPolicy("convidado", http => RateLimitPartition.GetFixedWindowLimiter(
        Rede.De(http), _ => new() { PermitLimit = porConvidado, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("link", http => RateLimitPartition.GetFixedWindowLimiter(
        http.User.Id() ?? "?", _ => new() { PermitLimit = 12, Window = TimeSpan.FromMinutes(1) }));   // cada um visita uma loja: por pessoa, não por rede
    o.AddPolicy("conta", http => RateLimitPartition.GetFixedWindowLimiter(
        Rede.De(http),
        _ => new() { PermitLimit = tentativas, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();
if (!app.Environment.IsDevelopment() && !args.Contains("--migrar") && string.IsNullOrWhiteSpace(config["EnderecoPublico"]))
    throw new InvalidOperationException("Falta a configuração EnderecoPublico, usada nos links de senha e convite.");

// "--migrar" prepara o banco e sai. Com MigrarAoAbrir, o site prepara o banco e abre: serve onde não há um passo antes de publicar.
// Em desenvolvimento isso acontece sozinho. Se o preparo falhar, o site não abre.
if (args.Contains("--migrar") || config.GetValue<bool>("MigrarAoAbrir") || app.Environment.IsDevelopment())
{
    await using var escopo = app.Services.CreateAsyncScope();
    var db = escopo.ServiceProvider.GetRequiredService<AppDb>();
    var banco = db.Database.GetDbConnection().Database;
    // Trava: nunca mexer no banco de outro projeto por causa de um endereço trocado.
    if (!banco.StartsWith("casamento_")) throw new InvalidOperationException($"O banco '{banco}' não é deste projeto. O nome precisa começar com casamento_.");
    await db.Database.MigrateAsync();
    if (args.Contains("--exemplo")) await Exemplo.Criar(escopo.ServiceProvider);
    if (args.Contains("--migrar")) return;
}

if (!app.Environment.IsDevelopment() && Configuracao.Pendencias(config) is { Count: > 0 } pendencias)
    app.Logger.LogWarning("O site abriu, mas falta configurar:\n{Pendencias}", string.Join('\n', pendencias));

// O Render fica na frente do site e informa por cabeçalho o caminho do visitante até aqui. Cada intermediário acrescenta um endereço no fim da lista,
// então o do visitante se conta de trás para a frente: SaltosDoProxy diz quantos passos. O começo da lista quem escreve é o visitante, e não vale.
if (config.GetValue<bool>("AtrasDeProxy"))
{
    var o = new ForwardedHeadersOptions { ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto, ForwardLimit = Math.Max(1, config.GetValue("SaltosDoProxy", 1)) };
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
    app.UseForwardedHeaders(o);
}
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/erro", createScopeForErrors: true);
    app.UseHsts();
}
app.Use(async (http, proximo) =>
{
    var h = http.Response.Headers;
    h.ContentSecurityPolicy = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:" + (cloudinary ? " https://res.cloudinary.com" : "") + "; "
        + "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
    h.XContentTypeOptions = "nosniff";
    h["Referrer-Policy"] = "same-origin";   // links com segredo não vazam para outros sites
    await proximo();
});
app.UsarSiteNovo();
app.UseWhen(http => !http.Request.Path.StartsWithSegments("/api") && !http.Items.ContainsKey("api"),
    b => b.UseStatusCodePagesWithReExecute("/nao-encontrado", createScopeForStatusCodePages: true));
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.UseAntiforgery();

app.MapGet("/vivo", () => Results.Text("ok"));   // para o servidor perguntar toda hora sem acordar o banco
app.MapGet("/saude", async (AppDb db) => await db.Database.CanConnectAsync() ? Results.Text("ok") : Results.StatusCode(503));
app.MapConta();
app.MapApagarConta();
app.MapContato();
app.MapEvento();
app.MapFesta();
app.MapFornecedores();
app.MapSalao();
app.MapVersoes();
app.MapBuffet();
app.MapAlbum();
app.MapPresentes();
app.MapConvidado();
app.MapPainel();
app.MapPlanos();
app.MapGet("/api/taxas", (Taxas t) => Results.Json(new { taxas = t.Atuais }));   // o simulador do site usa a mesma taxa do painel

app.Run();

public partial class Program;
