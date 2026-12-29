using Microsoft.AspNetCore.Identity;

namespace Plataforma.Web.Dominio;

/// <summary>Marca tudo o que pertence a um evento. O banco filtra e protege estes registros.</summary>
public interface IDoEvento
{
    Guid EventoId { get; set; }
}

public enum TipoEvento { Casamento, ChaDePanela, ChaDeCasaNova, Noivado }
/// <summary>Guardado é o esforço do mês; Inicial é o que já existia antes; Rendimento é o que o banco pagou; Retirada é negativa.</summary>
public enum TipoAporte { Guardado, Inicial, Rendimento, Retirada }
/// <summary>Como o dinheiro rende onde o casal guarda.</summary>
public enum Rende { NaoInformado, NaoRende, Cdi, Poupanca }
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
    /// <summary>Quanto combinaram guardar por mês, somando os dois. Zero: ainda não combinaram.</summary>
    public decimal PorMes { get; set; }
    /// <summary>Nome livre do lugar onde o dinheiro está. A plataforma não acessa a conta do banco.</summary>
    public string? OndeGuarda { get; set; }
    public Rende Rende { get; set; }
    public decimal PorcentoDoCdi { get; set; } = 100;
    /// <summary>Último dia em que o casal conferiu o saldo com o do banco.</summary>
    public DateOnly? ConferidoEm { get; set; }
    /// <summary>Endereço da foto, dado por IFotos.</summary>
    public string? Foto { get; set; }
    /// <summary>Parte final do endereço do site do casal: /c/marina-e-davi.</summary>
    public string? Endereco { get; set; }
    /// <summary>Endereços que já estiveram no ar continuam levando a este site: os convites mandados não param de abrir.</summary>
    public List<string> EnderecosAntigos { get; set; } = [];
    public bool Publicado { get; set; }
    public TimeOnly? Hora { get; set; }
    public string? Local { get; set; }
    public string? EnderecoDoLocal { get; set; }
    public string? Traje { get; set; }
    public string? Recado { get; set; }
    /// <summary>Pix ou outra instrução do casal. Só aparece para quem abre pelo link do convite.</summary>
    public string? ComoPresentear { get; set; }
    public DateOnly? ConfirmarAte { get; set; }
    /// <summary>Visual do convite, como "visual=cor&amp;cor=1f2f55". Quem dá sentido às opções é a tela (lib/visuais.js). Nulo é o visual inicial, o Cartaz.</summary>
    public string? Visual { get; set; }

    /// <summary>Cores e letra do painel deste casal, no mesmo formato (lib/cara.js). Nulo são as cores da casa.</summary>
    public string? CaraDoPainel { get; set; }
    /// <summary>O que o casal comprou. O que cada plano libera está em Planos.</summary>
    public Plano Plano { get; set; }
    /// <summary>Falso: só o casal marca os lugares. Verdadeiro: o convidado também escolhe o dele.</summary>
    public bool EscolherLugar { get; set; }
    /// <summary>Se um convidado vê, nas outras cadeiras, o primeiro nome de quem já confirmou.</summary>
    public bool MostrarNomes { get; set; }
    /// <summary>Como o casal chama a versão do salão que vale. As outras ficam em VersaoDoSalao.</summary>
    public string? NomeDoSalao { get; set; }
    /// <summary>Parte final do link do buffet: /buffet/codigo. Nulo, o link não existe.</summary>
    public string? CodigoDoBuffet { get; set; }
    /// <summary>Código de uso único para o parceiro entrar. Fica nulo depois de usado.</summary>
    public string? CodigoConvite { get; set; }
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public List<Membro> Membros { get; set; } = [];

    /// <summary>Quem entrou primeiro. Nulo nas contas antigas, em que os dois têm a mesma data: na dúvida, ninguém ganha poder sobre o outro.</summary>
    public Membro? QuemCriou() => Membros.OrderBy(m => m.EntrouEm).Take(2).ToList() switch { [var um] => um, [var um, var outro] when um.EntrouEm < outro.EntrouEm => um, _ => null };

    /// <summary>Quem está entre os que entraram primeiro tira quem entrou depois, e nunca alguém tão antigo quanto ele.</summary>
    public bool PodeTirar(Membro quem, Membro outro) => EDosPrimeiros(quem) && outro.EntrouEm > quem.EntrouEm;
    public bool EDosPrimeiros(Membro m) => m.EntrouEm == Membros.Min(x => x.EntrouEm);
    /// <summary>Para os e-mails: quem consegue tirar uma pessoa que acabou de entrar.</summary>
    public string QuemTira() => QuemCriou() is null ? "quem está na conta desde o começo" : "quem criou a conta do casamento";
}

/// <summary>Um arquivo de foto que ainda precisa sair do serviço de fotos. Não é "do evento": o casamento pode nem existir mais.</summary>
public class FotoPorApagar
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    /// <summary>Nula é a capa.</summary>
    public Guid? FotoId { get; set; }
    public required string Grupo { get; set; }
    public DateTime Desde { get; set; }
    /// <summary>Já foi apagada uma vez. Falta só conferir, mais tarde, se um envio atrasado não a trouxe de volta.</summary>
    public bool Saiu { get; set; }
}

public class Membro
{
    public Guid EventoId { get; set; }
    public Evento? Evento { get; set; }
    public required string UsuarioId { get; set; }
    public Usuario? Usuario { get; set; }
    public Papel Papel { get; set; }
    /// <summary>Quem acabou de entrar ainda não confirma troca de Pix.</summary>
    public DateTime EntrouEm { get; set; } = DateTime.UtcNow;
}

public class Aporte : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public TipoAporte Tipo { get; set; }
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
    /// <summary>Quantidade, quando o item cresce aos poucos (90 lugares, 8 horas). No contrato por pessoa, para quantas pessoas ele foi fechado.</summary>
    public int? Unidades { get; set; }
    public int MinimoDeUnidades { get; set; } = 1;
    /// <summary>Preço por convidado da lista. Quando existe, quantidade, nomes e total vêm de Convidados.</summary>
    public decimal? PorPessoa { get; set; }
    /// <summary>Com PorPessoa, a parte do preço que não muda com a lista: taxa, frete, hora extra.</summary>
    public decimal Fixo { get; set; }
    /// <summary>Quem ocupa cada lugar, na ordem. Dá nome ao próximo lugar que o dinheiro alcança.</summary>
    public List<string> Nomes { get; set; } = [];
    /// <summary>Nulo enquanto não houver contrato fechado.</summary>
    public decimal? Contratado { get; set; }
    public List<Parcela> Parcelas { get; set; } = [];
    /// <summary>Como o casal paga. Nulo quando ele não contou.</summary>
    public FormaDePagamento? Forma { get; set; }
    /// <summary>Quanto custaria pagando tudo de uma vez. A diferença para o contratado é o juro das parcelas.</summary>
    public decimal? AVista { get; set; }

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
    /// <summary>Paga com dinheiro que não estava guardado aqui: antes de abrir a conta, ou por outra pessoa. Não sai do que foi guardado.</summary>
    public bool PorFora { get; set; }
}

public enum FormaDePagamento { Pix, Cartao, Boleto, Dinheiro }

public enum SituacaoDoFornecedor { Pensando, Conversando, Escolhido, Descartado }

/// <summary>Alguém que o casal está avaliando para um item da festa: a proposta, a reunião e o que ele respondeu.</summary>
public class Fornecedor : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public Guid ItemId { get; set; }
    public ItemOrcamento? Item { get; set; }
    /// <summary>Qual roteiro de perguntas serve (comida, foto...). As perguntas moram no site.</summary>
    public required string Tipo { get; set; }
    public required string Nome { get; set; }
    public string? Contato { get; set; }
    public string? Cnpj { get; set; }
    /// <summary>Nulo enquanto não houver proposta. Com PorPessoa, é o valor de cada convidado.</summary>
    public decimal? Preco { get; set; }
    public bool PorPessoa { get; set; }
    /// <summary>O que não estava no preço e apareceu na conversa: hora extra, taxa, frete.</summary>
    public decimal PorFora { get; set; }
    public SituacaoDoFornecedor Situacao { get; set; }
    public DateOnly? ReuniaoDia { get; set; }
    public TimeOnly? ReuniaoHora { get; set; }
    public string? Nota { get; set; }
    /// <summary>JSON de uma lista de RespostaDoFornecedor, já conferida por RotasDosFornecedores.</summary>
    public string Respostas { get; set; } = "[]";
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}

public enum Resposta { Pendente, Vai, NaoVai }

/// <summary>Um link por família ou grupo. Quem tem o código responde por todos do convite, sem senha.</summary>
public class Convite : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public required string Nome { get; set; }
    public required string Codigo { get; set; }
    /// <summary>A ordem do casal decide quem ganha lugar primeiro quando o dinheiro cresce.</summary>
    public int Ordem { get; set; }
    public string? Recado { get; set; }
    public DateTime? RespondidoEm { get; set; }
    public List<Convidado> Convidados { get; set; } = [];
}

public class Convidado : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public Guid ConviteId { get; set; }
    public Convite? Convite { get; set; }
    public required string Nome { get; set; }
    public int Ordem { get; set; }
    public Resposta Resposta { get; private set; }
    public string? Restricao { get; set; }
    /// <summary>Mesa e cadeira andam juntas: ou as duas, ou nenhuma. O banco não aceita duas pessoas na mesma.</summary>
    public Guid? MesaId { get; private set; }
    public int? Cadeira { get; private set; }

    public void Sentar(Guid mesaId, int cadeira) => (MesaId, Cadeira) = (mesaId, cadeira);
    public void Levantar() => (MesaId, Cadeira) = (null, null);

    /// <summary>Único jeito de mudar a resposta: quem não vai libera a cadeira na mesma gravação.</summary>
    public void Responder(Resposta resposta)
    {
        Resposta = resposta;
        if (resposta == Resposta.NaoVai) Levantar();
    }
}

public enum TipoDePeca { Redonda, Retangular, Pista, Palco, Bolo, Bar }

/// <summary>O que ocupa o chão do salão. X e Y em metros a partir do centro; Y positivo fica perto de quem olha.</summary>
public class Peca : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public TipoDePeca Tipo { get; set; }
    public required string Nome { get; set; }
    /// <summary>Cadeiras de 0 a Lugares - 1. Só mesa tem; o resto fica em zero.</summary>
    public int Lugares { get; set; }
    public decimal X { get; set; }
    public decimal Y { get; set; }
    public int Giro { get; set; }
    public int Ordem { get; set; }
}

/// <summary>
/// Um salão guardado à parte, para experimentar: mesas e lugares em JSON (RotasDasVersoes.Desenho).
/// O que vale para o convidado e o buffet é sempre o que está em Peca e Convidado: mexer aqui não muda nada para eles.
/// </summary>
public class VersaoDoSalao : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public required string Nome { get; set; }
    public required string Desenho { get; set; }
    /// <summary>Sobe a cada gravação: quem estava vendo uma versão antiga não passa por cima da outra pessoa.</summary>
    public int Numero { get; set; } = 1;
    public DateTime CriadaEm { get; set; } = DateTime.UtcNow;
}

/// <summary>Uma foto a mais do convite, além da capa.</summary>
public class FotoDoAlbum : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    /// <summary>Endereço dado por IFotos.</summary>
    public required string Endereco { get; set; }
    /// <summary>Mil vezes a largura dividida pela altura: o convite reserva o espaço certo antes de a foto chegar.</summary>
    public int Proporcao { get; set; }
    public int Ordem { get; set; }
}

/// <summary>Presente em dinheiro, inteiro ou em partes iguais. O valor é o de cada parte.</summary>
public class Presente : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public required string Nome { get; set; }
    public string? Descricao { get; set; }
    public decimal Valor { get; set; }
    public int Partes { get; set; } = 1;
    /// <summary>Quem dá escolhe quanto. Aí Valor é o mínimo e Partes, quantas pessoas ainda podem dar.</summary>
    public bool ValorLivre { get; set; }
    /// <summary>Página do produto na loja, para o casal achar de novo na hora de comprar. O convidado não vê.</summary>
    public string? Link { get; set; }
    /// <summary>Uma foto do catálogo (/presentes/panelas.webp) ou a que o casal mandou.</summary>
    public string? Foto { get; set; }
    /// <summary>Quanto um parecido custa nas lojas, para o convidado comparar. Sempre com o dia em que alguém viu o preço.</summary>
    public decimal? LojaDe { get; set; }
    public decimal? LojaAte { get; set; }
    public DateOnly? LojaVistoEm { get; set; }
    public int Ordem { get; set; }
    public List<Promessa> Promessas { get; set; } = [];
}

/// <summary>Intenção do convidado, com mês marcado. Não é dívida nem dinheiro guardado: só vira aporte quando o casal recebe.</summary>
public class Promessa : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public Guid PresenteId { get; set; }
    public Presente? Presente { get; set; }
    public Guid ConviteId { get; set; }
    public Convite? Convite { get; set; }
    public int Partes { get; set; }
    /// <summary>Total no dia da promessa: mudar o preço do presente depois não muda o que foi combinado.</summary>
    public decimal Valor { get; set; }
    /// <summary>Sempre o dia 1 do mês escolhido.</summary>
    public DateOnly Mes { get; set; }
    /// <summary>Quando o convidado escolheu. Vazio nas promessas de antes de existir este campo.</summary>
    public DateTime? CriadaEm { get; set; } = DateTime.UtcNow;
    public string? Recado { get; set; }
    /// <summary>O convidado disse que mandou o Pix. Só o casal, olhando o banco, diz que chegou.</summary>
    public DateTime? AvisadaEm { get; set; }
    /// <summary>O casal procurou no banco e não achou. O convite diz isso, para ninguém pagar duas vezes.</summary>
    public DateTime? NaoAchadaEm { get; set; }
    public DateOnly? RecebidaEm { get; set; }
    public Guid? AporteId { get; set; }

    /// <summary>Vai no Pix e aparece no extrato: é assim que o casal sabe de quem é cada valor. Sempre o mesmo para a mesma promessa.</summary>
    public string Codigo => "PRESENTE" + string.Concat(System.Security.Cryptography.SHA256.HashData(Id.ToByteArray()).Take(6).Select(b => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]));
}

/// <summary>Uma chave Pix que o casal pôs. Nenhuma linha é apagada: a lista é também o histórico de trocas.</summary>
public class ContaPix : IDoEvento
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid EventoId { get; set; }
    public Plataforma.Nucleo.TipoDeChave Tipo { get; set; }
    /// <summary>Embaralhada por PixDoCasal.</summary>
    public required string Chave { get; set; }
    /// <summary>O nome que o banco mostra para quem paga. Também embaralhado.</summary>
    public required string Nome { get; set; }
    public required string PostaPor { get; set; }
    public DateTime CriadaEm { get; set; }
    public DateTime ValeEm { get; set; }
    public DateTime? SaiuEm { get; set; }
}
